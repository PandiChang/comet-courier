// Comet Courier — tuning constants. One place for every number that shapes
// how the game feels, so balance tweaks never touch the simulation code.
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  accel: 1050, // px/s^2 while thrusting
  maxSpeed: 370,
  boostSpeed: 660,
  boostSeconds: 0.45,
  boostCooldown: 2.4,
  drag: 0.6, // per-second velocity retention while coasting (exponential)
  invulnSeconds: 2.0,
  turnRate: 9, // radians/s the nose chases the velocity direction
};

export const STATION = {
  radius: 36,
  dockRadius: 84, // deliver when the ship is inside this ring
  driftSpeed: 26,
};

export const BEACON = { radius: 16, pickupRadius: 34 };

export const ASTEROID = {
  minRadius: 13,
  maxRadius: 34,
  minSpeed: 34,
  maxSpeed: 95,
};

export const DRONE = {
  radius: 13,
  cruiseSpeed: 92,
  chaseSpeed: 148,
  chaseRange: 300,
  turnRate: 2.4,
};

export const DUST = { radius: 7, pickupRadius: 30, keep: 14 };

export const SCORE = {
  deliver: 100,
  dust: 25,
  waveBonus: 200,
  comboWindow: 4.0, // seconds a pickup/delivery keeps the combo alive
  comboMax: 5,
};

export const WAVES = {
  startLives: 3,
  deliveriesBase: 2, // wave N needs N + this many deliveries to clear
  asteroidsBase: 5, // plus 2 per wave
  asteroidsCap: 26,
  dronesPerWave: 1, // one extra drone every 2 waves
  dronesCap: 6,
  speedPerWave: 0.07, // +7% hazard speed each wave
};

export const STEP = 1 / 60; // fixed simulation step, also used by the shot scenes

export const COLORS = {
  bgTop: '#070a1e',
  bgBottom: '#12082e',
  nebulaA: '#2a1a5e',
  nebulaB: '#0e3a5c',
  nebulaC: '#5c1a4a',
  ship: '#ffd23f',
  shipTrim: '#ff7a1a',
  shipGlass: '#9be8ff',
  station: '#37e0c8',
  stationRing: '#8ff5e6',
  beacon: '#ff5fa2',
  dust: '#ffe66d',
  asteroid: '#8d7fa8',
  asteroidDark: '#5d5470',
  drone: '#ff4d5e',
  hud: '#eaf6ff',
  hudDim: '#8fa8c8',
  danger: '#ff4d5e',
};
