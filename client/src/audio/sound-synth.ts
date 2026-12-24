// A small Web Audio synthesiser. Every sound in the game is generated here from
// oscillators and filtered noise, so there are no audio files to load or license.

export interface ToneOptions {
  type?: OscillatorType;
  /** Start and end pitch in Hz; the pitch glides between them over the duration. */
  from: number;
  to?: number;
  duration: number;
  gain: number;
  attack?: number;
  /** Seconds from now. */
  delay?: number;
  /** Low-pass cut-off in Hz, to take the edge off saw and square waves. */
  cutoff?: number;
  music?: boolean;
}

export interface NoiseOptions {
  filter: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
  duration: number;
  gain: number;
  attack?: number;
  delay?: number;
  music?: boolean;
}

const STORAGE_KEY = 'realm-siege-volume';

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();
  private level: number;

  constructor() {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    this.level = Number.isFinite(saved) && localStorage.getItem(STORAGE_KEY) !== null ? Math.min(1, Math.max(0, saved)) : 0.6;
    // Browsers only allow audio after a user gesture.
    const unlock = (): void => {
      this.start();
      removeEventListener('pointerdown', unlock);
      removeEventListener('keydown', unlock);
    };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
  }

  get volume(): number {
    return this.level;
  }

  setVolume(v: number): void {
    this.level = Math.min(1, Math.max(0, v));
    localStorage.setItem(STORAGE_KEY, String(this.level));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.05);
  }

  /** Current audio clock, or -1 while audio is still locked. */
  get now(): number {
    return this.ctx ? this.ctx.currentTime : -1;
  }

  private start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.level;
      // The compressor keeps a hundred overlapping hits from clipping.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.55;
      this.sfxBus.connect(master);
      this.musicBus.connect(master);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
      this.ctx = ctx;
      this.master = master;
      console.info('audio.ready', { sampleRate: ctx.sampleRate });
    } catch (err) {
      console.warn('audio.unavailable', String(err));
    }
  }

  /** True at most once per `gapMs` for a given key: stops a volley from becoming one loud click. */
  allow(key: string, gapMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlayed.get(key) ?? -1e9) < gapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private envelope(gain: number, attack: number, duration: number, at: number, music: boolean | undefined): GainNode | null {
    const ctx = this.ctx, bus = music ? this.musicBus : this.sfxBus;
    if (!ctx || !bus || this.level <= 0) return null;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    g.connect(bus);
    return g;
  }

  tone(o: ToneOptions): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime + (o.delay ?? 0);
    const out = this.envelope(o.gain, o.attack ?? 0.01, o.duration, at, o.music);
    if (!out) return;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.from, at);
    if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), at + o.duration);
    if (o.cutoff) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.cutoff;
      osc.connect(lp).connect(out);
    } else {
      osc.connect(out);
    }
    osc.start(at);
    osc.stop(at + o.duration + 0.05);
  }

  noise(o: NoiseOptions): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const at = ctx.currentTime + (o.delay ?? 0);
    const out = this.envelope(o.gain, o.attack ?? 0.005, o.duration, at, o.music);
    if (!out) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filter;
    filter.Q.value = o.q ?? 0.8;
    filter.frequency.setValueAtTime(o.from, at);
    if (o.to !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), at + o.duration);
    src.connect(filter).connect(out);
    src.start(at, Math.random() * 1.5);
    src.stop(at + o.duration + 0.05);
  }
}
