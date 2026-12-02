// input.js — keyboard and mouse. Arrows/WASD drive, Space brakes hard,
// R restarts, P pauses, M mutes, Enter/click starts from the title screen.
export function makeInput() {
  const keys = new Set();
  const input = {
    keys, clicked: false, clickX: 0, clickY: 0,
    up: false, down: false, left: false, right: false, brake: false,
    pressed: new Set(), // keys pressed since last read (edge-triggered)
  };
  const code = (e) => e.code;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code(e))) {
      e.preventDefault();
    }
    if (!keys.has(code(e))) input.pressed.add(code(e));
    keys.add(code(e));
    sync();
  });
  window.addEventListener('keyup', (e) => { keys.delete(code(e)); sync(); });
  window.addEventListener('blur', () => { keys.clear(); sync(); });
  window.addEventListener('mousedown', (e) => {
    input.clicked = true; input.clickX = e.clientX; input.clickY = e.clientY;
  });
  function sync() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.brake = keys.has('Space');
  }
  return input;
}

// Driving controls for the player car, from the live input state.
export function driveControl(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: (input.down || input.brake) ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
  };
}
