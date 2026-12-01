// Keyboard + mouse input, reduced to one frame of intent: a thrust vector,
// a boost request, and the edge-triggered keys the screens listen for.
// The world never reads keys itself, so the autopilot in shots.js can feed
// the same shape and steer the real game.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // codes pressed since the last consume()
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this._canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    });
  }

  down(code) { return this.keys.has(code); }

  /** True once per physical press; callers consume it each frame. */
  wasPressed(code) { return this.pressed.has(code); }

  /** Thrust vector in [-1, 1] on each axis, from WASD or the arrow keys. */
  thrust() {
    let x = 0;
    let y = 0;
    if (this.down('ArrowLeft') || this.down('KeyA')) x -= 1;
    if (this.down('ArrowRight') || this.down('KeyD')) x += 1;
    if (this.down('ArrowUp') || this.down('KeyW')) y -= 1;
    if (this.down('ArrowDown') || this.down('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y, boost: this.down('Space') };
  }

  /** Clear the edge-triggered state at the end of each frame. */
  consume() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
