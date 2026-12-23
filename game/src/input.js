// Keyboard and mouse. Held keys become steering and pedals; presses are queued so none is lost between frames.

const HOLD = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  drift: ['Space', 'ShiftLeft', 'ShiftRight'],
};
const PRESS = { KeyE: 'item', Enter: 'confirm', KeyP: 'pause', Escape: 'pause', KeyR: 'restart', KeyM: 'mute' };

export function createInput(canvas) {
  const held = new Set();
  let presses = [];
  let clicks = [];
  let pointer = null;
  const known = new Set(Object.values(HOLD).flat());
  const down = (name) => HOLD[name].some((code) => held.has(code));

  const place = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * 1280, y: ((event.clientY - box.top) / box.height) * 720 };
  };
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (known.has(event.code)) held.add(event.code);
    if (!event.repeat && PRESS[event.code]) presses.push(PRESS[event.code]);
    if (known.has(event.code) || PRESS[event.code]) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  window.addEventListener('pointermove', (event) => {
    pointer = place(event);
  });
  window.addEventListener('pointerdown', (event) => {
    pointer = place(event);
    if (event.button === 0) clicks.push(pointer);
  });

  return {
    /** The driving controls right now, with `useItem` left for the caller to fill in. */
    driving() {
      return {
        steer: (down('right') ? 1 : 0) - (down('left') ? 1 : 0),
        throttle: down('up') ? 1 : 0,
        brake: down('down'),
        drift: down('drift'),
        useItem: false,
      };
    },
    takePresses() {
      const taken = presses;
      presses = [];
      return taken;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    pointer: () => pointer,
  };
}
