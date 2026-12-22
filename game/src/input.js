// Keyboard and touch input. Held keys are polled each frame; taps fire callbacks.

export class Input {
  constructor(canvas, onTap) {
    this.left = false; this.right = false;
    this.up = false; this.down = false;
    this.boost = false;
    this.onTap = onTap;
    this.touchButtons = [];
    const key = (e, down) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === 'arrowleft' || k === 'a') this.left = down;
      else if (k === 'arrowright' || k === 'd') this.right = down;
      else if (k === 'arrowup' || k === 'w') this.up = down;
      else if (k === 'arrowdown' || k === 's') this.down = down;
      else if (k === ' ' || k === 'shift') this.boost = down;
      if (down && !e.repeat) this.onTap(k);
    };
    window.addEventListener('keydown', e => key(e, true));
    window.addEventListener('keyup', e => key(e, false));
    window.addEventListener('blur', () => { this.left = this.right = this.up = this.down = this.boost = false; });

    // Touch zones are registered by the renderer layout each frame; here we just
    // translate pointer events into the same held-state flags.
    this.pointers = new Map();
    const toGame = e => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * 1280, y: (e.clientY - r.top) / r.height * 720 };
    };
    canvas.addEventListener('pointerdown', e => {
      const p = toGame(e);
      this.pointers.set(e.pointerId, p);
      this.refreshTouch();
      this.onTap('pointer', p);
    });
    canvas.addEventListener('pointermove', e => {
      if (this.pointers.has(e.pointerId)) { this.pointers.set(e.pointerId, toGame(e)); this.refreshTouch(); }
    });
    const release = e => { this.pointers.delete(e.pointerId); this.refreshTouch(); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  // Buttons: [{id, x, y, w, h}] in game coordinates, set by main each frame.
  setTouchButtons(buttons) { this.touchButtons = buttons; }

  refreshTouch() {
    if (this.pointers.size === 0) return;
    const held = { left: false, right: false, up: false, down: false, boost: false };
    for (const p of this.pointers.values()) {
      for (const b of this.touchButtons) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) held[b.id] = true;
      }
    }
    // Touch only ever adds to keyboard state while a pointer is down.
    this.touch = held;
  }

  get steer() {
    const t = this.touch || {};
    return ((this.right || t.right) ? 1 : 0) - ((this.left || t.left) ? 1 : 0);
  }
  get throttle() { return this.up || (this.touch && this.touch.up); }
  get braking() { return this.down || (this.touch && this.touch.down); }
  get boosting() { return this.boost || (this.touch && this.touch.boost); }
}
