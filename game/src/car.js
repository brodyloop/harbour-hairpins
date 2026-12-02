// car.js — one car's physics: throttle, braking, steering, drift.
// A car is a point with a heading, a forward speed and a sideways slide;
// the slide is what makes hairpins feel like hairpins.
import { RACE } from './config.js';
import { nearestSample } from './track.js';

export function makeCar(def, track, gridIndex, lane) {
  const N = track.count;
  const idx = ((gridIndex % N) + N) % N;
  const s = track.samples[idx];
  const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
  return {
    def, x: s.x + nx * lane, y: s.y + ny * lane, angle: s.angle,
    speed: 0, slide: 0, steer: 0,
    sample: idx, progress: track.count + gridIndex, // grid sits just before the line, lap 1
    lap: 1, crossings: 0, _lapComputed: 1, finished: false, finishMs: null,
    offTrack: false, drifting: false, scraping: false,
    lapStartMs: 0, lastLapMs: null, bestLapMs: null,
  };
}

// Advance one car one frame. `ctl` is {throttle 0..1, brake 0..1, steer -1..1}.
// Returns the skid/spark events the renderer turns into marks and particles.
export function stepCar(car, ctl, dt, track) {
  const def = car.def;
  const events = [];
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.dist > RACE.trackHalfWidth + 6;
  car.scraping = near.dist > RACE.trackHalfWidth - 4 && near.dist < RACE.trackHalfWidth + 26;

  const grip = car.offTrack ? def.grip * RACE.offTrackSlow : def.grip;
  const top = car.offTrack ? def.top * 0.45 : def.top;

  // Longitudinal: throttle, brake, drag, reverse.
  if (ctl.throttle > 0) car.speed += def.accel * ctl.throttle * dt;
  if (ctl.brake > 0) {
    car.speed -= (car.speed > 8 ? def.brake : def.accel * 0.55) * ctl.brake * dt;
  }
  car.speed -= car.speed * 0.22 * dt;                    // drag
  if (car.offTrack) car.speed -= car.speed * 0.5 * dt;   // gravel/concrete scrub
  if (car.speed < -90) car.speed = -90;
  if (car.speed > top) car.speed = top;

  // Steering: less bite at very low speed, and the car only turns while moving.
  const spd = Math.abs(car.speed);
  const steerTarget = ctl.steer * (0.55 + 0.45 * Math.min(1, spd / 160));
  car.steer += (steerTarget - car.steer) * Math.min(1, 10 * dt);
  const turnRate = car.steer * grip * 0.62 * Math.min(1, spd / 120) * Math.sign(car.speed || 1);
  car.angle += turnRate * dt;

  // Drift: hard steering at speed builds sideways slide; slide bleeds off
  // and leaves the skid marks. The slide is capped so the car stays drivable.
  const driftIn = Math.abs(car.steer) > 0.72 && spd > 210;
  car.slide += (driftIn ? car.steer * spd * 0.42 - car.slide : -car.slide * 4) * dt;
  car.slide = Math.max(-140, Math.min(140, car.slide));
  car.drifting = driftIn && Math.abs(car.slide) > 34;
  if (car.drifting) events.push({ type: 'skid', x: car.x, y: car.y, angle: car.angle, def });
  if (car.drifting && Math.random() < 0.5) {
    events.push({ type: 'spark', x: car.x, y: car.y, angle: car.angle + Math.PI / 2 });
  }
  if (car.scraping && spd > 120 && Math.random() < 0.4) {
    events.push({ type: 'spark', x: car.x, y: car.y, angle: car.angle + Math.PI / 2 });
  }
  if (car.offTrack && spd > 60 && Math.random() < 0.35) {
    events.push({ type: 'dust', x: car.x, y: car.y });
  }

  const heading = car.angle + Math.atan2(car.slide, Math.max(60, spd)) * 0.85;
  car.x += Math.cos(heading) * car.speed * dt;
  car.y += Math.sin(heading) * car.speed * dt;
  // The terminal apron is the edge of the world: a car that reaches it
  // bounces back instead of driving off into the harbour water.
  if (car.x < 80 || car.x > 2520 || car.y < 80 || car.y > 1720) {
    car.x = Math.max(80, Math.min(2520, car.x));
    car.y = Math.max(80, Math.min(1720, car.y));
    car.speed *= 0.5;
  }
  return events;
}

// Unwrapped progress along the loop (samples), for laps and positions.
// Returns true when the car crossed the start/finish line. Note the grid
// sits just before the line, so the first crossing STARTS lap 1 — it is not
// a completed lap (that is why laps are counted in game.js, not here).
export function advanceProgress(car, track) {
  const N = track.count;
  let delta = car.sample - (car._prevSample ?? car.sample);
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  car._prevSample = car.sample;
  car.progress += delta;
  const lap = Math.floor(car.progress / N) + 1;
  if (lap !== car._lapComputed) {
    car._lapComputed = lap;
    return true; // crossed the line
  }
  return false;
}

export function speedKmh(car) {
  return Math.max(0, Math.round(Math.abs(car.speed) * RACE.kmPerPx));
}
