// WebAudio sound, all synthesised: engine hum, countdown beeps, pickups and fanfare.
// The context is created on the first user gesture so browsers allow it to start.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: a sawtooth through a low-pass filter, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.frequency.value = 60;
    this.engineOsc.start();
  }

  setEngine(speedRatio, boosting, running) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 190 + (boosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(running && !this.muted ? 0.055 : 0, t, 0.1);
  }

  tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.12); }
  pickup() { this.tone(990, 0.12, 'sine', 0.16); this.tone(1480, 0.18, 'sine', 0.16, 0.07); }
  boostPad() { this.tone(300, 0.4, 'sawtooth', 0.1, 0, 1200); }
  bump() { this.tone(120, 0.16, 'triangle', 0.22, 0, 55); }
  lap() { this.tone(660, 0.14, 'triangle', 0.16); this.tone(880, 0.2, 'triangle', 0.16, 0.12); }
  click() { this.tone(700, 0.06, 'sine', 0.1); }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.17, i * 0.16));
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
