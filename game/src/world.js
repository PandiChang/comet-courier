// Comet Courier — the simulation. A world is plain data plus one fixed-step
// function; it knows nothing about the canvas, keys or sound. The main loop
// feeds it an input intent {x, y, boost} and reads back the events it caused,
// so the live game and the deterministic screenshot scenes run the same code.
import { ASTEROID, BEACON, COLORS, DRONE, DUST, SCORE, SHIP, STATION, VIEW, WAVES } from './config.js';
import { int, makeRng, pick, range } from './random.js';

export const EVENT_PICKUP = 1;
export const EVENT_DELIVER = 2;
export const EVENT_HIT = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;
export const EVENT_BOOST = 32;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function angleTo(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

/** A point inside the field, away from the ship and the station. */
function openPoint(rng, state, margin) {
  for (let tries = 0; tries < 40; tries += 1) {
    const p = { x: range(rng, margin, VIEW.width - margin), y: range(rng, margin, VIEW.height - margin) };
    if (dist2(p.x, p.y, state.ship.x, state.ship.y) > 220 * 220
      && dist2(p.x, p.y, state.station.x, state.station.y) > 180 * 180) return p;
  }
  return { x: VIEW.width / 2, y: 120 };
}

function makeAsteroid(rng, state, waveSpeed) {
  // Spawn on an edge, drifting across the field, never right on the ship.
  const edge = int(rng, 0, 3);
  const r = range(rng, ASTEROID.minRadius, ASTEROID.maxRadius);
  const x = edge === 0 ? -r : edge === 1 ? VIEW.width + r : range(rng, 0, VIEW.width);
  const y = edge === 2 ? -r : edge === 3 ? VIEW.height + r : range(rng, 0, VIEW.height);
  const target = { x: VIEW.width / 2 + range(rng, -260, 260), y: VIEW.height / 2 + range(rng, -180, 180) };
  const a = angleTo({ x, y }, target);
  const speed = range(rng, ASTEROID.minSpeed, ASTEROID.maxSpeed) * waveSpeed;
  const verts = [];
  const n = int(rng, 7, 10);
  for (let i = 0; i < n; i += 1) verts.push(range(rng, 0.72, 1.18));
  return {
    x, y, r,
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
    rot: range(rng, 0, TAU), spin: range(rng, -0.9, 0.9),
    verts, shade: pick(rng, [0, 1, 2]),
  };
}

function makeDrone(rng, state, waveSpeed) {
  const p = openPoint(rng, state, 60);
  return {
    x: p.x, y: p.y, r: DRONE.radius,
    angle: range(rng, 0, TAU),
    vx: 0, vy: 0,
    speed: DRONE.cruiseSpeed * waveSpeed,
    bob: range(rng, 0, TAU),
  };
}

function makeDust(rng, state) {
  const p = openPoint(rng, state, 40);
  return { x: p.x, y: p.y, r: DUST.radius, phase: range(rng, 0, TAU), taken: false };
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const rng = makeRng(this.seed);
    this.rng = rng;
    this.time = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.lives = WAVES.startLives;
    this.wave = 1;
    this.deliveries = 0;
    this.parcels = 0; // 0 = empty-handed, 1 = carrying one parcel
    this.over = false;
    this.waveBanner = 0; // seconds left to show the "WAVE N" banner
    this.shake = 0;
    this.best = 0;
    this.ship = {
      x: VIEW.width / 2, y: VIEW.height - 110,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      invuln: 0, boost: 0, boostCd: 0, thrusting: false,
    };
    this.station = {
      x: VIEW.width / 2, y: 150,
      vx: STATION.driftSpeed, vy: 8,
      angle: 0,
    };
    this.beacon = { ...openPoint(rng, this, 70), r: BEACON.radius, active: true };
    this.asteroids = [];
    this.drones = [];
    this.dust = [];
    this.particles = [];
    this.floats = []; // floating score popups
    this.stars = [];
    for (let i = 0; i < 130; i += 1) {
      this.stars.push({
        x: range(rng, 0, VIEW.width), y: range(rng, 0, VIEW.height),
        r: range(rng, 0.6, 2.2), tw: range(rng, 0, TAU), depth: range(rng, 0.3, 1),
      });
    }
    this._fillHazards();
    for (let i = 0; i < DUST.keep; i += 1) this.dust.push(makeDust(rng, this));
    this.waveBanner = 2.2;
  }

  deliveriesNeeded() { return this.wave + WAVES.deliveriesBase; }

  waveSpeed() { return 1 + (this.wave - 1) * WAVES.speedPerWave; }

  _fillHazards() {
    const wantRocks = Math.min(WAVES.asteroidsBase + this.wave * 2, WAVES.asteroidsCap);
    while (this.asteroids.length < wantRocks) this.asteroids.push(makeAsteroid(this.rng, this, this.waveSpeed()));
    const wantDrones = Math.min(Math.floor((this.wave - 1) / 2) + (this.wave >= 2 ? 1 : 0), WAVES.dronesCap);
    while (this.drones.length < wantDrones) this.drones.push(makeDrone(this.rng, this, this.waveSpeed()));
  }

  _burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = range(this.rng, 0, TAU);
      const s = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: range(this.rng, 0.35, 0.8), max: 0.8, r: range(this.rng, 2, 4.5), color,
      });
    }
  }

  _float(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 1.1 });
  }

  _bumpCombo() {
    this.combo = Math.min(this.combo + 1, SCORE.comboMax);
    this.comboTimer = SCORE.comboWindow;
  }

  /** Advance the world one fixed step. Returns a bitmask of events. */
  step(dt, input) {    if (this.over) return 0;
    let events = 0;
    this.time += dt;
    const ship = this.ship;
    const rng = this.rng;

    // --- ship ---
    const mag = Math.hypot(input.x, input.y);
    ship.thrusting = mag > 0;
    if (mag > 0) {
      ship.vx += (input.x / Math.max(1, mag)) * SHIP.accel * dt;
      ship.vy += (input.y / Math.max(1, mag)) * SHIP.accel * dt;
    }
    if (input.boost && ship.boostCd <= 0 && ship.boost <= 0) {
      ship.boost = SHIP.boostSeconds;
      ship.boostCd = SHIP.boostCooldown;
      events |= EVENT_BOOST;
    }
    const cap = ship.boost > 0 ? SHIP.boostSpeed : SHIP.maxSpeed;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > cap) {
      ship.vx = (ship.vx / speed) * cap;
      ship.vy = (ship.vy / speed) * cap;
    }
    const retain = Math.exp(-SHIP.drag * dt);
    ship.vx *= retain;
    ship.vy *= retain;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > VIEW.width - SHIP.radius) { ship.x = VIEW.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > VIEW.height - SHIP.radius) { ship.y = VIEW.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (speed > 40) {
      const want = Math.atan2(ship.vy, ship.vx);
      let d = want - ship.angle;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, d));
    }
    if (ship.invuln > 0) ship.invuln -= dt;
    if (ship.boost > 0) ship.boost -= dt;
    if (ship.boostCd > 0) ship.boostCd -= dt;
    if (ship.thrusting && rng() < dt * 30) {
      this.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 60 + range(rng, -20, 20),
        vy: -Math.sin(ship.angle) * 60 + range(rng, -20, 20),
        life: 0.35, max: 0.35, r: 2.5, color: ship.boost > 0 ? '#7df9ff' : '#ff9a3c',
      });
    }

    // --- station drifts and bounces ---
    const st = this.station;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    if (st.x < 120 || st.x > VIEW.width - 120) st.vx *= -1;
    if (st.y < 100 || st.y > VIEW.height - 100) st.vy *= -1;
    st.angle += dt * 0.25;

    // --- hazards ---
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.spin * dt;
      if (a.x < -60) a.x = VIEW.width + 50;
      if (a.x > VIEW.width + 60) a.x = -50;
      if (a.y < -60) a.y = VIEW.height + 50;
      if (a.y > VIEW.height + 60) a.y = -50;
    }
    for (const d of this.drones) {
      d.bob += dt * 3;
      const dd = Math.hypot(ship.x - d.x, ship.y - d.y);
      const want = dd < DRONE.chaseRange ? angleTo(d, ship) : d.angle + Math.sin(d.bob) * 0.6 * dt;
      let diff = want - d.angle;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      d.angle += Math.max(-DRONE.turnRate * dt, Math.min(DRONE.turnRate * dt, diff));
      const sp = dd < DRONE.chaseRange ? DRONE.chaseSpeed * this.waveSpeed() : d.speed;
      d.vx = Math.cos(d.angle) * sp;
      d.vy = Math.sin(d.angle) * sp;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < 20) { d.x = 20; d.angle = Math.PI - d.angle; }
      if (d.x > VIEW.width - 20) { d.x = VIEW.width - 20; d.angle = Math.PI - d.angle; }
      if (d.y < 20) { d.y = 20; d.angle = -d.angle; }
      if (d.y > VIEW.height - 20) { d.y = VIEW.height - 20; d.angle = -d.angle; }
    }

    // --- pickups ---
    if (this.parcels === 0 && this.beacon.active
      && dist2(ship.x, ship.y, this.beacon.x, this.beacon.y) < BEACON.pickupRadius * BEACON.pickupRadius) {
      this.parcels = 1;
      this.beacon.active = false;
      this._burst(this.beacon.x, this.beacon.y, COLORS.beacon, 14, 160);
      this._float(this.beacon.x, this.beacon.y - 20, 'PARCEL LOADED', COLORS.beacon);
      events |= EVENT_PICKUP;
    }
    for (const d of this.dust) {
      if (!d.taken && dist2(ship.x, ship.y, d.x, d.y) < DUST.pickupRadius * DUST.pickupRadius) {
        d.taken = true;
        const pts = SCORE.dust * this.combo;
        this.score += pts;
        this._bumpCombo();
        this._burst(d.x, d.y, COLORS.dust, 8, 120);
        this._float(d.x, d.y - 14, `+${pts}`, COLORS.dust);
        events |= EVENT_PICKUP;
      }
    }
    this.dust = this.dust.filter((d) => !d.taken);
    while (this.dust.length < DUST.keep) this.dust.push(makeDust(rng, this));

    // --- delivery ---
    if (this.parcels === 1 && dist2(ship.x, ship.y, st.x, st.y) < STATION.dockRadius * STATION.dockRadius) {
      const pts = SCORE.deliver * this.combo;
      this.score += pts;
      this.deliveries += 1;
      this.parcels = 0;
      this._bumpCombo();
      this._burst(st.x, st.y, COLORS.station, 22, 200);
      this._float(st.x, st.y - 56, `DELIVERED +${pts}`, COLORS.station);
      const bp = openPoint(rng, this, 70);
      this.beacon = { ...bp, r: BEACON.radius, active: true };
      events |= EVENT_DELIVER;
      if (this.deliveries >= this.deliveriesNeeded()) {
        const bonus = SCORE.waveBonus * this.wave;
        this.score += bonus;
        this.wave += 1;
        this.deliveries = 0;
        this.waveBanner = 2.4;
        this._float(VIEW.width / 2, VIEW.height / 2 - 40, `WAVE BONUS +${bonus}`, COLORS.dust);
        this._fillHazards();
        events |= EVENT_WAVE;
      }
    }

    // --- collisions ---
    if (ship.invuln <= 0) {
      let hit = null;
      for (const a of this.asteroids) {
        if (dist2(ship.x, ship.y, a.x, a.y) < (SHIP.radius + a.r - 4) * (SHIP.radius + a.r - 4)) { hit = a; break; }
      }
      if (!hit) {
        for (const d of this.drones) {
          if (dist2(ship.x, ship.y, d.x, d.y) < (SHIP.radius + d.r - 2) * (SHIP.radius + d.r - 2)) { hit = d; break; }
        }
      }
      if (hit) {
        this.lives -= 1;
        this.combo = 1;
        this.comboTimer = 0;
        ship.invuln = SHIP.invulnSeconds;
        ship.vx = (ship.x - hit.x) * 6;
        ship.vy = (ship.y - hit.y) * 6;
        this.shake = 0.5;
        this._burst(ship.x, ship.y, '#ff6b5e', 26, 260);
        this._float(ship.x, ship.y - 30, 'HULL HIT!', COLORS.danger);
        events |= EVENT_HIT;
        if (this.lives <= 0) {
          this.over = true;
          this._burst(ship.x, ship.y, COLORS.ship, 40, 320);
          events |= EVENT_OVER;
        }
      }
    }

    // --- combo decay, banners, particles, floats ---
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.waveBanner > 0) this.waveBanner -= dt;
    if (this.shake > 0) this.shake -= dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    return events;
  }

  /** Title-screen drift: the belt moves, but nothing can hurt or score. */
  attract(dt) {
    if (this.over) return;
    this.time += dt;
    const st = this.station;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    if (st.x < 120 || st.x > VIEW.width - 120) st.vx *= -1;
    if (st.y < 100 || st.y > VIEW.height - 100) st.vy *= -1;
    st.angle += dt * 0.25;
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.spin * dt;
      if (a.x < -60) a.x = VIEW.width + 50;
      if (a.x > VIEW.width + 60) a.x = -50;
      if (a.y < -60) a.y = VIEW.height + 50;
      if (a.y > VIEW.height + 60) a.y = -50;
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.waveBanner > 0) this.waveBanner -= dt;
  }
}
