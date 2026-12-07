// Keyboard and mouse input: the held keys each frame, and the one-shot
// actions (pass, shoot, confirm, pause, restart, mute) consumed once.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = { x: 0, y: 0, clicked: false };
  let hasMouse = false;

  function keyAction(code) {
    if (code === 'KeyX' || code === 'KeyK') return ACTION_PASS;
    if (code === 'Space' || code === 'KeyJ') return ACTION_SHOOT;
    if (code === 'Enter') return ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
    if (code === 'KeyR') return ACTION_RESTART;
    if (code === 'KeyM') return ACTION_MUTE;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    queued |= keyAction(event.code);
    // Space and arrows would scroll the page; the game owns them.
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, clicked: false };
    hasMouse = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, clicked: true };
    hasMouse = true;
    // A click is also a confirm (start the match, restart after full time).
    queued |= ACTION_CONFIRM;
  });

  return {
    /** Normalised move direction from the held keys, or [0, 0]. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x === 0 && y === 0) return [0, 0];
      const length = Math.hypot(x, y);
      return [x / length, y / length];
    },
    /** True while Shift (either side) is held: sprint, while stamina lasts. */
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** One-shot actions since the last call, as a bit mask. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** The last mouse position in canvas pixels, and whether it was just clicked. */
    takeMouse() {
      const taken = { ...mouse, hasMouse };
      mouse.clicked = false;
      return taken;
    },
  };
}
