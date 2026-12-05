// Meridian Drift — every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical viewport; the world itself is much
// larger and the camera follows the ship, so no rule below depends on the screen.

export const VIEW = { width: 1280, height: 720 };

/** The world the ship explores, in pixels. The star sits at its centre. */
export const WORLD = { width: 4200, height: 3000, cx: 2100, cy: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock, in seconds: 6 minutes to finish the survey. */
export const MISSION_TIME = 360;

export const SHIP = {
  radius: 13,
  accel: 260,
  maxSpeed: 430,
  /** Mild drag, so the ship keeps drifting after a burn and thrust stays visible. */
  drag: 0.1,
  brake: 320,
  fuel: 120,
  /** Fuel burned per second at full thrust. */
  burn: 2.0,
  hull: 100,
  scanRange: 280,
  scanCooldown: 3,
  cargoCap: 60,
};

export const CARGO_PRICE = { ore: 6, ice: 8, helium: 12, crystal: 20, cometIce: 15 };

export const WIN = { credits: 600, planets: 5, anomalies: 3 };

/** Planets of the Meridian Reach, in orbit order out from the star. */
export const PLANETS = [
  { name: 'Theros', kind: 'rocky world', resource: 'ore', color: '#c98a4b', dark: '#7a4e26', radius: 46, orbit: 520, angle: 0.6, yield: 42 },
  { name: 'Caldera', kind: 'volcanic world', resource: 'ore', color: '#e5534b', dark: '#8f2f28', radius: 38, orbit: 760, angle: 2.4, yield: 36 },
  { name: 'Pelagia', kind: 'ocean world', resource: 'ice', color: '#4fa8e0', dark: '#205a86', radius: 52, orbit: 1020, angle: 4.1, yield: 48 },
  { name: 'Zephyrus', kind: 'gas giant', resource: 'helium', color: '#e0b25f', dark: '#9a7433', radius: 84, orbit: 1360, angle: 5.3, yield: 60, scoop: true, ring: true },
  { name: 'Nyx', kind: 'ice dwarf', resource: 'crystal', color: '#b9c8e8', dark: '#5d6f92', radius: 30, orbit: 1650, angle: 1.2, yield: 30 },
];

export const DEPOT = { name: 'Depot Meridian', orbit: 380, angle: 3.6, radius: 26 };

/** The three anomalies worth cataloguing. */
export const ANOMALIES = [
  { name: 'SSV Halcyon', kind: 'derelict freighter', x: 2900, y: 700, salvage: 80 },
  { name: 'Beacon K-7', kind: 'signal beacon', x: 950, y: 2350, salvage: 40 },
  { name: 'Comet Ilya', kind: 'comet', x: 3300, y: 2100, salvage: 60 },
];

export const BELT = { inner: 1150, outer: 1300, rocks: 26, nodes: 10 };

/** Gentle pull of the star and of Zephyrus, in px/s^2 at 1000 px, falling with distance. */
export const GRAVITY = { star: 26000, zephyrus: 9000, minDist: 220 };

export const PALETTE = {
  backdrop: '#070a16',
  spaceA: '#0a0f24',
  spaceB: '#05070f',
  starCore: '#fff3c4',
  starGlow: '#ffb347',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eefc',
  muted: '#93a0bd',
  accent: '#5fd4ff',
  fuel: '#ffb347',
  hull: '#7ee081',
  warn: '#ff6b5e',
  gold: '#f2c94c',
  log: '#b8c6e2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'meridian-drift.best';

/** Discovery log lines the game opens with, so the panel is never empty. */
export const OPENING_LOG = [
  'Survey skiff Kestrel entered the Meridian Reach.',
  'Mission: chart 5 planets, catalogue 3 anomalies, earn 600 cr.',
  'Depot Meridian refuels and buys cargo. Mind your fuel.',
];
