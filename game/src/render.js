// Everything the eye sees: the Reach, the Kestrel, and the survey HUD — all
// drawn on one canvas, so the screenshots show exactly what a player sees.
// The logical viewport is 1280x720; the renderer scales it to the window.
import { FONT, PALETTE, SHIP, VIEW, WIN, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const NODE_COLOR = { ore: '#e0a458', ice: '#7fd4ff', helium: '#c9a7ff', crystal: '#9ff5d2', cometIce: '#bfe9ff' };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cam = { x: WORLD.cx, y: WORLD.cy };
  let snap = false;
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ox = (canvas.width - VIEW.width * scale) / 2;
    oy = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = frac < 0.25 ? PALETTE.warn : color;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawBackground(now) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.spaceA);
    g.addColorStop(1, PALETTE.spaceB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  /** Parallax starfield: each layer slides slower than the camera and wraps, so the sky never runs out. */
  function drawStarfield(state, now) {
    for (const layer of state.starfield) {
      for (const s of layer.stars) {
        const sx = (((s.x - cam.x * layer.depth) % VIEW.width) + VIEW.width) % VIEW.width;
        const sy = (((s.y - cam.y * layer.depth) % VIEW.height) + VIEW.height) % VIEW.height;
        const tw = 0.55 + 0.45 * Math.sin(now * 1.7 + s.tw);
        ctx.globalAlpha = tw;
        ctx.fillStyle = '#dfe8ff';
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(now) {
    const x = WORLD.cx - cam.x;
    const y = WORLD.cy - cam.y;
    const pulse = 1 + 0.02 * Math.sin(now * 0.8);
    const r = 150 * pulse;
    const g = ctx.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    g.addColorStop(0.25, 'rgba(255, 179, 71, 0.55)');
    g.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.starCore;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN PRIME', x, y + 62);
  }

  function drawPlanet(planet, now) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    // Light falls from the star: the highlight sits on the star side.
    const lx = (WORLD.cx - planet.x) / (Math.hypot(WORLD.cx - planet.x, WORLD.cy - planet.y) || 1);
    const ly = (WORLD.cy - planet.y) / (Math.hypot(WORLD.cx - planet.x, WORLD.cy - planet.y) || 1);
    const g = ctx.createRadialGradient(x + lx * planet.radius * 0.4, y + ly * planet.radius * 0.4, planet.radius * 0.1, x, y, planet.radius);
    g.addColorStop(0, planet.color);
    g.addColorStop(1, planet.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    if (planet.ring) {
      ctx.strokeStyle = 'rgba(224, 178, 95, 0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, planet.radius * 1.7, planet.radius * 0.45, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = planet.surveyed ? 'rgba(126, 224, 129, 0.7)' : 'rgba(147, 160, 189, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(planet.name.toUpperCase(), x, y - planet.radius - 18);
    ctx.fillStyle = planet.surveyed ? '#7ee081' : PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(planet.surveyed ? `✓ charted · ${planet.resource} ${planet.yield}t` : `${planet.kind} · uncharted`, x, y - planet.radius - 4);
  }

  function drawDepot(depot, now) {
    const x = depot.x - cam.x;
    const y = depot.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(now * 0.25);
    ctx.strokeStyle = '#8fb8e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, depot.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * depot.radius, Math.sin(a) * depot.radius);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DEPOT MERIDIAN', x, y - depot.radius - 16);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('dock to refuel + sell', x, y - depot.radius - 2);
  }

  function drawRocks(state) {
    ctx.fillStyle = '#5a6274';
    for (const rock of state.rocks) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      ctx.beginPath();
      rock.verts.forEach((v, i) => {
        const px = Math.cos(v.a) * rock.radius * v.d;
        const py = Math.sin(v.a) * rock.radius * v.d;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawNodes(state, now) {
    for (const node of state.nodes) {
      if (node.respawn > 0) continue;
      const x = node.x - cam.x;
      const y = node.y - cam.y;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      const pulse = 1 + 0.25 * Math.sin(now * 3 + node.phase);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = NODE_COLOR[node.kind];
      ctx.globalAlpha = 0.9;
      const s = node.r * pulse;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.fillStyle = NODE_COLOR[node.kind];
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(node.kind, x, y + 22);
    }
  }

  function drawAnomalies(state, now) {
    for (const a of state.anomalies) {
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      if (a.kind === 'derelict freighter') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.5);
        ctx.fillStyle = '#8a8f9e';
        ctx.fillRect(-22, -7, 44, 14);
        ctx.fillStyle = '#5a6274';
        ctx.fillRect(8, -14, 14, 10);
        ctx.fillStyle = '#3a3f4d';
        ctx.fillRect(-30, -3, 10, 6);
        ctx.restore();
      } else if (a.kind === 'signal beacon') {
        const p = 1 + 0.3 * Math.sin(now * 2.5);
        ctx.strokeStyle = 'rgba(95, 212, 255, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 14 * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#5fd4ff';
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-6, -6, 12, 12);
        ctx.restore();
      } else {
        // Comet Ilya: bright head, long tail.
        ctx.strokeStyle = 'rgba(191, 233, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 70, y - 24);
        ctx.stroke();
        ctx.fillStyle = '#eaf7ff';
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = a.found ? '#7ee081' : PALETTE.muted;
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(a.found ? `✓ ${a.name}` : `${a.name} · ?`, x, y + 34);
    }
  }

  function drawShip(state, now) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (state.scanRing) {
      const age = state.scanRing.t;
      const rx = state.scanRing.x - cam.x;
      const ry = state.scanRing.y - cam.y;
      ctx.strokeStyle = `rgba(95, 212, 255, ${Math.max(0, 0.9 - age)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 20 + age * 260, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const g = ctx.createLinearGradient(-10, 0, -10 - flick - 12, 0);
      g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flick - 12, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Solar wings, then the dart hull: a silhouette you can pick out at a glance.
    ctx.fillStyle = '#2c4a7a';
    ctx.fillRect(-8, -16, 16, 5);
    ctx.fillRect(-8, 11, 16, 5);
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5fd4ff';
    ctx.beginPath();
    ctx.arc(4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.scooping) {
      ctx.fillStyle = '#c9a7ff';
      ctx.font = `600 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('scooping helium…', x, y + 30);
    }
  }

  function drawWaypoint(waypoint) {
    if (!waypoint) return;
    const x = waypoint.x - cam.x;
    const y = waypoint.y - cam.y;
    ctx.strokeStyle = 'rgba(95, 212, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x + 14, y);
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x, y + 14);
    ctx.stroke();
  }

  function drawHud(state, screen, ui) {
    const ship = state.ship;
    panel(10, 10, 1260, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MERIDIAN DRIFT', 22, 33);
    const mm = String(Math.floor(Math.max(0, state.timeLeft) / 60)).padStart(2, '0');
    const ss = String(Math.floor(Math.max(0, state.timeLeft) % 60)).padStart(2, '0');
    ctx.fillStyle = state.timeLeft < 60 ? PALETTE.warn : PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`T-${mm}:${ss}`, 190, 33);
    bar(300, 22, 190, 22, ship.fuel / SHIP.fuel, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}`);
    bar(500, 22, 150, 22, ship.hull / SHIP.hull, PALETTE.hull, `HULL ${Math.round(ship.hull)}%`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(`CARGO ${ship.cargoTotal}/${SHIP.cargoCap}t`, 680, 33);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${ship.credits} cr`, 810, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`score ${Math.round(ui.score)}`, 900, 33);
    ctx.fillStyle = ship.scanCooldown > 0 ? PALETTE.muted : PALETTE.accent;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(ship.scanCooldown > 0 ? `SCAN …${Math.ceil(ship.scanCooldown)}s` : 'E — SCAN READY', 1258, 33);
    ctx.textAlign = 'left';

    // Objectives, left.
    panel(10, 64, 236, 108);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText('MISSION', 22, 82);
    ctx.font = `12px ${FONT}`;
    const objectives = [
      [`Chart planets`, `${state.surveyed}/${WIN.planets}`, state.surveyed >= WIN.planets],
      [`Catalogue anomalies`, `${state.found}/${WIN.anomalies}`, state.found >= WIN.anomalies],
      [`Earn credits`, `${ship.credits}/${WIN.credits} cr`, ship.credits >= WIN.credits],
    ];
    objectives.forEach(([label, value, done], i) => {
      const y = 102 + i * 20;
      ctx.fillStyle = done ? '#7ee081' : PALETTE.text;
      ctx.fillText(done ? '✓' : '○', 22, y);
      ctx.fillStyle = done ? '#7ee081' : PALETTE.text;
      ctx.fillText(label, 40, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText(value, 234, y);
      ctx.textAlign = 'left';
    });

    // Ship log, right: what was found, newest last, one line each so the
    // latest discovery is always visible.
    panel(1012, 64, 258, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText('SHIP LOG', 1024, 82);
    ctx.font = `11px ${FONT}`;
    const recent = state.log.slice(-6);
    let ly = 100;
    for (const entry of recent) {
      const text = `${entry.at} ${entry.text}`;
      let shown = text;
      while (shown.length > 1 && ctx.measureText(shown).width > 234) shown = shown.slice(0, -2);
      if (shown.length < text.length) shown = `${shown.slice(0, -1)}…`;
      ctx.fillStyle = PALETTE.log;
      ctx.fillText(shown, 1024, ly);
      ly += 15;
    }

    // Minimap, bottom right.
    const mw = 170;
    const mh = 122;
    const mx = VIEW.width - mw - 10;
    const my = VIEW.height - mh - 34;
    panel(mx, my, mw, mh);
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(mx + WORLD.cx * sx, my + WORLD.cy * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const p of state.planets) {
      ctx.fillStyle = p.surveyed ? '#7ee081' : p.color;
      ctx.beginPath();
      ctx.arc(mx + p.x * sx, my + p.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fb8e8';
    ctx.fillRect(mx + state.depot.x * sx - 2, my + state.depot.y * sy - 2, 4, 4);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(mx + ship.x * sx, my + ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 238, 252, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('CHART', mx + 4, my + mh - 6);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD / arrows thrust · Space brake · E scan · Click: autopilot · P pause · M mute', VIEW.width / 2, VIEW.height - 12);
    if (ui.muted) {
      ctx.fillStyle = PALETTE.warn;
      ctx.textAlign = 'right';
      ctx.fillText('MUTED', VIEW.width - 12, 76);
      ctx.textAlign = 'left';
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent;
    ctx.font = `800 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, VIEW.width / 2, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 282 + i * 28));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function draw(state, screen, best, ui) {
    const now = performance.now() / 1000;
    const ship = state.ship;
    // cam is the top-left of the viewport. On the title screen the ship sits
    // below the text, so the cover shows it.
    const lift = screen === SCREEN_TITLE ? 150 : 0;
    const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2 - lift));
    if (snap) {
      cam.x = tx;
      cam.y = ty;
      snap = false;
    } else {
      cam.x += (tx - cam.x) * 0.12;
      cam.y += (ty - cam.y) * 0.12;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();

    drawBackground(now);
    drawStarfield(state, now);
    // World-space drawing uses coordinates relative to the camera.
    drawStar(now);
    for (const planet of state.planets) drawPlanet(planet, now);
    drawDepot(state.depot, now);
    drawRocks(state);
    drawNodes(state, now);
    drawAnomalies(state, now);
    drawWaypoint(ui.waypoint);
    drawShip(state, now);

    ctx.restore();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) drawHud(state, screen, ui);

    if (screen === SCREEN_TITLE) {
      overlay('MERIDIAN DRIFT', [
        'Survey skiff Kestrel has entered the Meridian Reach.',
        'Chart 5 planets · catalogue 3 anomalies · earn 600 credits before the window closes.',
        'WASD thrust — the ship drifts, so burn in bursts. Space brakes. E scans. Click to autopilot.',
        'Dock at Depot Meridian to refuel and sell. Scoop helium in the clouds of Zephyrus.',
        '',
        'Press Space or click to launch.',
        best > 0 ? `Best score: ${best}` : 'No survey flown yet — the Reach is waiting.',
      ], PALETTE.accent);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The Kestrel holds position.', 'Press P or Space to resume.'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      overlay(won ? 'SURVEY COMPLETE' : 'MISSION OVER', [
        state.overReason,
        `Credits ${state.ship.credits} · Planets charted ${state.surveyed}/5 · Anomalies ${state.found}/3 · Discoveries ${state.discoveries}`,
        `Score ${Math.round(ui.score)}${best > 0 ? ` · Best ${best}` : ''}`,
        '',
        'Press Space or click to fly again.',
      ], won ? '#7ee081' : PALETTE.warn);
    }
  }

  return { draw, snapCamera() { snap = true; }, screenToWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const lx = ((sx - rect.left) / rect.width) * VIEW.width;
    const ly = ((sy - rect.top) / rect.height) * VIEW.height;
    return { x: lx + cam.x, y: ly + cam.y };
  } };
}
