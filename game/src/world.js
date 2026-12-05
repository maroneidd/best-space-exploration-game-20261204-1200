// The Meridian Reach: the star system, its bodies, and the rules that move the
// survey forward. The ship flies by Newton's rules; the world answers with
// scans, cargo, sales, refuelling and the mission clock.
import {
  ANOMALIES, BELT, CARGO_PRICE, DEPOT, GRAVITY, MISSION_TIME,
  OPENING_LOG, PLANETS, SHIP, WIN, WORLD,
} from './config.js';
import { applyBrake, applyThrust, createShip, integrateShip, sellCargo, stowCargo } from './ship.js';

export const EVENT_NONE = 0;
export const EVENT_COLLECT = 1;
export const EVENT_SCAN = 2;
export const EVENT_SELL = 4;
export const EVENT_HIT = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_DISCOVER = 64;

const NODE_KINDS = ['ore', 'ore', 'ice', 'ice', 'helium', 'crystal'];

function planetPosition(planet) {
  return {
    x: WORLD.cx + Math.cos(planet.angle) * planet.orbit,
    y: WORLD.cy + Math.sin(planet.angle) * planet.orbit,
  };
}

export function createWorld(random) {
  const starfield = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    for (let i = 0; i < 90 - layer * 20; i += 1) {
      stars.push({ x: random.range(0, WORLD.width), y: random.range(0, WORLD.height), r: random.range(0.6, 1.6 + layer * 0.5), tw: random.range(0, Math.PI * 2) });
    }
    starfield.push({ depth: 0.25 + layer * 0.25, stars });
  }

  const rocks = [];
  for (let i = 0; i < BELT.rocks; i += 1) {
    const a = random.angle();
    const r = random.range(BELT.inner, BELT.outer);
    const verts = [];
    const n = random.int(6, 9);
    for (let v = 0; v < n; v += 1) verts.push({ a: (v / n) * Math.PI * 2, d: random.range(0.7, 1.15) });
    rocks.push({
      x: WORLD.cx + Math.cos(a) * r, y: WORLD.cy + Math.sin(a) * r,
      radius: random.range(9, 20), spin: random.range(-0.4, 0.4), rot: random.angle(),
      vx: random.range(-4, 4), vy: random.range(-4, 4), verts, hitCooldown: 0,
    });
  }

  const nodes = [];
  for (let i = 0; i < BELT.nodes; i += 1) {
    const a = random.angle();
    const r = random.range(BELT.inner - 60, BELT.outer + 60);
    nodes.push({
      x: WORLD.cx + Math.cos(a) * r, y: WORLD.cy + Math.sin(a) * r,
      kind: NODE_KINDS[i % NODE_KINDS.length], amount: random.int(6, 12),
      r: 10, phase: random.range(0, Math.PI * 2), respawn: 0,
    });
  }

  const state = {
    ship: createShip(),
    planets: PLANETS.map((p) => ({ ...p, angle: p.angle, speed: 0.0045 * (520 / p.orbit), surveyed: false, x: 0, y: 0 })),
    depot: { ...DEPOT, speed: 0.0045 * (520 / DEPOT.orbit), x: 0, y: 0 },
    anomalies: ANOMALIES.map((a) => ({ ...a, found: false })),
    rocks,
    nodes,
    starfield,
    log: [],
    timeLeft: MISSION_TIME,
    elapsed: 0,
    surveyed: 0,
    found: 0,
    collected: 0,
    discoveries: 0,
    won: false,
    over: false,
    overReason: '',
    scanRing: null,
    docked: false,
    scooping: false,
    depotSold: false,
  };

  function placeBodies() {
    for (const planet of state.planets) {
      const pos = planetPosition(planet);
      planet.x = pos.x;
      planet.y = pos.y;
    }
    const d = planetPosition(state.depot);
    state.depot.x = d.x;
    state.depot.y = d.y;
  }

  function addLog(text) {
    const clock = Math.max(0, state.timeLeft);
    const mm = String(Math.floor(clock / 60)).padStart(2, '0');
    const ss = String(Math.floor(clock % 60)).padStart(2, '0');
    state.log.push({ at: `T-${mm}:${ss}`, text });
    if (state.log.length > 40) state.log.shift();
  }

  function score() {
    return state.ship.credits + 50 * state.surveyed + 40 * state.found;
  }

  function checkWin() {
    if (!state.won && state.surveyed >= WIN.planets && state.found >= WIN.anomalies && state.ship.credits >= WIN.credits) {
      state.won = true;
      state.over = true;
      state.overReason = 'Survey complete — the Reach is charted.';
      addLog('MISSION COMPLETE: all planets charted, all anomalies catalogued.');
      return EVENT_WIN | EVENT_OVER;
    }
    return EVENT_NONE;
  }

  /** Fire the scanner: the nearest uncharted planet or anomaly in range is catalogued. */
  function scan() {
    const ship = state.ship;
    if (ship.scanCooldown > 0) return EVENT_NONE;
    ship.scanCooldown = SHIP.scanCooldown;
    ship.scanTimer = 0.9;
    state.scanRing = { x: ship.x, y: ship.y, t: 0 };
    let best = null;
    let bestDist = SHIP.scanRange;
    for (const planet of state.planets) {
      if (planet.surveyed) continue;
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
      if (d < bestDist) { bestDist = d; best = { type: 'planet', body: planet }; }
    }
    for (const anomaly of state.anomalies) {
      if (anomaly.found) continue;
      const d = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
      if (d < bestDist) { bestDist = d; best = { type: 'anomaly', body: anomaly }; }
    }
    if (!best) return EVENT_SCAN;
    if (best.type === 'planet') {
      const p = best.body;
      p.surveyed = true;
      state.surveyed += 1;
      state.discoveries += 1;
      addLog(`Scanned ${p.name} (${p.kind}) — ${p.resource} reserves ~${p.yield}t. (${state.surveyed}/5 charted)`);
      if (p.resource === 'helium') addLog('Zephyrus venting helium — scoop fuel in its upper clouds.');
      return EVENT_SCAN | EVENT_DISCOVER | checkWin();
    }
    const a = best.body;
    a.found = true;
    state.found += 1;
    state.discoveries += 1;
    if (a.kind === 'derelict freighter') {
      state.ship.credits += a.salvage;
      addLog(`Catalogued ${a.name} — derelict freighter. Salvaged ${a.salvage} cr of parts. (${state.found}/3)`);
    } else if (a.kind === 'signal beacon') {
      addLog(`Catalogued ${a.name} — old survey beacon. Its archive marks every planet's reserves. (${state.found}/3)`);
      for (const p of state.planets) if (!p.surveyed) addLog(`  Archive: ${p.name} holds ${p.resource}.`);
    } else {
      state.ship.credits += a.salvage;
      addLog(`Catalogued ${a.name} — comet nucleus rich in volatiles. Sampled ${a.salvage} cr. (${state.found}/3)`);
    }
    return EVENT_SCAN | EVENT_DISCOVER | checkWin();
  }

  function gravity(x, y, cx, cy, strength) {
    const dx = cx - x;
    const dy = cy - y;
    const d2 = dx * dx + dy * dy;
    const d = Math.max(Math.sqrt(d2), GRAVITY.minDist);
    const pull = strength / (d * d);
    return { ax: (dx / d) * pull, ay: (dy / d) * pull };
  }

  function step(dt, input) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    const ship = state.ship;
    ship.thrusting = false;
    ship.braking = false;
    state.docked = false;
    state.scooping = false;

    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'Mission window closed.';
      addLog('Mission window closed. The Kestrel turns for home.');
      return EVENT_OVER;
    }

    for (const planet of state.planets) planet.angle += planet.speed * dt;
    state.depot.angle += state.depot.speed * dt;
    placeBodies();

    // Drift of the comet, slow and steady across the outer Reach.
    const comet = state.anomalies[2];
    comet.x += 6 * dt;
    comet.y += 2 * dt;
    if (comet.x > WORLD.width - 100) { comet.x = 200; comet.y = 2200; }

    if (input.brake) applyBrake(ship, dt);
    else if (input.ux !== 0 || input.uy !== 0) applyThrust(ship, dt, input.ux, input.uy);

    const gStar = gravity(ship.x, ship.y, WORLD.cx, WORLD.cy, GRAVITY.star);
    ship.vx += gStar.ax * dt;
    ship.vy += gStar.ay * dt;
    const zeph = state.planets[3];
    const gZep = gravity(ship.x, ship.y, zeph.x, zeph.y, GRAVITY.zephyrus);
    ship.vx += gZep.ax * dt;
    ship.vy += gZep.ay * dt;

    integrateShip(ship, dt);

    // Planet contact: a soft bounce, hard enough to sting the hull at speed.
    for (const planet of state.planets) {
      const dx = ship.x - planet.x;
      const dy = ship.y - planet.y;
      const d = Math.hypot(dx, dy);
      const min = planet.radius + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = planet.x + nx * min;
        ship.y = planet.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.7 * into * nx;
          ship.vy -= 1.7 * into * ny;
          const speed = Math.abs(into);
          if (speed > 240) {
            ship.hull = Math.max(0, ship.hull - 8);
            addLog(`Hull scrape on ${planet.name} — integrity ${Math.round(ship.hull)}%.`);
            events |= EVENT_HIT;
          }
        }
      }
    }

    // The depot: dock to refuel and sell the hold.
    const depot = state.depot;
    if (Math.hypot(ship.x - depot.x, ship.y - depot.y) < 110) {
      state.docked = true;
      if (ship.fuel < SHIP.fuel) ship.fuel = Math.min(SHIP.fuel, ship.fuel + 40 * dt);
      if (ship.cargoTotal > 0 && !state.depotSold) {
        const earned = sellCargo(ship, CARGO_PRICE);
        addLog(`Sold hold at Depot Meridian — +${earned} cr. (total ${ship.credits} cr)`);
        events |= EVENT_SELL | checkWin();
        state.depotSold = true;
      }
    } else {
      state.depotSold = false;
    }

    // Scooping helium in Zephyrus' upper clouds refuels for free, slowly.
    const scoopD = Math.hypot(ship.x - zeph.x, ship.y - zeph.y);
    if (scoopD < zeph.radius + 130 && scoopD > zeph.radius + 10) {
      state.scooping = true;
      if (ship.fuel < SHIP.fuel) ship.fuel = Math.min(SHIP.fuel, ship.fuel + 5 * dt);
    }

    // Rocks: a knock and a spin; nodes: cargo, if the hold has room.
    for (const rock of state.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.hitCooldown > 0) rock.hitCooldown -= dt;
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < rock.radius + SHIP.radius && rock.hitCooldown <= 0) {
        rock.hitCooldown = 1;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 160;
        ship.vy = ny * 160;
        ship.hull = Math.max(0, ship.hull - 10);
        addLog(`Struck a rock in the belt — hull ${Math.round(ship.hull)}%.`);
        events |= EVENT_HIT;
      }
    }
    for (const node of state.nodes) {
      if (node.respawn > 0) {
        node.respawn -= dt;
        if (node.respawn <= 0) {
          const a = random.angle();
          const r = random.range(BELT.inner, BELT.outer);
          node.x = WORLD.cx + Math.cos(a) * r;
          node.y = WORLD.cy + Math.sin(a) * r;
          node.amount = random.int(6, 12);
        }
        continue;
      }
      const d = Math.hypot(ship.x - node.x, ship.y - node.y);
      if (d < node.r + SHIP.radius + 6) {
        const took = stowCargo(ship, node.kind, node.amount);
        if (took > 0) {
          state.collected += 1;
          addLog(`Collected ${took}t ${node.kind} from the belt. Hold ${ship.cargoTotal}/${SHIP.cargoCap}t.`);
          events |= EVENT_COLLECT;
          node.respawn = 15;
        }
      }
    }

    if (input.scan) events |= scan();
    if (state.over) return events;

    if (state.scanRing) {
      state.scanRing.t += dt;
      if (state.scanRing.t > 1.1) state.scanRing = null;
    }

    if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'Hull breached — the Kestrel is adrift.';
      addLog('Hull breached. Emergency beacon on. The survey ends here.');
      return events | EVENT_OVER;
    }
    if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12 && !state.docked && !state.scooping) {
      state.over = true;
      state.overReason = 'Out of fuel, adrift in the dark.';
      addLog('Tanks dry. The Kestrel drifts, waiting for a tug that will not come in time.');
      return events | EVENT_OVER;
    }
    return events;
  }

  /** Ambient motion only: planets orbit and the comet drifts, used behind the
   * title screen, where the mission clock must not run. */
  function drift(dt) {
    for (const planet of state.planets) planet.angle += planet.speed * dt;
    state.depot.angle += state.depot.speed * dt;
    placeBodies();
    const comet = state.anomalies[2];
    comet.x += 6 * dt;
    comet.y += 2 * dt;
    if (comet.x > WORLD.width - 100) { comet.x = 200; comet.y = 2200; }
  }

  function reset() {
    const fresh = createWorld(random);
    // Keep the same object identity the renderer and loop already hold.
    // The fresh state already carries the opening log lines.
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh.state);
  }

  placeBodies();
  for (const line of OPENING_LOG) addLog(line);

  return { state, step, scan, drift, reset, score, addLog };
}
