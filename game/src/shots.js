// The deterministic screenshot scenes behind ?shot=1..4. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (head for the beacon or the station, push away from
// any rock or drone close ahead), so every frame is what a short game really
// looks like and the same seed always gives the same frame.
import { DRONE, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const DENSE_SECONDS = 16;
const END_LIMIT_SECONDS = 600;

/** Steering intent for one step: toward `target`, repelled by nearby hazards. */
function autopilot(world) {
  const state = world;
  const ship = state.ship;
  const target = state.parcels === 1 ? state.station : state.beacon;
  let ax = target.x - ship.x;
  let ay = target.y - ship.y;
  const d = Math.hypot(ax, ay) || 1;
  ax /= d;
  ay /= d;
  const push = (x, y, r, strength) => {
    const dd = Math.hypot(ship.x - x, ship.y - y);
    if (dd < r && dd > 1) {
      const w = strength * (1 - dd / r);
      ax += ((ship.x - x) / dd) * w;
      ay += ((ship.y - y) / dd) * w;
    }
  };
  for (const a of state.asteroids) push(a.x, a.y, a.r + 110, 2.2);
  for (const dr of state.drones) push(dr.x, dr.y, DRONE.radius + 120, 2.6);
  const m = Math.hypot(ax, ay) || 1;
  return { x: ax / m, y: ay / m, boost: false };
}

/** Run the world forward `seconds` at the fixed step with the autopilot. */
function playFor(world, seconds) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, autopilot(world));
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Stage the named scene (1 title, 2 mid-delivery, 3 dense high wave, 4 game
 * over) on a fresh world and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 1) {
    for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) world.attract(STEP);
    return SCREEN_TITLE;
  }
  if (name === 2) {
    playFor(world, PLAY_SECONDS);
    return SCREEN_PLAY;
  }
  if (name === 3) {
    world.wave = 5;
    world.deliveries = 0;
    world._fillHazards();
    world.waveBanner = 0;
    playFor(world, DENSE_SECONDS);
    return SCREEN_PLAY;
  }
  // Shot 4: a careless pilot — steer straight at the target with no hazard
  // avoidance, so the belt catches it and the game ends on its own terms.
  const limit = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < limit; i += 1) {
    const state = world;
    const target = state.parcels === 1 ? state.station : state.beacon;
    const dx = target.x - state.ship.x;
    const dy = target.y - state.ship.y;
    const m = Math.hypot(dx, dy) || 1;
    const events = world.step(STEP, { x: dx / m, y: dy / m, boost: false });
    if (events & EVENT_OVER) break;
  }
  if (!world.over) {
    // A very lucky run survived the limit: end it cleanly for the frame.
    world.lives = 0;
    world.over = true;
  }
  return SCREEN_OVER;
}
