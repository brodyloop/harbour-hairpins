// track.js — the harbour circuit: a Catmull-Rom loop sampled into points,
// with the helpers cars need (nearest sample, curvature, lap progress).
import { CONTROL_POINTS, RACE } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed loop. Sample 0 is the start/finish line.
export function buildTrack() {
  const n = CONTROL_POINTS.length;
  const per = RACE.samples / n;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < per; s++) pts.push(catmullRom(p0, p1, p2, p3, s / per));
  }
  const N = pts.length;
  const samples = pts.map(([x, y]) => ({ x, y, angle: 0, curv: 0 }));
  for (let i = 0; i < N; i++) {
    const a = pts[(i + 1) % N], b = pts[(i - 1 + N) % N];
    samples[i].angle = Math.atan2(a[1] - b[1], a[0] - b[0]);
    const a2 = Math.atan2(pts[(i + 2) % N][1] - pts[i][1], pts[(i + 2) % N][0] - pts[i][0]);
    let d = a2 - samples[i].angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    samples[i].curv = Math.abs(d);
  }
  // Total loop length, for the progress display.
  let length = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  // Rotate the loop so sample 0 (the start/finish line) sits mid-way along
  // the start straight instead of at the corner where the straight begins.
  const START_OFFSET = 30;
  const rotated = samples.slice(START_OFFSET).concat(samples.slice(0, START_OFFSET));
  return { samples: rotated, count: N, length };
}

// Nearest centreline sample to (x, y), searched in a window around `hint`
// (cars move a few samples per frame, so a window is exact and cheap).
export function nearestSample(track, x, y, hint) {
  const N = track.count;
  let best = hint, bestD = Infinity;
  for (let k = -48; k <= 48; k++) {
    const i = (((hint + k) % N) + N) % N;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Sharpest curvature in the next `ahead` samples — what the AI brakes for.
export function curvatureAhead(track, index, ahead) {
  let m = 0;
  const N = track.count;
  const base = ((index % N) + N) % N;
  for (let k = 0; k < ahead; k++) {
    const c = track.samples[(base + k) % N].curv;
    if (c > m) m = c;
  }
  return m;
}
