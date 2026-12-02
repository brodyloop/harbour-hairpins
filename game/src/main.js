// main.js — bootstrap: canvas, game loop, and the ?shot= scenes that the
// screenshots are taken from (start / play / end, deterministic).
import { makeGame, update, stageShot } from './game.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = makeGame();
window.__game = game; // dev probe handle: lets a test read lap/position live
const input = makeInput();
const audio = makeAudio();
const status = document.getElementById('status');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280 * dpr;
  canvas.height = 720 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (params.get('autodrive') === '1') game.autodrive = true; // dev probe only
if (shot === 'start' || shot === 'play' || shot === 'end') {
  // Staged scene: run the fixed setup, render one frame, stop. The shot is
  // a real render of the game's own code, not a composite.
  stageShot(game, shot, audio);
  render(ctx, game);
  status.textContent = `Harbour Hairpins — ${shot} shot`;
  document.title = `Harbour Hairpins — ${shot}`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(game, input, audio, dt);
    render(ctx, game);
    status.textContent = `Harbour Hairpins, lap ${game.cars[0]?.lap ?? 1} of 3`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
