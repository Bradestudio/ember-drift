// Keyboard and mouse input: arrows/WASD to drive, Space to boost, mouse for menus.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
  const code = (e) => e.code;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(code(e));
  });
  window.addEventListener('keyup', (e) => keys.delete(code(e)));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
  });
  return input;
}

function down(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

/** The player's drive input for this step, from keys held right now. */
export function readDrive(input) {
  const throttle = down(input, 'ArrowUp', 'KeyW') ? 1 : down(input, 'ArrowDown', 'KeyS') ? -1 : 0;
  const steer = down(input, 'ArrowLeft', 'KeyA') ? -1 : down(input, 'ArrowRight', 'KeyD') ? 1 : 0;
  return { throttle, steer, boost: down(input, 'Space'), drift: down(input, 'ShiftLeft', 'ShiftRight') };
}

/** True once when a fresh key press happens; callers clear it by consuming. */
export function pressed(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

/** True once for a mouse click; consumes it. */
export function consumeClick(input) {
  if (!input.clicked) return null;
  input.clicked = false;
  return { x: input.clickX, y: input.clickY };
}
