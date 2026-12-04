// VELA DRIFT — every tuning number, colour and world fact in one place.
// The screen is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The star map itself is
// a larger world (WORLD) that the camera pans across as the ship flies.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Mission clock: 10 minutes of ship time to finish the chart and light the beacon. */
export const MISSION_SECONDS = 600;

/** Fuel the skiff launches with, and the most its tanks hold. */
export const FUEL = { start: 100, max: 100, thrustPerSecond: 4, scanCost: 2 };

/** Hull integrity: asteroid hits cost this much; 0 means the skiff is lost. */
export const HULL = { max: 100, asteroidHit: 14 };

/** Ship handling: thrust acceleration, drag, top speed, turning feel. */
export const SHIP = {
  radius: 13,
  accel: 340,
  drag: 0.55,
  maxSpeed: 320,
  turnRate: 5.2,
};

/** How close the skiff must be to scan a planet, and how long a scan takes. */
export const SCAN = { range: 250, seconds: 1.6 };

/** Tractor beam: pick up a node this close, or pulse Space to pull from farther. */
export const TRACTOR = { pickupRadius: 30, pulseRadius: 110, pulseCooldown: 1.2 };

/** Points: scanning a system is the big prize; relics and data pay less. */
export const SCORE = { scan: 150, relic: 80, data: 60, helium: 20, beacon: 250 };

/** The seven systems of the Kestrel Reach, in chart order. Each one is a place
 *  worth reaching: its own colour, size, ring and the discovery its scan logs. */
export const SYSTEMS = [
  { name: 'AURALIS', x: 420, y: 380, radius: 64, color: '#3ec98f', dark: '#1d6b4a', ring: false, find: 'Living oceans under a green sky — tide-marks spell a map.' },
  { name: 'BRINDLE', x: 1150, y: 300, radius: 52, color: '#e07840', dark: '#8a3d16', ring: false, find: 'Rust dunes hide a buried riverbed, still warm to the scan.' },
  { name: 'CORVO', x: 2050, y: 420, radius: 72, color: '#9fd8f2', dark: '#4a7d9e', ring: true, find: 'An ice giant ringed in pale dust — the rings sing at 40 Hz.' },
  { name: 'KAVETH', x: 2280, y: 1150, radius: 58, color: '#e84a3a', dark: '#6e150c', ring: false, find: 'Volcanoes breathe in rhythm; lava tubes run like veins.' },
  { name: 'LUMEN', x: 1450, y: 1450, radius: 56, color: '#b78cf2', dark: '#5d3a9e', ring: false, find: 'Crystal forests catch the starlight and throw it back in chords.' },
  { name: 'SABLE', x: 620, y: 1350, radius: 78, color: '#f2c14e', dark: '#9e7a1e', ring: true, find: 'A banded giant; its storms have circled for a thousand years.' },
  { name: 'IRIX', x: 350, y: 950, radius: 48, color: '#7ddb6a', dark: '#2f6b2a', ring: false, find: 'Storm belts over jade seas — lightning writes, then erases.' },
];

/** The relay beacon at the heart of the Reach. Light it once all seven are charted. */
export const BEACON = { x: 1300, y: 900, radius: 34 };

/** Floating finds: helium-3 clouds refuel, relic shards score, data buoys log lore. */
export const NODES = { helium: 14, relic: 8, data: 8, asteroids: 14 };

export const PALETTE = {
  space: '#070a18',
  nebulaA: '#1b2a5e',
  nebulaB: '#3a1b4d',
  panel: 'rgb(8, 14, 30)', // fully opaque: a translucent panel lets planet
  // labels ghost through the log and systems lists behind the text.
  panelEdge: '#3a5a8a',
  text: '#eef4ff',
  muted: '#9fb2d8',
  gold: '#f2c14e',
  cyan: '#5fd8e8',
  green: '#7ddb6a',
  red: '#ff6a5e',
  violet: '#b78cf2',
  ship: '#ffd76a',
  flame: '#ff9a3d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'vela-drift.best';
