// config.js — every tunable number for Harbour Hairpins, in one place.
// The harbour circuit, the four cars, the physics feel and the race format.
export const WORLD = { w: 2600, h: 1800 };

export const RACE = {
  laps: 3,
  countdownMs: 3000,          // three red lights, one second apart
  samples: 720,               // centreline samples around the loop
  trackHalfWidth: 85,         // asphalt half-width in world units
  offTrackSlow: 0.55,         // grip multiplier once a car leaves the asphalt
  kmPerPx: 0.55,              // display speed: px/s -> km/h
};

// Control points of the closed harbour loop, driven clockwise. The shape is
// the game: a long start straight, a tight right hairpin, a top sweeper,
// an S-curve, then a tight left hairpin back onto the straight.
export const CONTROL_POINTS = [
  [500, 1420], [1500, 1440], [2050, 1380], [2280, 1150],
  [2150, 850], [1950, 620], [1500, 480], [1150, 560],
  [800, 420], [450, 520], [330, 900], [380, 1250],
];

// The four cars. Silhouettes differ on purpose (criterion 4): the player is
// a low coupe, the rivals a hatch, a long coupe and a boxy hauler.
export const CARS = [
  { id: 'player', name: 'PIER RUNNER', no: 7,  color: '#17c3b2', dark: '#0a7d74',
    accent: '#e8f6f3', top: 445, accel: 300, brake: 520, grip: 3.4, len: 52, wid: 26, isPlayer: true },
  { id: 'rival-1', name: 'CRATE KING', no: 12, color: '#ff7a1a', dark: '#b34d00',
    accent: '#ffe1c2', top: 452, accel: 292, brake: 500, grip: 3.3, len: 48, wid: 26 },
  { id: 'rival-2', name: 'GANTRY GHOST', no: 23, color: '#9b5cff', dark: '#5b21b6',
    accent: '#e6dbff', top: 438, accel: 308, brake: 540, grip: 3.5, len: 54, wid: 25 },
  { id: 'rival-3', name: 'TIDE HAULER', no: 5, color: '#ffc233', dark: '#a67c00',
    accent: '#fff3c4', top: 428, accel: 285, brake: 490, grip: 3.2, len: 60, wid: 28 },
];

export const AI = {
  lookAheadBase: 90,          // px ahead on the centreline the AI steers at
  lookAheadSpeed: 0.55,       // extra look-ahead per px/s of speed
  brakeCurvature: 0.012,      // curvature above which the AI brakes early
  rubberBand: 420,            // progress gap (samples) where banding kicks in
  rubberSlow: 0.93,           // multiplier when an AI car is far ahead
  rubberFast: 1.07,           // multiplier when an AI car is far behind
  skillSpread: 0.03,          // per-car top-speed jitter, keeps the field close
};
