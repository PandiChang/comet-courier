// Comet Courier — all drawing. One renderer: the starfield, every entity,
// the HUD (score top-centre, lives top-left, wave top-right) and the three
// overlay screens. Buttons are laid out here so drawing and hit-testing can
// never disagree: buttonsFor() returns the same rects drawButtons() paints.
import { BEACON, COLORS, SCORE, SHIP, STATION, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** Buttons for a screen, in virtual 1280x720 coordinates. */
export function buttonsFor(screen) {
  const cx = VIEW.width / 2;
  if (screen === SCREEN_TITLE) {
    return [
      { id: 'start', x: cx - 130, y: 470, w: 260, h: 64, label: 'START DELIVERY' },
      { id: 'mute', x: VIEW.width - 64, y: 20, w: 44, h: 44, label: '♪' },
    ];
  }
  if (screen === SCREEN_PAUSE) {
    return [
      { id: 'resume', x: cx - 130, y: 380, w: 260, h: 64, label: 'RESUME' },
      { id: 'restart', x: cx - 130, y: 460, w: 260, h: 56, label: 'RESTART' },
    ];
  }
  if (screen === SCREEN_OVER) {
    return [
      { id: 'restart', x: cx - 130, y: 480, w: 260, h: 64, label: 'FLY AGAIN' },
      { id: 'mute', x: VIEW.width - 64, y: 20, w: 44, h: 44, label: '♪' },
    ];
  }
  return [{ id: 'mute', x: VIEW.width - 64, y: 20, w: 44, h: 44, label: '♪' }];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, COLORS.bgTop);
  g.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Three soft nebula blobs, fixed in place so the backdrop never distracts.
  const blobs = [
    [220, 150, 260, COLORS.nebulaA], [1060, 560, 300, COLORS.nebulaB],
    [980, 120, 210, COLORS.nebulaC], [180, 600, 190, COLORS.nebulaB],
  ];
  for (const [x, y, r, c] of blobs) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c + '55');
    rg.addColorStop(1, c + '00');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const s of state.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 1.4 + s.tw));
    ctx.globalAlpha = tw * s.depth;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStation(ctx, state) {
  const st = state.station;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.2);
  // Docking ring: the delivery zone, always visible.
  ctx.strokeStyle = COLORS.stationRing;
  ctx.globalAlpha = 0.35 + 0.3 * pulse;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(st.x, st.y, STATION.dockRadius, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Hull: a ring station with four arms and a glowing core.
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle);
  ctx.fillStyle = '#123a44';
  ctx.strokeStyle = COLORS.station;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    roundRect(ctx, -7, STATION.radius - 6, 14, 26, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius, 0, TAU);
  ctx.fillStyle = '#0d2b33';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius - 12, 0, TAU);
  ctx.fillStyle = COLORS.station;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fillStyle = '#eafffb';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.station;
  ctx.font = 'bold 15px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STATION', st.x, st.y + STATION.dockRadius + 22);
}

function drawBeacon(ctx, state) {
  if (!state.beacon.active || state.parcels === 1) return;
  const b = state.beacon;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.strokeStyle = COLORS.beacon;
  ctx.globalAlpha = 0.4 + 0.4 * pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, BEACON.radius + 10 + pulse * 6, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLORS.beacon;
  ctx.fillRect(-11, -11, 22, 22);
  ctx.fillStyle = '#ffd7ea';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  ctx.fillStyle = COLORS.beacon;
  ctx.font = 'bold 14px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  // Keep the label clear of the HUD when the beacon sits near the top.
  ctx.fillText('PICK UP PARCEL', b.x, b.y < 140 ? b.y + 52 : b.y - 34);
}

function drawDust(ctx, state) {
  for (const d of state.dust) {
    const tw = 0.6 + 0.4 * Math.sin(state.time * 3 + d.phase);
    ctx.globalAlpha = tw;
    ctx.fillStyle = COLORS.dust;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = tw * 0.5;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r + 5, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAsteroids(ctx, state) {
  for (const a of state.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i += 1) {
      const ang = (i / a.verts.length) * TAU;
      const rr = a.r * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = a.shade === 0 ? COLORS.asteroid : a.shade === 1 ? COLORS.asteroidDark : '#a08fb8';
    ctx.fill();
    ctx.strokeStyle = '#c9bce0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.22, 0, TAU);
    ctx.arc(a.r * 0.3, a.r * 0.25, a.r * 0.16, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawDrones(ctx, state) {
  for (const d of state.drones) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.fillStyle = COLORS.drone;
    ctx.strokeStyle = '#ff8a96';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(d.r + 6, 0);
    ctx.lineTo(-d.r, -d.r * 0.85);
    ctx.lineTo(-d.r * 0.4, 0);
    ctx.lineTo(-d.r, d.r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2, 0, 4.5, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(3, 0, 2, 0, TAU);
    ctx.fillStyle = COLORS.drone;
    ctx.fill();
    ctx.restore();
    // Chase warning ring when it has locked on.
    const dd = Math.hypot(state.ship.x - d.x, state.ship.y - d.y);
    if (dd < 300) {
      ctx.strokeStyle = COLORS.drone;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + 8, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawShip(ctx, state) {
  const s = state.ship;
  if (state.over) return;
  const blink = s.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
  if (blink) return; // invulnerability flicker: the reason a hit did not kill
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    // Deterministic flicker from the clock, so a seeded scene replays the
    // same frame every time.
    const fl = 16 + 8 * (0.5 + 0.5 * Math.sin(state.time * 31)) + (s.boost > 0 ? 14 : 0);
    ctx.fillStyle = s.boost > 0 ? '#7df9ff' : '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - fl, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Sleek courier dart: gold hull, orange trim, glass nose.
  ctx.fillStyle = COLORS.ship;
  ctx.strokeStyle = COLORS.shipTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.shipGlass;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(4, -5);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Parcel on board: a pink crate riding the hull.
  if (state.parcels === 1) {
    ctx.save();
    ctx.translate(s.x, s.y - 20);
    ctx.fillStyle = COLORS.beacon;
    ctx.fillRect(-7, -6, 14, 12);
    ctx.strokeStyle = '#ffd7ea';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-7, -6, 14, 12);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.font = 'bold 18px "Arial Black", Arial, sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state, muted) {
  // Score, top centre — the biggest number on the screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('SCORE', VIEW.width / 2, 28);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 34px "Arial Black", Arial, sans-serif';
  ctx.fillText(String(state.score), VIEW.width / 2, 62);
  if (state.combo > 1) {
    ctx.fillStyle = COLORS.dust;
    ctx.font = 'bold 17px "Arial Black", Arial, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, VIEW.width / 2, 88);
  }
  // Lives, top left, as little ships.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('SHIPS', 24, 28);
  for (let i = 0; i < state.lives; i += 1) drawShipIcon(ctx, 40 + i * 30, 50, 1);
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('WAVE', VIEW.width - 84, 28);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 34px "Arial Black", Arial, sans-serif';
  ctx.fillText(String(state.wave), VIEW.width - 84, 62);
  // Deliveries toward the next wave, under the wave number.
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText(`DELIVERIES ${state.deliveries}/${state.deliveriesNeeded()}`, VIEW.width - 84, 86);
  // Parcel status, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = state.parcels === 1 ? COLORS.beacon : COLORS.hudDim;
  ctx.font = 'bold 15px "Arial Black", Arial, sans-serif';
  ctx.fillText(state.parcels === 1 ? '▣ PARCEL ON BOARD — DOCK AT THE STATION' : '○ NO PARCEL — FLY TO THE PINK BEACON', 24, VIEW.height - 24);
  // Boost meter, bottom centre.
  const bw = 180;
  const bx = VIEW.width / 2 - bw / 2;
  const by = VIEW.height - 34;
  const frac = state.ship.boostCd <= 0 ? 1 : 1 - state.ship.boostCd / SHIP.boostCooldown;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, bx, by, bw, 10, 5);
  ctx.fill();
  ctx.fillStyle = state.ship.boost > 0 ? '#7df9ff' : frac >= 1 ? '#37e0c8' : '#3a6a8a';
  roundRect(ctx, bx, by, bw * Math.max(0, frac), 10, 5);
  ctx.fill();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(frac >= 1 ? 'BOOST READY [SPACE]' : 'BOOST CHARGING…', VIEW.width / 2, by - 8);
  // Wave banner.
  if (state.waveBanner > 0) {
    ctx.globalAlpha = Math.min(1, state.waveBanner);
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 44px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${state.wave}`, VIEW.width / 2, VIEW.height / 2 - 90);
    ctx.fillStyle = COLORS.station;
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText(`Deliver ${state.deliveriesNeeded()} parcels to clear the wave`, VIEW.width / 2, VIEW.height / 2 - 58);
    ctx.globalAlpha = 1;
  }
  void muted;
}

function drawButtons(ctx, screen, hover) {
  for (const b of buttonsFor(screen)) {
    const isHover = hover && hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h;
    ctx.fillStyle = isHover ? '#ff7a1a' : '#ffd23f';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#1a1030';
    ctx.font = `bold ${b.h > 50 ? 20 : 16}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7);
  }
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(4,6,18,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state, best, muted, hover) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dust;
  ctx.font = 'bold 26px "Arial Black", Arial, sans-serif';
  ctx.fillText('★ INTERSTELLAR COURIER SERVICE ★', VIEW.width / 2, 130);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px "Arial Black", Arial, sans-serif';
  ctx.fillText('COMET', VIEW.width / 2, 225);
  ctx.fillStyle = COLORS.station;
  ctx.fillText('COURIER', VIEW.width / 2, 305);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText('Grab the pink parcel beacon. Dodge the rocks and drones.', VIEW.width / 2, 350);
  ctx.fillText('Dock at the glowing station to deliver — chain deliveries for combos.', VIEW.width / 2, 378);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Move: WASD / Arrow keys      Boost: SPACE      Pause: P      Mute: M', VIEW.width / 2, 420);
  ctx.fillText('Deliveries clear each wave. The belt gets denser and faster every wave.', VIEW.width / 2, 446);
  if (best > 0) {
    ctx.fillStyle = COLORS.dust;
    ctx.font = 'bold 18px "Arial Black", Arial, sans-serif';
    ctx.fillText(`BEST SCORE  ${best}`, VIEW.width / 2, 560);
  }
  drawButtons(ctx, SCREEN_TITLE, hover);
  void muted;
}

function drawPause(ctx, hover) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px "Arial Black", Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 300);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Press P to resume, or click a button below.', VIEW.width / 2, 340);
  drawButtons(ctx, SCREEN_PAUSE, hover);
}

function drawOver(ctx, state, best, hover) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 64px "Arial Black", Arial, sans-serif';
  ctx.fillText('GAME OVER', VIEW.width / 2, 250);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('Your courier ship was lost in the belt.', VIEW.width / 2, 290);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(`FINAL SCORE   ${state.score}`, VIEW.width / 2, 350);
  ctx.fillStyle = COLORS.dust;
  ctx.font = 'bold 22px "Arial Black", Arial, sans-serif';
  ctx.fillText(`BEST   ${best}`, VIEW.width / 2, 390);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(`You reached WAVE ${state.wave} and delivered ${state.deliveries} parcel${state.deliveries === 1 ? '' : 's'} in the last wave.`, VIEW.width / 2, 428);
  drawButtons(ctx, SCREEN_OVER, hover);
}

/** Draw one frame. `screen` is one of the SCREEN_* constants. */
export function render(ctx, state, screen, opts) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 14;
    // Deterministic wobble (a sine of the clock), so a seeded scene replays
    // the same frame every time.
    ctx.translate(Math.sin(state.time * 91.7) * s, Math.cos(state.time * 83.3) * s);
  }
  drawBackground(ctx, state);
  drawStation(ctx, state);
  drawBeacon(ctx, state);
  drawDust(ctx, state);
  drawAsteroids(ctx, state);
  drawDrones(ctx, state);
  drawShip(ctx, state);
  drawParticles(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();
  drawHud(ctx, state, opts.muted);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, opts.best, opts.muted, opts.hover);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, opts.hover);
  else if (screen === SCREEN_OVER) drawOver(ctx, state, opts.best, opts.hover);
}
