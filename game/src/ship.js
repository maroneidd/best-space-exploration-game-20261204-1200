// The survey skiff Kestrel: Newtonian thrust and drift, fuel, hull and cargo.
// Nothing here knows about planets or the map; world.js moves the ship through
// the Reach and asks these helpers to change its velocity and tanks.
import { SHIP, WORLD } from './config.js';

export function createShip() {
  return {
    x: WORLD.cx + 380,
    y: WORLD.cy,
    vx: 0,
    vy: 0,
    /** Facing, in radians: the direction the nose points. */
    angle: -Math.PI / 2,
    fuel: SHIP.fuel,
    hull: SHIP.hull,
    cargo: { ore: 0, ice: 0, helium: 0, crystal: 0, cometIce: 0 },
    cargoTotal: 0,
    credits: 0,
    thrusting: false,
    braking: false,
    scanTimer: 0,
    scanCooldown: 0,
  };
}

/** Apply one fixed step of thrust in direction (ux, uy); burns fuel, returns true while burning. */
export function applyThrust(ship, dt, ux, uy) {
  if (ship.fuel <= 0) return false;
  const len = Math.hypot(ux, uy);
  if (len < 0.01) return false;
  ship.vx += (ux / len) * SHIP.accel * dt;
  ship.vy += (uy / len) * SHIP.accel * dt;
  ship.fuel = Math.max(0, ship.fuel - SHIP.burn * dt);
  ship.angle = Math.atan2(uy, ux);
  ship.thrusting = true;
  return true;
}

/** Retro burn: kill velocity without turning, at the same fuel price as thrust. */
export function applyBrake(ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5 || ship.fuel <= 0) return false;
  const cut = Math.min(speed, SHIP.brake * dt);
  ship.vx -= (ship.vx / speed) * cut;
  ship.vy -= (ship.vy / speed) * cut;
  ship.fuel = Math.max(0, ship.fuel - SHIP.burn * 0.6 * dt);
  ship.braking = true;
  return true;
}

/** Drift the ship one step: drag, speed cap, and keep it inside the Reach. */
export function integrateShip(ship, dt) {
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const m = SHIP.radius + 8;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
  if (ship.scanTimer > 0) ship.scanTimer -= dt;
}

/** Stow `amount` tonnes of `kind` if the hold has room; returns what actually fit. */
export function stowCargo(ship, kind, amount) {
  const room = SHIP.cargoCap - ship.cargoTotal;
  const take = Math.max(0, Math.min(room, amount));
  if (take > 0) {
    ship.cargo[kind] += take;
    ship.cargoTotal += take;
  }
  return take;
}

/** Sell everything in the hold at depot prices; returns the credits earned. */
export function sellCargo(ship, prices) {
  let earned = 0;
  for (const kind of Object.keys(ship.cargo)) {
    earned += ship.cargo[kind] * (prices[kind] ?? 0);
    ship.cargo[kind] = 0;
  }
  ship.cargoTotal = 0;
  ship.credits += earned;
  return earned;
}
