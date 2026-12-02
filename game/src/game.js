// game.js — the race itself: title, countdown lights, laps, positions,
// the finish, and the staged scenes the screenshots are taken from.
import { CARS, RACE } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar, advanceProgress, speedKmh } from './car.js';
import { makeAiState, aiControl } from './ai.js';
import { driveControl } from './input.js';

const GRID = [
  { sample: -8, lane: -40 }, { sample: -20, lane: 40 },
  { sample: -32, lane: -40 }, { sample: -44, lane: 40 },
];

export function makeGame() {
  const track = buildTrack();
  const game = {
    track, state: 'title', // title | countdown | racing | finished
    cars: [], ai: [], timeMs: 0, countdownMs: 0, lastBeep: -1,
    skids: [], sparks: [], dust: [],
    message: '', messageUntil: 0,
    shot: null,
  };
  resetGrid(game);
  return game;
}

function resetGrid(game) {
  game.cars = CARS.map((def, i) => makeCar(def, game.track, GRID[i].sample, GRID[i].lane));
  game.ai = CARS.map((def, i) => makeAiState(def, i));
  game.skids = []; game.sparks = []; game.dust = [];
  game.timeMs = 0; game.countdownMs = 0; game.lastBeep = -1;
  game.message = ''; game.messageUntil = 0;
}

export function startRace(game) {
  resetGrid(game);
  game.state = 'countdown';
  game.countdownMs = 0;
  game.lastBeep = -1;
}

export function player(game) { return game.cars[0]; }

export function standings(game) {
  return [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function playerPosition(game) {
  return standings(game).indexOf(player(game)) + 1;
}

export function fmtTime(ms) {
  if (ms == null) return '--:--.--';
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function showMessage(game, text, ms) {
  game.message = text; game.messageUntil = game.timeMs + ms;
}

export function update(game, input, audio, dt) {
  const p = player(game);
  if (input.pressed.has('KeyM')) audio.toggleMute();
  if (input.pressed.has('KeyR') && game.state !== 'title') startRace(game);

  if (game.state === 'title') {
    if (input.pressed.has('Enter') || input.clicked) { audio.ensure(); startRace(game); }
    input.pressed.clear(); input.clicked = false;
    return;
  }
  if (game.state === 'finished') {
    if (input.pressed.has('Enter') || input.clicked) startRace(game);
    input.pressed.clear(); input.clicked = false;
    idleParticles(game, dt);
    return;
  }

  if (game.state === 'countdown') {
    game.countdownMs += dt * 1000;
    const lit = Math.min(3, Math.floor(game.countdownMs / 1000) + 1);
    if (lit !== game.lastBeep) { game.lastBeep = lit; audio.beep(false); }
    if (game.countdownMs >= RACE.countdownMs) {
      game.state = 'racing';
      game.timeMs = 0;
      for (const c of game.cars) c.lapStartMs = 0;
      audio.beep(true);
      showMessage(game, 'GO!', 900);
    }
    input.pressed.clear(); input.clicked = false;
    return;
  }

  // racing
  game.timeMs += dt * 1000;
  const ctl = game.autodrive
    ? aiControl(p, game.ai[0], p, game.track, dt)
    : driveControl(input);
  for (let i = 0; i < game.cars.length; i++) {
    const car = game.cars[i];
    if (car.finished) continue;
    const c = car.def.isPlayer ? ctl : aiControl(car, game.ai[i], p, game.track, dt);
    const events = stepCar(car, c, dt, game.track);
    collectEvents(game, events, car);
    if (advanceProgress(car, game.track)) {
      const now = game.timeMs;
      if (car.crossings === 0) {
        // First crossing: the grid sits before the line, so this STARTS lap 1.
        car.crossings = 1;
        car.lap = 1;
        car.lapStartMs = now;
      } else {
        car.lastLapMs = now - car.lapStartMs;
        car.lapStartMs = now;
        if (car.bestLapMs == null || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
        car.crossings++;
        if (car.crossings >= RACE.laps + 1) {
          car.finished = true; car.finishMs = now;
          if (car.def.isPlayer) {
            game.state = 'finished';
            showMessage(game, `FINISH — P${playerPosition(game)} · ${fmtTime(now)}`, 1e9);
            audio.beep(true);
          }
        } else {
          car.lap = car.crossings;
          if (car.def.isPlayer) {
            showMessage(game, car.lap === RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`, 1400);
            audio.beep(false);
          }
        }
      }
    }
  }
  audio.engine(Math.abs(p.speed) / p.def.top, p.drifting);
  if (p.drifting && Math.random() < 0.3) audio.scrape();
  idleParticles(game, dt);
  input.pressed.clear(); input.clicked = false;
}

function collectEvents(game, events, car) {
  for (const e of events) {
    if (e.type === 'skid') {
      const bx = e.x - Math.cos(e.angle) * car.def.len * 0.5;
      const by = e.y - Math.sin(e.angle) * car.def.len * 0.5;
      game.skids.push({ x: bx, y: by, angle: e.angle, a: 0.55 });
      if (game.skids.length > 900) game.skids.shift();
    } else if (e.type === 'spark') {
      game.sparks.push({
        x: e.x + (Math.random() - 0.5) * 20, y: e.y + (Math.random() - 0.5) * 20,
        vx: Math.cos(e.angle) * (60 + Math.random() * 140),
        vy: Math.sin(e.angle) * (60 + Math.random() * 140),
        life: 0.35 + Math.random() * 0.25, max: 0.6,
      });
    } else if (e.type === 'dust') {
      game.dust.push({ x: e.x, y: e.y, r: 6 + Math.random() * 8, life: 0.7, max: 0.7 });
    }
  }
}

function idleParticles(game, dt) {
  for (const s of game.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  game.sparks = game.sparks.filter((s) => s.life > 0);
  for (const d of game.dust) { d.r += 14 * dt; d.life -= dt; }
  game.dust = game.dust.filter((d) => d.life > 0);
  for (const k of game.skids) k.a -= dt * 0.02;
  game.skids = game.skids.filter((k) => k.a > 0.05);
}

// ---- staged screenshot scenes -------------------------------------------
// Deterministic setups so each screenshot shows the race at its best.
// `steps` runs the physics forward a fixed number of frames afterwards.
export function stageShot(game, name, audio) {
  game.shot = name;
  const N = game.track.count;
  startRace(game);
  const [p, r1, r2, r3] = game.cars;
  const place = (car, lap, sample, speed) => {
    car.lap = lap;
    car.crossings = lap; // on lap L the car has crossed the line L times
    car._lapComputed = lap;
    car.progress = (lap - 1) * N + sample;
    car.sample = ((sample % N) + N) % N;
    car._prevSample = car.sample;
    const s = game.track.samples[car.sample];
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    car.x = s.x + nx * (car === p ? 0 : 30);
    car.y = s.y + ny * (car === p ? 0 : 30);
    car.angle = s.angle;
    car.speed = speed;
    car.lapStartMs = 0;
  };
  if (name === 'start') {
    game.state = 'countdown';
    game.countdownMs = 1600; // two red lights lit, cars on the grid
    game.lastBeep = 2;
  } else if (name === 'play') {
    game.state = 'racing';
    game.timeMs = 47200;
    // Lap 2, player P2 tucked behind the leader into the right hairpin,
    // sparks already flying: the drift, the chase and the track in one frame.
    // (Samples are post-rotation: the right hairpin sits near sample 150.)
    place(r1, 2, 156, 335);
    place(p, 2, 118, 348);
    place(r2, 2, 96, 320);
    place(r3, 2, 74, 305);
    for (let i = 0; i < 26; i++) {
      collectEvents(game, stepCar(p, { throttle: 1, brake: 0, steer: 0.55 }, 1 / 60, game.track), p);
      collectEvents(game, stepCar(r1, aiControl(r1, game.ai[1], p, game.track, 1 / 60), 1 / 60, game.track), r1);
    }
    p.speed = 348;
  } else if (name === 'end') {
    game.state = 'racing';
    game.timeMs = 154300;
    // Lap 3, final straight: the player leads into the gantry at full speed.
    // (Post-rotation the start straight runs ~690-719 + 0-30; the gantry is
    // sample 0, so the player at 700 is ~20 samples out from the line.)
    place(p, 3, 700, 432);
    place(r1, 3, 672, 420);
    place(r2, 3, 650, 405);
    place(r3, 3, 628, 390);
    showMessage(game, 'FINAL LAP', 1e9);
    for (let i = 0; i < 12; i++) collectEvents(game, stepCar(p, { throttle: 1, brake: 0, steer: 0 }, 1 / 60, game.track), p);
  }
  if (audio) audio.engine(0, false);
}

export { speedKmh };
