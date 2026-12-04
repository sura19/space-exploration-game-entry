// The game's rules and state, with no drawing and no browser in it: the skiff,
// the seven systems, the floating nodes, the asteroids, the scan, the fuel and
// the mission clock. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sound, announcements) without the
// world knowing about screens or speakers.
import { BEACON, FUEL, HULL, MISSION_SECONDS, NODES, SCORE, SCAN, SHIP, SYSTEMS, TRACTOR, WORLD } from './config.js';
import { randomRange } from './random.js';

export const KIND_HELIUM = 0;
export const KIND_RELIC = 1;
export const KIND_DATA = 2;
export const KIND_ASTEROID = 3;

export const EVENT_SCAN_DONE = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_BEACON_READY = 32;
export const EVENT_SCAN_START = 64;

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh log line: { text, kind } — kind colours the line in the log panel. */
function logLine(text, kind) {
  return { text, kind: kind || 'info' };
}

/** Each buoy, relic and helium cloud tells its own story, so no two log
 *  lines ever read the same — a repeated line looks like a bug. There are 8
 *  data buoys and 8 relics at most, one flavour each, in pickup order. */
const DATA_FLAVORS = [
  "a surveyor's last star-fix",
  'old star charts, hand-annotated',
  "a derelict's black box",
  'survey drone telemetry',
  'a frozen beacon log',
  "a smuggler's coded manifest",
  "an astronomer's lost notebook",
  "a probe's final transmission",
];
const RELIC_FLAVORS = [
  'a carved shard, older than the Reach',
  'a star-map etched in black glass',
  "a lost crew's dog-tag",
  'a hymn-box that still hums',
  'a coin stamped with a dead sun',
  'a lens that bends starlight',
  'a compass that points home',
  'a seed-pod, warm to the touch',
];

export function createWorld(random) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, targetX: null, targetY: null };
  const systems = SYSTEMS.map((s) => ({ ...s, charted: false, scanProgress: 0 }));
  const nodes = [];
  const asteroids = [];
  const particles = [];
  const stars = [];
  const state = {
    ship,
    systems,
    nodes,
    asteroids,
    particles,
    stars,
    fuel: FUEL.start,
    hull: HULL.max,
    timeLeft: MISSION_SECONDS,
    score: 0,
    helium: 0,
    relics: 0,
    data: 0,
    charted: 0,
    elapsed: 0,
    log: [],
    scanTarget: null,
    beaconLit: false,
    over: false,
    won: false,
    loseReason: '',
    pulseCooldown: 0,
    message: '',
    messageTimer: 0,
  };

  function scatterNodes() {
    nodes.length = 0;
    const kinds = [];
    for (let i = 0; i < NODES.helium; i += 1) kinds.push(KIND_HELIUM);
    for (let i = 0; i < NODES.relic; i += 1) kinds.push(KIND_RELIC);
    for (let i = 0; i < NODES.data; i += 1) kinds.push(KIND_DATA);
    for (const kind of kinds) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        x = randomRange(random, 160, WORLD.width - 160);
        y = randomRange(random, 160, WORLD.height - 160);
        ok = systems.every((s) => distance(x, y, s.x, s.y) > s.radius + 90)
          && distance(x, y, BEACON.x, BEACON.y) > 160;
      }
      nodes.push({ kind, x, y, active: true, phase: random() * TAU, bob: randomRange(random, 6, 14) });
    }
  }

  function scatterAsteroids() {
    asteroids.length = 0;
    for (let i = 0; i < NODES.asteroids; i += 1) {
      const a = random() * TAU;
      asteroids.push({
        x: randomRange(random, 120, WORLD.width - 120),
        y: randomRange(random, 120, WORLD.height - 120),
        vx: Math.cos(a) * randomRange(random, 12, 34),
        vy: Math.sin(a) * randomRange(random, 12, 34),
        radius: randomRange(random, 14, 30),
        spin: randomRange(random, -0.6, 0.6),
        angle: random() * TAU,
        hitCooldown: 0,
      });
    }
  }

  function scatterStars() {
    stars.length = 0;
    for (let i = 0; i < 260; i += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        size: randomRange(random, 0.6, 2.2),
        twinkle: random() * TAU,
        bright: randomRange(random, 0.35, 1),
      });
    }
  }

  function addLog(text, kind) {
    // Never stack two identical lines in a row: a repeated log reads as a bug.
    if (state.log.length > 0 && state.log[0].text === text) return;
    state.log.unshift(logLine(text, kind));
    if (state.log.length > 7) state.log.length = 7;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = randomRange(random, speed * 0.3, speed);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: randomRange(random, 0.4, 0.9), max: 0.9, color, size: randomRange(random, 1.5, 3.5) });
    }
    if (particles.length > 240) particles.splice(0, particles.length - 240);
  }

  function reset() {
    ship.x = BEACON.x;
    ship.y = BEACON.y + 260;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.targetX = null;
    ship.targetY = null;
    for (const s of systems) {
      s.charted = false;
      s.scanProgress = 0;
    }
    state.fuel = FUEL.start;
    state.hull = HULL.max;
    state.timeLeft = MISSION_SECONDS;
    state.score = 0;
    state.helium = 0;
    state.relics = 0;
    state.data = 0;
    state.charted = 0;
    state.elapsed = 0;
    state.log.length = 0;
    state.scanTarget = null;
    state.beaconLit = false;
    state.over = false;
    state.won = false;
    state.loseReason = '';
    state.pulseCooldown = 0;
    state.message = '';
    state.messageTimer = 0;
    particles.length = 0;
    scatterNodes();
    scatterAsteroids();
    scatterStars();
    addLog('SSV Kestrel launched from the Relay Beacon.', 'info');
    addLog('MISSION: chart all 7 systems, then light the beacon.', 'goal');
    addLog('Helium-3 clouds refuel the tanks — fly through them.', 'info');
  }

  /** Nearest uncharted system to the ship, for the HUD and the next-move hint. */
  function nextSystem() {
    let best = null;
    let bestD = Infinity;
    for (const s of systems) {
      if (s.charted) continue;
      const d = distance(ship.x, ship.y, s.x, s.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /** The system in scan range right now, if any. */
  function systemInRange() {
    for (const s of systems) {
      if (!s.charted && distance(ship.x, ship.y, s.x, s.y) < SCAN.range + s.radius) return s;
    }
    return null;
  }

  function startScan(system) {
    if (state.scanTarget || system.charted) return 0;
    state.scanTarget = system;
    system.scanProgress = 0;
    state.fuel = Math.max(0, state.fuel - FUEL.scanCost);
    addLog(`Scanning ${system.name}… hold steady, pilot.`, 'scan');
    return EVENT_SCAN_START;
  }

  function finishScan(system) {
    system.charted = true;
    system.scanProgress = 1;
    state.charted += 1;
    state.score += SCORE.scan;
    state.scanTarget = null;
    addLog(`${system.name} CHARTED +${SCORE.scan} — ${system.find}`, 'find');
    burst(system.x, system.y - system.radius, '#5fd8e8', 26, 120);
    if (state.charted === systems.length) {
      addLog('ALL 7 SYSTEMS CHARTED — fly to the Relay Beacon and press E!', 'goal');
      state.message = 'ALL SYSTEMS CHARTED — LIGHT THE BEACON!';
      state.messageTimer = 4;
      return EVENT_SCAN_DONE | EVENT_BEACON_READY;
    }
    const next = nextSystem();
    if (next) addLog(`Next: ${next.name}, ${Math.round(distance(ship.x, ship.y, next.x, next.y))} km out.`, 'info');
    return EVENT_SCAN_DONE;
  }

  function collectNode(node) {
    node.active = false;
    if (node.kind === KIND_HELIUM) {
      state.helium += 1;
      state.fuel = Math.min(FUEL.max, state.fuel + 12);
      state.score += SCORE.helium;
      addLog(`Helium-3 cloud ${state.helium} scooped +${SCORE.helium} — tanks +12.`, 'fuel');
      burst(node.x, node.y, '#5fd8e8', 14, 90);
    } else if (node.kind === KIND_RELIC) {
      state.relics += 1;
      state.score += SCORE.relic;
      addLog(`RELIC ${state.relics} recovered +${SCORE.relic} — ${RELIC_FLAVORS[(state.relics - 1) % RELIC_FLAVORS.length]}.`, 'find');
      burst(node.x, node.y, '#f2c14e', 18, 100);
    } else {
      state.data += 1;
      state.score += SCORE.data;
      addLog(`Data buoy ${state.data} decoded +${SCORE.data} — ${DATA_FLAVORS[(state.data - 1) % DATA_FLAVORS.length]}.`, 'find');
      burst(node.x, node.y, '#b78cf2', 14, 90);
    }
    return EVENT_COLLECT;
  }

  function lose(reason) {
    if (state.over) return EVENT_LOSE;
    state.over = true;
    state.won = false;
    state.loseReason = reason;
    addLog(reason, 'bad');
    return EVENT_LOSE;
  }

  function win() {
    if (state.over) return EVENT_WIN;
    state.over = true;
    state.won = true;
    state.beaconLit = true;
    state.message = '';
    state.messageTimer = 0;
    const fuelBonus = Math.round(state.fuel) * 2;
    const timeBonus = Math.round(state.timeLeft) * 1;
    state.score += SCORE.beacon + fuelBonus + timeBonus;
    addLog(`RELAY LIT +${SCORE.beacon} — the Reach answers back. Fuel bonus +${fuelBonus}, time bonus +${timeBonus}.`, 'win');
    burst(BEACON.x, BEACON.y, '#f2c14e', 60, 220);
    burst(BEACON.x, BEACON.y, '#5fd8e8', 40, 160);
    return EVENT_WIN;
  }

  /**
   * One fixed step. `thrust` is {x, y} unit thrust (WASD/arrows or fly-to),
   * `scan` true while E is held, `pulse` true on a Space press this step.
   * Returns bit flags of what happened.
   */
  function step(dt, thrust, scan, pulse) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // Thrust: accelerate, drain fuel, drift with drag. No fuel, no thrust.
    const mag = Math.hypot(thrust.x, thrust.y);
    ship.thrusting = mag > 0.05 && state.fuel > 0;
    if (ship.thrusting) {
      const nx = thrust.x / (mag || 1);
      const ny = thrust.y / (mag || 1);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
      if (random() < 0.5) {
        particles.push({
          x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
          vx: -Math.cos(ship.angle) * 90 + randomRange(random, -20, 20),
          vy: -Math.sin(ship.angle) * 90 + randomRange(random, -20, 20),
          life: 0.35, max: 0.35, color: '#ff9a3d', size: 2.5,
        });
      }
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
    ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));

    // Tractor pulse pulls nearby nodes in.
    if (pulse && state.pulseCooldown <= 0) {
      state.pulseCooldown = TRACTOR.pulseCooldown;
      for (const node of nodes) {
        if (!node.active) continue;
        const d = distance(ship.x, ship.y, node.x, node.y);
        if (d < TRACTOR.pulseRadius) {
          node.x += ((ship.x - node.x) / d) * 60;
          node.y += ((ship.y - node.y) / d) * 60;
        }
      }
    }

    // Pick up nodes by flying through them.
    for (const node of nodes) {
      if (!node.active) continue;
      if (distance(ship.x, ship.y, node.x, node.y) < TRACTOR.pickupRadius + node.bob * 0.4) {
        events |= collectNode(node);
      }
    }

    // Asteroids drift, spin and bounce off the world edge; hits cost hull.
    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < a.radius || a.x > WORLD.width - a.radius) a.vx *= -1;
      if (a.y < a.radius || a.y > WORLD.height - a.radius) a.vy *= -1;
      if (a.hitCooldown > 0) a.hitCooldown -= dt;
      const d = distance(ship.x, ship.y, a.x, a.y);
      if (a.hitCooldown <= 0 && d < a.radius + SHIP.radius) {
        a.hitCooldown = 1;
        state.hull -= HULL.asteroidHit;
        const push = 160;
        ship.vx += ((ship.x - a.x) / (d || 1)) * push;
        ship.vy += ((ship.y - a.y) / (d || 1)) * push;
        burst(ship.x, ship.y, '#ff6a5e', 16, 130);
        addLog(`Asteroid strike! Hull −${HULL.asteroidHit} — ${Math.max(0, state.hull)} left.`, 'bad');
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          return events | lose('HULL BREACHED — the Kestrel is lost among the rocks.');
        }
      }
    }

    // Scanning: hold E near an uncharted system; the ring fills, then it charts.
    const near = systemInRange();
    if (scan && near && !state.scanTarget) events |= startScan(near);
    if (state.scanTarget) {
      const target = state.scanTarget;
      if (distance(ship.x, ship.y, target.x, target.y) > SCAN.range + target.radius + 60 || !scan) {
        target.scanProgress = 0;
        state.scanTarget = null;
        addLog(`Scan of ${target.name} interrupted — hold E inside the ring.`, 'info');
      } else {
        target.scanProgress += dt / SCAN.seconds;
        if (target.scanProgress >= 1) events |= finishScan(target);
      }
    }

    // The beacon: once all seven are charted, press E beside it to light it.
    if (!state.beaconLit && state.charted === systems.length && scan
      && distance(ship.x, ship.y, BEACON.x, BEACON.y) < 150) {
      return events | win();
    }

    // Particles fade.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state.fuel <= 0) return events | lose('FUEL EMPTY — the Kestrel drifts dark, out of reach of home.');
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return events | lose('MISSION CLOCK EXPIRED — the window home has closed.');
    }
    return events;
  }

  reset();
  return { state, reset, step, nextSystem, systemInRange, startScan };
}
