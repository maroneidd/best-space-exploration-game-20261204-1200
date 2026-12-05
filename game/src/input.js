// Keyboard and mouse: thrust on WASD or arrows, brake on Space, scan on E,
// pause on P, mute on M. A mouse click sets an autopilot waypoint the ship
// burns toward; clicking a body in scan range scans it instead.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  /** Waypoint in world coordinates, or null. Set by click, cleared on arrival or on manual thrust. */
  let waypoint = null;
  let mouse = { x: 0, y: 0, down: false };

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'e') actions |= ACTION_SCAN;
    if (key === 'm') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    mouse = { x: event.clientX, y: event.clientY, down: true };
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointermove', (event) => { mouse.x = event.clientX; mouse.y = event.clientY; });

  /** Thrust direction this frame: keys first, then the waypoint autopilot. */
  function direction(ship) {
    let ux = 0;
    let uy = 0;
    if (keys.has('a') || keys.has('arrowleft')) ux -= 1;
    if (keys.has('d') || keys.has('arrowright')) ux += 1;
    if (keys.has('w') || keys.has('arrowup')) uy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) uy += 1;
    if (ux !== 0 || uy !== 0) {
      waypoint = null;
      return { ux, uy };
    }
    if (waypoint) {
      const dx = waypoint.x - ship.x;
      const dy = waypoint.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) {
        waypoint = null;
        return { ux: 0, uy: 0 };
      }
      // Ease off as the ship closes in, so it settles instead of orbiting the point.
      const speed = Math.hypot(ship.vx, ship.vy);
      const toward = speed > 1 ? (ship.vx * dx + ship.vy * dy) / (speed * d) : 0;
      if (speed > 200 && toward > 0.6 && d < 220) return { ux: 0, uy: 0 };
      return { ux: dx / d, uy: dy / d };
    }
    return { ux: 0, uy: 0 };
  }

  return {
    direction,
    brake() { return keys.has(' '); },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    setWaypoint(point) { waypoint = point; },
    waypoint() { return waypoint; },
    hasWaypoint() { return waypoint !== null; },
    mouse() { return mouse; },
  };
}
