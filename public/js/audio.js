// Pure Web Audio API synthesizer with gentle Nepali pentatonic chimes & soft carpet whoosh

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C D E G A C

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('prestige_rush_muted') === '1';
    } catch {
      // storage blocked: start unmuted
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('prestige_rush_muted', this.muted ? '1' : '0');
    } catch {
      // storage blocked: setting lasts for this visit only
    }
    return this.muted;
  }

  _ready() {
    if (this.muted) return false;
    this.unlock();
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  flap() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Soft velvety carpet-snap whoosh
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.085);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);

    // Subtle fabric air puff
    const bufSize = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.045, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    noise.connect(filter).connect(nGain).connect(this.ctx.destination);
    noise.start(t);
  }

  score(streak = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const base = PENTATONIC[streak % PENTATONIC.length];
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc2.frequency.setValueAtTime(base * 1.5, t + 0.045);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc2.start(t + 0.045);
    osc.stop(t + 0.26);
    osc2.stop(t + 0.26);
  }

  bonus() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [659.25, 880, 1174.66].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.095, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  closeCall() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.12);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  hit() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Soft carpet thud + playful descending pitch
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.28);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);

    const bufSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const nG = this.ctx.createGain();
    nG.gain.setValueAtTime(0.14, t);
    nG.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    noise.connect(filter).connect(nG).connect(this.ctx.destination);
    noise.start(t);
  }

  achievement() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Joyful Nepali pentatonic fanfare
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.38);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.4);
    });
  }

  coin(step = 0) {
    this._blip(PENTATONIC[step % PENTATONIC.length] * 2, 0.045, 0.1, 'sine');
  }

  // Two-tone bus horn
  horn() {
    for (const [at, len] of [[0, 0.14], [0.19, 0.34]]) for (const f of [392, 494]) this._blip(f, 0.05, len, 'sawtooth', f, at);
  }

  duck() {
    this._blip(260, 0.07, 0.14, 'sine', 130);
  }

  power() {
    [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => this._blip(f, 0.09, 0.2, 'triangle', f, i * 0.05));
  }

  tick(high = false) {
    this._blip(high ? 1046.5 : 659.25, 0.1, 0.12, 'triangle');
  }

  _blip(freq, vol, len, type, endFreq = freq, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }

  // Called every frame during a run: a light hand-drum groove with a plucked
  // pentatonic line that speeds up as the carpet does.
  music(intensity) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (!this.nextBeat || this.nextBeat < now - 0.3) this.nextBeat = now + 0.05;
    while (this.nextBeat < now + 0.12) {
      const i = (this.beat = ((this.beat ?? -1) + 1) % 32);
      const delay = this.nextBeat - now;
      if ([0, 6, 8, 14].includes(i % 16)) this._blip(120, 0.13, 0.16, 'sine', 62, delay);
      if ([3, 4, 11, 12].includes(i % 16)) this._blip(330, 0.04, 0.06, 'triangle', 240, delay);
      const note = [0, -1, 2, 3, -1, 2, 4, -1, 3, -1, 2, 0, -1, 1, 2, -1, 4, -1, 5, 4, -1, 3, 2, -1, 3, 2, -1, 1, 0, -1, -1, -1][i];
      if (note >= 0) this._blip(PENTATONIC[note] / 2, 0.035, 0.22, 'triangle', PENTATONIC[note] / 2, delay);
      this.nextBeat += 60 / (112 + intensity * 40) / 4;
    }
  }
}
