// Keyboard and mouse, read once a frame. Moving the mouse looks around while the pointer is captured;
// a click captures it. Left button mines (held), right button places (held), F flips gravity, 1-5 pick a
// block and Enter or R starts and restarts.

const MOVE_KEYS = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const pending = {
    lookX: 0,
    lookY: 0,
    slot: -1,
    wheel: 0,
    flip: false,
    confirm: false,
    pause: false,
    restart: false,
  };
  let locked = false;
  let wasLocked = false;
  let breakHeld = false;
  let placeHeld = false;

  function press(key) {
    if (key === 'KeyF') pending.flip = true;
    if (key === 'Enter') pending.confirm = true;
    if (key === 'Escape') pending.pause = true;
    if (key === 'KeyR') pending.restart = true;
    if (/^Digit[1-5]$/.test(key)) pending.slot = Number(key.slice(5)) - 1;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
      return;
    }
    held.add(event.code);
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    press(event.code);
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
    breakHeld = false;
    placeHeld = false;
  });

  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked) wasLocked = true;
    if (!locked && wasLocked) {
      held.clear();
      breakHeld = false;
      placeHeld = false;
    }
  });

  window.addEventListener('mousemove', (event) => {
    if (!locked) return;
    pending.lookX += event.movementX;
    pending.lookY += event.movementY;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (!locked) {
      canvas.requestPointerLock();
      event.preventDefault();
      return;
    }
    if (event.button === 0) breakHeld = true;
    if (event.button === 2) placeHeld = true;
    event.preventDefault();
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) breakHeld = false;
    if (event.button === 2) placeHeld = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener(
    'wheel',
    (event) => {
      if (!locked) return;
      pending.wheel += event.deltaY > 0 ? 1 : -1;
      event.preventDefault();
    },
    { passive: false },
  );

  return {
    takeFrame() {
      const frame = {
        move: {
          forward: (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0),
          right: (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0),
        },
        jump: held.has('Space'),
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        lookX: pending.lookX,
        lookY: pending.lookY,
        slot: pending.slot,
        wheel: pending.wheel,
        flip: pending.flip,
        confirm: pending.confirm,
        pause: pending.pause,
        restart: pending.restart,
        breakHeld: breakHeld && locked,
        placeHeld: placeHeld && locked,
      };
      pending.lookX = 0;
      pending.lookY = 0;
      pending.slot = -1;
      pending.wheel = 0;
      pending.flip = false;
      pending.confirm = false;
      pending.pause = false;
      pending.restart = false;
      return frame;
    },
    isLocked() {
      return locked;
    },
    release() {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}
