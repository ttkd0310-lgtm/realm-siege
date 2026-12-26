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
/** Everything above this pitch is rolled off, so that no cue can turn into a ringing one. */
const SFX_CUTOFF = 2600, MUSIC_CUTOFF = 1800;
/** How much of each bus goes through the soft room echo. */
const SFX_ECHO = 0.22, MUSIC_ECHO = 0.4, ECHO_SECONDS = 1.8;

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bedGain: GainNode | null = null;
  private lastPlayed = new Map<string, number>();
  private level: number;

  constructor() {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    this.level = Number.isFinite(saved) && localStorage.getItem(STORAGE_KEY) !== null ? Math.min(1, Math.max(0, saved)) : 0.6;
    // Browsers only allow audio after a user gesture.
    const unlock = (): void => {
      this.start();
      // A phone may take the first touch for a scroll and keep the sound locked, so this goes on until it runs.
      if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume();
      if (this.ctx?.state !== 'running') return;
      removeEventListener('pointerdown', unlock);
      removeEventListener('pointerup', unlock);
      removeEventListener('keydown', unlock);
    };
    addEventListener('pointerdown', unlock);
    addEventListener('pointerup', unlock);
    // Coming back from a call or another app leaves it suspended.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.ctx) void this.ctx.resume(); });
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
      limiter.threshold.value = -16;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.01;
      limiter.release.value = 0.3;
      master.connect(limiter).connect(ctx.destination);
      const echo = ctx.createConvolver();
      echo.buffer = this.roomEcho(ctx);
      echo.connect(master);
      this.sfxBus = this.bus(ctx, master, echo, 1, SFX_CUTOFF, SFX_ECHO);
      this.musicBus = this.bus(ctx, master, echo, 0.55, MUSIC_CUTOFF, MUSIC_ECHO);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
      this.bedGain = this.startBed(ctx, buffer, this.sfxBus);
      this.ctx = ctx;
      this.master = master;
      console.info('audio.ready', { sampleRate: ctx.sampleRate });
    } catch (err) {
      console.warn('audio.unavailable', String(err));
    }
  }

  private bus(ctx: AudioContext, master: AudioNode, echo: AudioNode, level: number, cutoff: number, wet: number): GainNode {
    const input = ctx.createGain(), soft = ctx.createBiquadFilter(), send = ctx.createGain();
    input.gain.value = level;
    soft.type = 'lowpass';
    soft.frequency.value = cutoff;
    soft.Q.value = 0.5;
    send.gain.value = wet;
    input.connect(soft).connect(master);
    soft.connect(send).connect(echo);
    return input;
  }

  /** A small dark room: noise that dies away and loses its brightness on the way. */
  private roomEcho(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * ECHO_SECONDS), buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < length; i++) {
        const left = 1 - i / length;
        low += (Math.random() * 2 - 1 - low) * (0.08 + 0.25 * left);
        data[i] = low * left ** 3;
      }
    }
    return buffer;
  }

  /** The murmur of a far battle, silent until `murmur` lifts it. */
  private startBed(ctx: AudioContext, noise: AudioBuffer, to: AudioNode): GainNode {
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noise;
    src.loop = true;
    low.type = 'lowpass';
    low.frequency.value = 320;
    low.Q.value = 0.4;
    gain.gain.value = 0;
    src.connect(low).connect(gain).connect(to);
    src.start();
    return gain;
  }

  /** Lifts the battle murmur to `gain`; it sinks back by itself when nothing lifts it again. */
  murmur(gain: number): void {
    if (!this.ctx || !this.bedGain) return;
    const now = this.ctx.currentTime, g = this.bedGain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(gain, now, 0.5);
    g.setTargetAtTime(0, now + 1, 1.2);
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
    const out = this.envelope(o.gain, o.attack ?? 0.012, o.duration, at, o.music);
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
    const out = this.envelope(o.gain, o.attack ?? 0.015, o.duration, at, o.music);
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
