// Keyboard + mouse input. The game polls `keys` every frame; one-shot
// actions (start, item, pause…) are queued in `pressed` and drained by
// the game loop so a tap between frames is never lost.

export const keys = {
  left: false, right: false, up: false, down: false, drift: false,
};
export const pressed = new Set();
export const pointer = { x: 0, y: 0, down: false, clicked: null };

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

export function initInput(canvas) {
  addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (!e.repeat) pressed.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const k = KEYMAP[e.code];
    if (k) keys[k] = false;
  });
  addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    pointer.down = false;
  });

  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e); pointer.x = p.x; pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e);
    pointer.x = p.x; pointer.y = p.y; pointer.down = true;
    pointer.clicked = { x: p.x, y: p.y };
  });
  addEventListener('pointerup', () => { pointer.down = false; });
}

// Steering from mouse: while the pointer is held, the kart leans toward
// the side of the screen being held (left third / right third), and the
// middle third is pure throttle. Returns -1, 0 or 1.
export function mouseSteer(width) {
  if (!pointer.down) return 0;
  if (pointer.x < width * 0.36) return -1;
  if (pointer.x > width * 0.64) return 1;
  return 0;
}
export const mouseThrottle = () => pointer.down;
