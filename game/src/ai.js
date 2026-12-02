// ai.js — the three rivals. Each steers at a point ahead on the centreline,
// brakes early when a hairpin is coming, and rubber-bands to the player so
// the field stays close for the whole race (criterion 2).
import { AI } from './config.js';
import { curvatureAhead } from './track.js';

// Per-car skill jitter, fixed at race start so rivals keep their character.
export function makeAiState(def, i) {
  return { skill: 1 + (i % 2 === 0 ? -AI.skillSpread : AI.skillSpread) };
}

export function aiControl(car, ai, player, track, dt) {
  const N = track.count;
  const look = Math.round(AI.lookAheadBase + AI.lookAheadSpeed * Math.abs(car.speed));
  const target = track.samples[(car.sample + look) % N];
  // Steer toward the target point, in the car's own frame.
  const dx = target.x - car.x, dy = target.y - car.y;
  let want = Math.atan2(dy, dx) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, want * 2.4));

  // Brake early for corners: the sharper the bend ahead, the lower the speed.
  const curv = curvatureAhead(track, car.sample, Math.round(look * 1.4));
  let cornerSpeed = 470;
  if (curv > 0.030) cornerSpeed = 165;       // hairpin: brake early, carry speed out
  else if (curv > 0.020) cornerSpeed = 250;  // tight corner
  else if (curv > 0.012) cornerSpeed = 330;  // sweeper

  // Rubber-banding: a rival far ahead eases off, one far behind pushes on.
  const gap = player ? car.progress - player.progress : 0;
  let band = 1;
  if (gap > AI.rubberBand) band = AI.rubberSlow;
  else if (gap < -AI.rubberBand) band = AI.rubberFast;

  const targetSpeed = cornerSpeed * band * ai.skill;
  const speed = Math.abs(car.speed);
  return {
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 25 ? 1 : 0,
    steer,
  };
}
