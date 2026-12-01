// All sound is synthesised here with WebAudio — no audio files, no network.
// Every effect is a short oscillator/noise burst so the game stays silent
// until the player first presses a key or clicks (browsers require a gesture
// before audio starts).
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create the context on the first user gesture; safe to call any time. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  click() { this._tone(660, 0.06, 'square', 0.08); }
  pickup() { this._tone(880, 0.09, 'sine', 0.14, 1320); }
  deliver() {
    this._tone(523, 0.1, 'triangle', 0.16);
    setTimeout(() => this._tone(659, 0.1, 'triangle', 0.16), 70);
    setTimeout(() => this._tone(784, 0.16, 'triangle', 0.18), 140);
  }
  boost() { this._noise(0.28, 0.12, 1800); this._tone(220, 0.25, 'sawtooth', 0.05, 520); }
  hit() {
    this._noise(0.3, 0.22, 900);
    this._tone(160, 0.3, 'sawtooth', 0.16, 50);
  }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.14, 'triangle', 0.15), i * 80));
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.28, 'triangle', 0.15), i * 160));
  }
}
