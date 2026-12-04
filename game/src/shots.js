// The screenshot scenes behind ?shot=start|play|discovery|victory.
// Each one drives the real world into a real game state — a fresh world,
// then a short scripted flight or a staged scan — and returns the screen to
// draw over it. Same seed, same frame, every time.
import { STEP } from './config.js';
import { EVENT_WIN, KIND_DATA, KIND_HELIUM, KIND_RELIC } from './world.js';
import { SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const PLAY_SECONDS = 30;

/** Steer the ship toward the nearest uncharted system, and toward a node on
 *  the way. Coasts (no thrust, no fuel) once fast, so a long flight survives. */
function autopilot(state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 180) return { x: 0, y: 0 };
  let target = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active) continue;
    const d = Math.hypot(node.x - ship.x, node.y - ship.y);
    if (d < 260 && d < bestD) {
      bestD = d;
      target = node;
    }
  }
  if (!target) {
    for (const s of state.systems) {
      if (s.charted) continue;
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < bestD) {
        bestD = d;
        target = s;
      }
    }
  }
  if (!target) return { x: 0, y: 0 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

/** Play the world forward for `seconds`, thrusting by autopilot and scanning
 *  whenever a system is in range, so the frame is a real mid-game moment. */
function playForward(world, seconds) {
  const state = world.state;
  for (let t = 0; t < seconds; t += STEP) {
    const thrust = autopilot(state);
    const near = world.systemInRange();
    world.step(STEP, thrust, Boolean(near), false);
    if (state.over) break;
  }
}

/** Fly the ship to one node of `kind` and collect it, by real thrust steps. */
function collectOne(world, kind) {
  const state = world.state;
  const node = state.nodes.find((n) => n.kind === kind && n.active);
  if (!node) return;
  for (let t = 0; t < 10; t += STEP) {
    const dx = node.x - state.ship.x;
    const dy = node.y - state.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    const thrust = speed > 200 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d };
    world.step(STEP, thrust, false, false);
    if (!node.active || state.over) break;
  }
}

/** Hold E beside `system` until its scan completes, by real steps. */
function scanSystem(world, system) {
  const state = world.state;
  state.ship.x = system.x - system.radius - 120;
  state.ship.y = system.y + 40;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.atan2(system.y - state.ship.y, system.x - state.ship.x);
  for (let i = 0; i < 3 / STEP; i += 1) {
    world.step(STEP, { x: 0, y: 0 }, true, false);
    if (system.charted || state.over) break;
  }
}

/** Stage a named scene and return the screen to draw and the best score to show. */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'start') {
    // Title over the live map: a few seconds of drift so stars and planets sit naturally.
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, false);
    state.timeLeft = 600;
    return { screen: SCREEN_TITLE, best: 1240 };
  }
  if (name === 'discovery') {
    // A short real flight, then a staged scan of Auralis: the discovery, the
    // banner and a full log, with fuel and hull intact.
    playForward(world, 10);
    if (state.over) world.reset();
    scanSystem(world, state.systems[0]);
    // Stay beside Auralis so the discovery and its planet share the frame.
    state.message = 'AURALIS CHARTED — LIVING OCEANS FOUND';
    state.messageTimer = 10;
    return { screen: state.over ? SCREEN_LOSE : SCREEN_PLAY, best: 1240 };
  }
  if (name === 'victory') {
    // Chart everything, pick up one of each cargo on the way, light the
    // beacon, and show the win screen with a full log.
    playForward(world, 16);
    if (state.over) world.reset();
    for (const system of state.systems) {
      if (system.charted) continue;
      scanSystem(world, system);
      if (state.over) break;
    }
    if (!state.over) {
      collectOne(world, KIND_HELIUM);
      collectOne(world, KIND_RELIC);
      collectOne(world, KIND_DATA);
    }
    if (!state.over) {
      state.ship.x = 1300;
      state.ship.y = 900 + 110;
      state.ship.vx = 0;
      state.ship.vy = 0;
      for (let i = 0; i < 2 / STEP; i += 1) {
        const events = world.step(STEP, { x: 0, y: -1 }, true, false);
        if (events & EVENT_WIN) break;
      }
    }
    return { screen: state.won ? SCREEN_WIN : SCREEN_LOSE, best: 1240 };
  }
  // Default: 'play' — a real mid-game frame with systems charted, cargo aboard.
  playForward(world, PLAY_SECONDS);
  if (state.over) {
    // The long flight ran dry: stage a shorter, survivable one instead.
    world.reset();
    playForward(world, 14);
  }
  state.message = '';
  state.messageTimer = 0;
  return { screen: state.over ? SCREEN_LOSE : SCREEN_PLAY, best: 1240 };
}
