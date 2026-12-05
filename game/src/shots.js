// The screenshot scenes behind ?shot=start|play|survey|complete. Each one plays
// the real rules forward from a fresh Reach for a fixed number of steps,
// steered by a simple autopilot (burn toward the nearest uncharted planet or
// resource node, scan when in range, dock when the hold is full), so the frame
// is what a real survey looks like and the same seed always gives the same frame.
import { SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const SAMPLE = 1 / 30;

/** Steer toward the nearest thing worth reaching, and scan when close enough. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  let wantScan = false;
  if (ship.fuel < 25 || ship.cargoTotal >= SHIP.cargoCap) {
    target = state.depot;
  } else {
    let bestDist = Infinity;
    for (const planet of state.planets) {
      if (planet.surveyed) continue;
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < bestDist) { bestDist = d; target = planet; }
    }
    for (const node of state.nodes) {
      if (node.respawn > 0) continue;
      const d = Math.hypot(node.x - ship.x, node.y - ship.y);
      if (d < bestDist * 0.9) { bestDist = d; target = node; }
    }
    if (!target) target = state.depot;
  }
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const toward = speed > 1 ? (ship.vx * dx + ship.vy * dy) / (speed * d) : 0;
  // Close and fast toward the target: brake instead of burning past it.
  if (d < 200 && speed > 180 && toward > 0.5) return { ux: 0, uy: 0, brake: true, scan: false };
  // In scan range of an uncharted planet: stop and scan.
  for (const planet of state.planets) {
    if (planet.surveyed) continue;
    const pd = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
    if (pd < SHIP.scanRange && ship.scanCooldown <= 0) {
      wantScan = true;
      break;
    }
  }
  if (wantScan) return { ux: 0, uy: 0, brake: speed > 60, scan: true };
  if (d < 30) return { ux: 0, uy: 0, brake: speed > 40, scan: false };
  return { ux: dx / d, uy: dy / d, brake: false, scan: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'survey' && name !== 'complete') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.drift(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'survey') {
    // Mid-survey: two planets charted, a hold half full, the Kestrel closing
    // on Pelagia — then the scan itself, ring and log entry included.
    state.planets[0].surveyed = true;
    state.planets[1].surveyed = true;
    state.surveyed = 2;
    state.ship.cargo.ore = 18;
    state.ship.cargo.ice = 12;
    state.ship.cargoTotal = 30;
    state.ship.credits = 240;
    state.ship.fuel = 62;
    world.addLog('Scanned Theros (rocky world) — ore reserves ~42t. (1/5 charted)');
    world.addLog('Scanned Caldera (volcanic world) — ore reserves ~36t. (2/5 charted)');
    world.addLog('Collected 12t ice from the belt. Hold 30/60t.');
    const pelagia = state.planets[2];
    state.ship.x = pelagia.x - 190;
    state.ship.y = pelagia.y + 60;
    state.ship.vx = 20;
    state.ship.vy = -8;
    world.scan();
    for (let i = 0; i < 0.45 / STEP; i += 1) world.step(STEP, { ux: 0, uy: 0, brake: false, scan: false });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'complete') {
    // The final sale: every planet charted, every anomaly catalogued, a full
    // hold to sell at the depot — the win lands on camera.
    for (const planet of state.planets) planet.surveyed = true;
    state.surveyed = 5;
    for (const anomaly of state.anomalies) anomaly.found = true;
    state.found = 3;
    state.discoveries = 8;
    state.ship.cargo.ore = 24;
    state.ship.cargo.ice = 16;
    state.ship.cargoTotal = 40;
    state.ship.credits = 420;
    state.ship.fuel = 44;
    state.ship.x = state.depot.x - 40;
    state.ship.y = state.depot.y + 20;
    state.ship.vx = 0;
    state.ship.vy = 0;
    world.addLog('Scanned Nyx (ice dwarf) — crystal reserves ~30t. (5/5 charted)');
    world.addLog('Catalogued Comet Ilya — sampled 60 cr. (3/3)');
    for (let i = 0; i < 4; i += 1) {
      if (world.step(STEP, { ux: 0, uy: 0, brake: false, scan: false }) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.score() };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    if (world.step(STEP, autopilot(world)) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.score() };
}
