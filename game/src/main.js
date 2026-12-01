// Comet Courier — entry point. Owns the screen state machine (title, play,
// pause, game over), the frame loop, the best-score record and the ?shot=
// deterministic scenes. The simulation lives in world.js, the drawing in
// render.js; this file only wires them to the keyboard, mouse and clock.
import { VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { EVENT_BOOST, EVENT_DELIVER, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WAVE, World } from './world.js';
import { buttonsFor, render, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'comet-courier-best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const sounds = new SoundBank();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shot = Number(params.get('shot') || '0') || 0;

const world = new World(seed);
let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  best = 0;
}
world.best = best;

let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  scale = Math.min(w / VIEW.width, h / VIEW.height);
  offsetX = (w - VIEW.width * scale) / 2;
  offsetY = (h - VIEW.height * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

/** Mouse position in virtual 1280x720 coordinates, or null outside the field. */
function virtualMouse() {
  const x = (input.mouse.x - offsetX) / scale;
  const y = (input.mouse.y - offsetY) / scale;
  return { x, y };
}

function saveBest() {
  if (world.score > best) {
    best = world.score;
    world.best = best;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Private mode: the score still shows for this session.
    }
  }
}

function startGame() {
  world.reset();
  world.best = best;
  screen = SCREEN_PLAY;
  sounds.ensure();
  sounds.click();
  setStatus('Playing. Deliver parcels to the station, dodge asteroids and drones.');
}

function handleEvents(events) {
  if (events & EVENT_PICKUP) sounds.pickup();
  if (events & EVENT_DELIVER) sounds.deliver();
  if (events & EVENT_BOOST) sounds.boost();
  if (events & EVENT_HIT) sounds.hit();
  if (events & EVENT_WAVE) sounds.waveClear();
  if (events & EVENT_OVER) {
    saveBest();
    sounds.gameOver();
    screen = SCREEN_OVER;
    setStatus(`Game over. Final score ${world.score}. Best score ${best}. Press R to fly again.`);
  }
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

/** A clicked button id on this screen, or null. */
function clickedButton() {
  if (!input.mouse.clicked) return null;
  const m = virtualMouse();
  for (const b of buttonsFor(screen)) {
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) return b.id;
  }
  return null;
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  render(ctx, world, screen, { best, muted: sounds.muted, hover: virtualMouse() });
}

if (shot >= 1 && shot <= 4) {
  // Deterministic screenshot mode: stage the scene, draw it once, then say
  // the frame is ready. No animation loop, no input, no sound.
  screen = stageShot(shot, world);
  world.best = best;
  if (screen === SCREEN_OVER) saveBest();
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // --- edge-triggered keys and buttons, per screen ---
    const btn = clickedButton();
    if (input.wasPressed('KeyM') || btn === 'mute') {
      sounds.ensure();
      sounds.toggleMute();
    }
    if (screen === SCREEN_TITLE) {
      if (input.wasPressed('Enter') || input.wasPressed('Space') || btn === 'start') startGame();
    } else if (screen === SCREEN_PLAY) {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
        screen = SCREEN_PAUSE;
        sounds.click();
        setStatus('Paused. Press P to resume.');
      }
    } else if (screen === SCREEN_PAUSE) {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape') || btn === 'resume') {
        screen = SCREEN_PLAY;
        sounds.click();
        setStatus('Playing.');
      } else if (input.wasPressed('KeyR') || btn === 'restart') startGame();
    } else if (screen === SCREEN_OVER) {
      if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasPressed('Space') || btn === 'restart') startGame();
    }
    if (input.wasPressed('KeyR') && screen === SCREEN_PLAY) startGame();

    // --- simulation, fixed steps so play feels the same at any frame rate ---
    if (screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        handleEvents(world.step(STEP, input.thrust()));
      }
    } else if (screen === SCREEN_TITLE) {
      // The title drifts: the belt idles behind the overlay, no hits, no score.
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        world.attract(STEP);
      }
    }

    draw();
    input.consume();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
