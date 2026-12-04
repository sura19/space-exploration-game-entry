// Keyboard and mouse, with no game rules in it: it only reports what the
// pilot is doing — thrust direction, scan held, pulse pressed, clicks, and
// one-shot actions (confirm, pause, mute) the main loop consumes.
import { WORLD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEY_THRUST = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** `toWorld(screenX, screenY)` maps a canvas click into world coordinates. */
export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = 0;
  let pulseQueued = false;
  let clickTarget = null;
  let clickConsumed = false;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'Space') pulseQueued = true;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const point = toWorld(event.clientX - rect.left, event.clientY - rect.top);
    clickTarget = { x: point.x, y: point.y };
    clickConsumed = false;
    // A click is also a confirm on menus (start / restart).
    actions |= ACTION_CONFIRM;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  /** Thrust from WASD/arrows, normalised; {x:0,y:0} when no key is held. */
  function thrustVector() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const dir = KEY_THRUST[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const mag = Math.hypot(x, y);
    if (mag === 0) return { x: 0, y: 0 };
    return { x: x / mag, y: y / mag };
  }

  function scanHeld() {
    return keys.has('KeyE');
  }

  /** True once per Space press; consumed by the caller each step. */
  function takePulse() {
    const p = pulseQueued;
    pulseQueued = false;
    return p;
  }

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  /** The latest click's world point, once, for fly-to steering. */
  function takeClickTarget() {
    if (clickTarget === null || clickConsumed) return null;
    clickConsumed = true;
    return clickTarget;
  }

  /** The latest click's world point without consuming it (menus use this). */
  function peekClickTarget() {
    return clickTarget;
  }

  return { thrustVector, scanHeld, takePulse, takeActions, takeClickTarget, peekClickTarget };
}

/** Fly-to steering: thrust toward a world point, easing off as the ship arrives. */
export function steerTo(ship, targetX, targetY) {
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 24) return { x: 0, y: 0, arrived: true };
  const slow = Math.min(1, d / 180);
  return { x: (dx / d) * slow, y: (dy / d) * slow, arrived: false };
}

export { WORLD };
