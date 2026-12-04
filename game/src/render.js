// Everything the eye sees, and nothing else: the star map, the planets, the
// skiff, the particles, and the whole HUD — top bar, fuel and hull, the
// systems list, the discovery log, the resource counts, the minimap and the
// title / win / lose screens. All art is drawn here in code; no image files.
import { BEACON, FONT, PALETTE, SCAN, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_WIN = 3;
export const SCREEN_LOSE = 4;

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  /** Camera: the view follows the ship, clamped inside the world. */
  function cameraFor(ship) {
    return {
      x: clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  function drawBackground(cam, time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Two soft nebulae, fixed to the world so the map feels like one place.
    const nebula = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x - cam.x, y - cam.y, 0, x - cam.x, y - cam.y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(7,10,24,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - cam.x - r, y - cam.y - r, r * 2, r * 2);
    };
    nebula(500, 400, 620, 'rgba(27,42,94,0.55)');
    nebula(2100, 1400, 700, 'rgba(58,27,77,0.5)');
    nebula(1300, 900, 500, 'rgba(20,60,80,0.35)');
  }

  function drawStars(state, cam, time) {
    for (const star of state.stars) {
      const x = star.x - cam.x;
      const y = star.y - cam.y;
      if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
      const tw = 0.7 + 0.3 * Math.sin(time * 2 + star.twinkle);
      ctx.globalAlpha = star.bright * tw;
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(system, cam, time, labels) {
    const x = system.x - cam.x;
    const y = system.y - cam.y;
    if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
    const r = system.radius;
    if (system.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(238,244,255,0.5)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242,193,78,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.45, r * 0.34, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, system.color);
    g.addColorStop(1, system.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // Bands and craters, placed deterministically from the planet's own numbers.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = system.dark;
    for (let i = 0; i < 3; i += 1) {
      const by = y - r * 0.5 + i * r * 0.5;
      ctx.fillRect(x - r, by, r * 2, r * 0.16);
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    const craters = [[-0.3, 0.2, 0.16], [0.35, -0.25, 0.12], [0.1, 0.45, 0.1]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(x + cx * r, y + cy * r, cr * r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Scan ring while a scan runs; a soft halo once charted.
    if (system.scanProgress > 0 && !system.charted) {
      ctx.strokeStyle = '#5fd8e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 14, -Math.PI / 2, -Math.PI / 2 + TAU * system.scanProgress);
      ctx.stroke();
    }
    if (system.charted) {
      ctx.strokeStyle = 'rgba(125,219,106,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, r + 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name label above the planet — hidden under title/win/lose overlays,
    // where it would ghost through and collide with the overlay text.
    if (labels) {
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(7,10,24,0.75)';
      const labelW = ctx.measureText(system.name).width + 16;
      ctx.fillRect(x - labelW / 2, y - r - 30, labelW, 20);
      ctx.fillStyle = system.charted ? '#7ddb6a' : PALETTE.text;
      ctx.fillText(system.charted ? `✓ ${system.name}` : system.name, x, y - r - 15);
    }
  }

  function drawBeacon(state, cam, time, labels) {
    const x = BEACON.x - cam.x;
    const y = BEACON.y - cam.y;
    const lit = state.beaconLit || state.charted === state.systems.length;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = lit ? '#f2c14e' : '#9fb2d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, BEACON.radius + 12, 0, TAU);
    ctx.stroke();
    ctx.rotate(-time * 0.4);
    ctx.fillStyle = lit ? '#f2c14e' : '#c8d6f2';
    ctx.beginPath();
    ctx.moveTo(0, -BEACON.radius);
    ctx.lineTo(BEACON.radius * 0.7, 0);
    ctx.lineTo(0, BEACON.radius);
    ctx.lineTo(-BEACON.radius * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#070a18';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (lit) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 130);
      g.addColorStop(0, 'rgba(242,193,78,0.35)');
      g.addColorStop(1, 'rgba(242,193,78,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 130, y - 130, 260, 260);
    }
    // Beacon label below the diamond — hidden under title/win/lose
    // overlays, where it would ghost through the summary lines.
    if (labels) {
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = lit ? '#f2c14e' : PALETTE.muted;
      ctx.fillText(lit ? '◆ RELAY BEACON — LIT' : '◇ RELAY BEACON', x, y + BEACON.radius + 32);
    }
  }

  function drawNode(node, cam, time) {
    const x = node.x - cam.x;
    const y = node.y - cam.y + Math.sin(time * 1.5 + node.phase) * 3;
    if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) return;
    if (node.kind === 0) {
      const pulse = 1 + 0.15 * Math.sin(time * 2 + node.phase);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 18 * pulse);
      g.addColorStop(0, 'rgba(95,216,232,0.85)');
      g.addColorStop(1, 'rgba(95,216,232,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 18 * pulse, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#dffaff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('He-3', x, y + 4);
    } else if (node.kind === 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time + node.phase) * 0.25);
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a5a10';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = '#b78cf2';
      ctx.fillRect(x - 8, y - 8, 16, 16);
      ctx.fillStyle = '#efe6ff';
      ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.strokeStyle = 'rgba(183,140,242,0.6)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 12, y - 12, 24, 24);
    }
  }

  function drawAsteroid(a, cam) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -50 || x > VIEW.width + 50 || y < -50 || y > VIEW.height + 50) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.angle);
    ctx.fillStyle = '#6b7280';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * TAU;
      const rr = a.radius * (0.8 + 0.2 * Math.sin(i * 2.7 + a.radius));
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4b5563';
    ctx.beginPath();
    ctx.arc(-a.radius * 0.25, a.radius * 0.2, a.radius * 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(state, cam, time) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flick);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(11, 12);
    ctx.lineTo(4, 8);
    ctx.lineTo(-4, 8);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5fd8e8';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Scan range ring around the ship while scanning.
    if (state.scanTarget) {
      ctx.strokeStyle = 'rgba(95,216,232,0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(x, y, SCAN.range, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawParticles(state, cam) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x + 4, y + h - 4);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 4, y + h - 4);
  }

  function drawTopBar(state) {
    panel(0, 0, VIEW.width, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('VELA DRIFT', 14, 25);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('SSV Kestrel · the Kestrel Reach', 14, 44);
    // Objective banner, centre: the goal in one line, always visible.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    const goal = state.beaconLit
      ? '★ THE REACH IS CHARTED — RELAY LIT ★'
      : state.charted === state.systems.length
        ? 'ALL 7 CHARTED — FLY TO THE BEACON & PRESS E'
        : `CHART 7 SYSTEMS · ${state.charted}/7 DONE — THEN LIGHT THE BEACON`;
    ctx.fillText(goal, VIEW.width / 2, 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(state.won ? 'MISSION COMPLETE' : state.over ? 'MISSION LOST' : 'Fuel is a decision: every burn costs, every cloud pays.', VIEW.width / 2, 43);
    // Score and clock, right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`SCORE ${state.score}`, VIEW.width - 14, 25);
    ctx.fillStyle = state.timeLeft < 60 ? PALETTE.red : PALETTE.muted;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`⏱ ${formatTime(state.timeLeft)} LEFT`, VIEW.width - 14, 44);
  }

  function drawFuelHull(state) {
    bar(12, 64, 250, 18, state.fuel / 100, state.fuel < 25 ? PALETTE.red : PALETTE.cyan, 'FUEL', `${Math.round(state.fuel)}`);
    bar(272, 64, 250, 18, state.hull / 100, state.hull < 30 ? PALETTE.red : PALETTE.green, 'HULL', `${Math.round(state.hull)}`);
    const next = state.systems.find((s) => !s.charted);
    ctx.textAlign = 'left';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const nextText = state.beaconLit
      ? 'NEXT: — relay lit, mission complete'
      : next
        ? `NEXT: ${next.name} — ${Math.round(Math.hypot(state.ship.x - next.x, state.ship.y - next.y))} km`
        : 'NEXT: the Relay Beacon — press E beside it';
    ctx.fillText(nextText, 540, 78);
  }

  function drawSystemsPanel(state) {
    panel(12, 94, 216, 216);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`SYSTEMS  ${state.charted}/7`, 24, 114);
    ctx.font = `12px ${FONT}`;
    state.systems.forEach((s, i) => {
      const y = 134 + i * 24;
      const d = Math.round(Math.hypot(state.ship.x - s.x, state.ship.y - s.y));
      ctx.fillStyle = s.charted ? '#7ddb6a' : PALETTE.text;
      ctx.fillText(s.charted ? '✓' : '○', 24, y);
      ctx.fillStyle = s.charted ? '#7ddb6a' : PALETTE.text;
      ctx.fillText(s.name, 44, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(s.charted ? 'DONE' : `${d} km`, 216, y);
      ctx.textAlign = 'left';
    });
  }

  function drawLogPanel(state) {
    panel(1010, 94, 258, 330);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('CARGO', 1022, 114);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText(`He-3 ×${state.helium}`, 1022, 136);
    ctx.fillStyle = '#f2c14e';
    ctx.fillText(`Relics ×${state.relics}`, 1112, 136);
    ctx.fillStyle = '#b78cf2';
    ctx.fillText(`Data ×${state.data}`, 1198, 136);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('DISCOVERY LOG', 1022, 162);
    ctx.font = `12px ${FONT}`;
    let y = 182;
    const colors = { info: PALETTE.muted, find: '#cfe8ff', goal: '#f2c14e', fuel: '#5fd8e8', scan: '#5fd8e8', bad: '#ff8a7e', win: '#7ddb6a' };
    for (const entry of state.log) {
      ctx.fillStyle = colors[entry.kind] || PALETTE.muted;
      const lines = wrapText(ctx, entry.text, 234);
      for (const line of lines.slice(0, 2)) {
        ctx.fillText(line, 1022, y);
        y += 15;
      }
      y += 4;
      if (y > 410) break;
    }
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet — fly out', 1022, 182);
      ctx.fillText('and scan a system.', 1022, 197);
    }
  }

  function drawMinimap(state) {
    panel(12, 556, 216, 128);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('STAR MAP', 22, 572);
    const sx = 22;
    const sy = 578;
    const sw = 196;
    const sh = 96;
    ctx.fillStyle = 'rgba(7,10,24,0.9)';
    ctx.fillRect(sx, sy, sw, sh);
    const mx = (wx) => sx + (wx / WORLD.width) * sw;
    const my = (wy) => sy + (wy / WORLD.height) * sh;
    for (const s of state.systems) {
      ctx.fillStyle = s.charted ? '#7ddb6a' : s.color;
      ctx.beginPath();
      ctx.arc(mx(s.x), my(s.y), s.charted ? 4 : 3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(mx(BEACON.x), my(BEACON.y), 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx(state.ship.x), my(state.ship.y), 3.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(mx(state.ship.x), my(state.ship.y), 6, 0, TAU);
    ctx.stroke();
  }

  function drawOffscreenArrow(state, cam, screen) {
    if (screen !== SCREEN_PLAY) return;
    const next = state.systems.find((s) => !s.charted);
    if (!next || state.over) return;
    const sx = next.x - cam.x;
    const sy = next.y - cam.y;
    if (sx > 0 && sx < VIEW.width && sy > 90 && sy < VIEW.height - 40) return;
    const cx = clamp(sx, 250, 980);
    const cy = clamp(sy, 110, VIEW.height - 60);
    const ang = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(242,193,78,0.9)';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText(next.name, cx, cy + 26);
  }

  function drawBottomBar() {
    panel(0, VIEW.height - 30, VIEW.width, 30);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('WASD / ARROWS thrust  ·  CLICK a point to fly there  ·  E scan (near a planet) / light the beacon  ·  SPACE tractor pulse  ·  P pause  ·  M mute', VIEW.width / 2, VIEW.height - 11);
  }

  function drawBanner(state) {
    if (state.messageTimer <= 0 || !state.message) return;
    // The banner lives only in the open middle lane: it must never cover the
    // systems panel (left, ends x=228) or the log panel (right, starts
    // x=1010). Shrink the font until the text fits that lane.
    const laneX = 228;
    const laneW = 1010 - 228;
    let fontSize = 26;
    ctx.font = `bold ${fontSize}px ${FONT}`;
    let w = ctx.measureText(state.message).width + 48;
    while (w > laneW && fontSize > 16) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px ${FONT}`;
      w = ctx.measureText(state.message).width + 48;
    }
    const bx = laneX + (laneW - w) / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,30,0.85)';
    ctx.fillRect(bx, 96, w, 44);
    ctx.strokeStyle = PALETTE.gold;
    ctx.strokeRect(bx + 0.5, 96.5, w, 44);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(state.message, laneX + laneW / 2, 126);
  }

  function drawScanPrompt(state) {
    if (state.over || state.scanTarget) return;
    const near = state.systems.find((s) => !s.charted && Math.hypot(state.ship.x - s.x, state.ship.y - s.y) < SCAN.range + s.radius);
    if (!near) return;
    ctx.textAlign = 'center';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#5fd8e8';
    ctx.fillText(`HOLD E TO SCAN ${near.name}`, VIEW.width / 2, VIEW.height - 48);
  }

  function overlay(title, lines, accent, action) {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    let y = 268;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 30;
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(action, VIEW.width / 2, y + 26);
  }

  function drawTitle(state, best) {
    overlay('VELA DRIFT', [
      'Chart the Kestrel Reach: scan all 7 systems, then light the Relay Beacon.',
      'Fuel is a decision — every burn costs, every Helium-3 cloud pays it back.',
      'Asteroids hurt. The mission clock runs 10:00. Stranded or broken means lost.',
      best > 0 ? `Best score: ${best}` : 'Your first voyage, pilot — make it count.',
    ], PALETTE.gold, 'CLICK OR PRESS SPACE TO LAUNCH');
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD / ARROWS thrust · CLICK to fly there · E scan · SPACE tractor pulse', VIEW.width / 2, 470);
  }

  function drawEnd(state, best) {
    if (state.won) {
      overlay('★ THE REACH IS CHARTED ★', [
        `All 7 systems charted. Relay lit. Score ${state.score}.`,
        `Cargo: Helium-3 ×${state.helium} · Relics ×${state.relics} · Data ×${state.data}`,
        `Fuel left ${Math.round(state.fuel)} · Clock left ${formatTime(state.timeLeft)}${best > 0 ? ` · Best ${best}` : ''}`,
      ], '#7ddb6a', 'CLICK OR PRESS SPACE TO PLAY AGAIN');
    } else {
      overlay('MISSION LOST', [
        state.loseReason,
        `Score ${state.score} · Systems charted ${state.charted}/7 · Relics ×${state.relics} · Data ×${state.data}`,
        best > 0 ? `Best score: ${best}` : 'The Reach keeps its secrets — for now.',
      ], PALETTE.red, 'CLICK OR PRESS SPACE TO PLAY AGAIN');
    }
  }

  /** Paint one frame. `time` is seconds since boot, for twinkle and flicker. */
  function draw(state, screen, best, time) {
    const cam = cameraFor(state.ship);
    // World labels (planet names, beacon label) only while actually flying:
    // under the title / win / lose overlays they ghost through the overlay
    // and collide with its text.
    const showLabels = screen === SCREEN_PLAY || screen === SCREEN_PAUSED;
    drawBackground(cam, time);
    drawStars(state, cam, time);
    for (const system of state.systems) drawPlanet(system, cam, time, showLabels);
    drawBeacon(state, cam, time, showLabels);
    for (const node of state.nodes) if (node.active) drawNode(node, cam, time);
    for (const a of state.asteroids) drawAsteroid(a, cam);
    drawParticles(state, cam);
    drawShip(state, cam, time);
    drawTopBar(state);
    drawFuelHull(state);
    drawSystemsPanel(state);
    drawLogPanel(state);
    drawMinimap(state);
    drawOffscreenArrow(state, cam, screen);
    drawBanner(state);
    drawScanPrompt(state);
    drawBottomBar();
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4,6,16,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 40px ${FONT}`;
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
      ctx.font = `17px ${FONT}`;
      ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 36);
    } else if (screen === SCREEN_WIN || screen === SCREEN_LOSE) drawEnd(state, best);
  }

  return { draw, fitCanvas, cameraFor };
}
