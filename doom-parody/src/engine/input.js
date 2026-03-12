// Input manager — keyboard + mouse pointer lock

export const keys = {};
export let mouseDX = 0;
export let mouseDown = false;

let _mouseDXAccum = 0;

export function initInput(canvas) {
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousedown', e => {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    } else {
      mouseDown = true;
    }
  });
  canvas.addEventListener('mouseup', () => { mouseDown = false; });

  document.addEventListener('mousemove', e => {
    if (document.pointerLockElement === canvas) {
      _mouseDXAccum += e.movementX;
    }
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) {
      // pointer unlocked — keep keys cleared for safety
      Object.keys(keys).forEach(k => { keys[k] = false; });
    }
  });
}

// Call once per frame to consume accumulated mouse movement
export function consumeMouseDX() {
  const v = _mouseDXAccum;
  _mouseDXAccum = 0;
  return v;
}

export function isPointerLocked(canvas) {
  return document.pointerLockElement === canvas;
}
