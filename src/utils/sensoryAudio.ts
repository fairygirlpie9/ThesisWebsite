import type { TypologyId } from '../data/siteData';

interface VenueTuning {
  rootHz: number;
  fifthHz: number;
  airCutoffHz: number;
  pingNotes: number[];
  pulseRateHz: number;
}

const VENUE_TUNING: Record<TypologyId, VenueTuning> = {
  museum: {
    rootHz: 110, // A2 warm gallery resonance
    fifthHz: 164.81, // E3
    airCutoffHz: 480,
    pingNotes: [440, 523.25, 659.25, 783.99],
    pulseRateHz: 0.14,
  },
  zoo: {
    rootHz: 146.83, // D3 open airy tone
    fifthHz: 220, // A3
    airCutoffHz: 920,
    pingNotes: [587.33, 659.25, 880, 987.77],
    pulseRateHz: 0.22,
  },
  concourse: {
    rootHz: 82.41, // E2 low civic hum
    fifthHz: 123.47, // B2
    airCutoffHz: 340,
    pingNotes: [246.94, 329.63, 392, 493.88],
    pulseRateHz: 0.35,
  },
};

/**
 * Lightweight procedural Web Audio engine for the sensory sandbox.
 * Generates zero-asset ambient soundscapes per venue plus short tactile micro-thumps.
 */
export class SensoryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private airGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private pingTimer: number | null = null;
  private enabled = false;
  private currentTypology: TypologyId = 'museum';
  private currentSoundNorm = 0.35;
  private currentPlaying = true;
  private currentSoundOn = true;

  public start(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Warm harmonic drone bed
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 320;
      droneFilter.Q.value = 0.9;
      this.droneFilter = droneFilter;

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.09;
      droneFilter.connect(droneGain);
      droneGain.connect(master);
      this.droneGain = droneGain;

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.detune.value = 4;

      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.35;
      oscA.connect(droneFilter);
      oscB.connect(oscBGain);
      oscBGain.connect(droneFilter);
      oscA.start();
      oscB.start();
      this.droneOscA = oscA;
      this.droneOscB = oscB;

      // Subtle filtered air / park breeze noise
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + white * 0.04;
        data[i] = b0 * 3.5;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 480;
      airFilter.Q.value = 0.6;
      this.airFilter = airFilter;

      const airGain = ctx.createGain();
      airGain.gain.value = 0.08;
      noiseSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(master);
      noiseSrc.start();
      this.noiseSource = noiseSrc;

      // Gentle breathing LFO modulating drone cutoff
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(droneFilter.frequency);
      lfo.start();
      this.lfo = lfo;
      this.lfoGain = lfoGain;

      this.schedulePing();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    this.applyState();
  }

  public stop(): void {
    this.enabled = false;
    this.applyState();
  }

  public update(params: {
    typologyId: TypologyId;
    soundLevel: number;
    showSound: boolean;
    isPlaying: boolean;
  }): void {
    this.currentTypology = params.typologyId;
    this.currentSoundNorm = Math.max(0, Math.min(1, (params.soundLevel - 30) / 60));
    this.currentSoundOn = params.showSound;
    this.currentPlaying = params.isPlaying;
    this.applyState();
  }

  private applyState(): void {
    if (!this.ctx || !this.masterGain || !this.droneOscA || !this.droneOscB) return;
    const now = this.ctx.currentTime;
    const tuning = VENUE_TUNING[this.currentTypology];

    this.droneOscA.frequency.setTargetAtTime(tuning.rootHz, now, 0.25);
    this.droneOscB.frequency.setTargetAtTime(tuning.fifthHz, now, 0.25);

    if (this.droneFilter) {
      const targetCutoff = 180 + this.currentSoundNorm * (tuning.airCutoffHz * 1.1);
      this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.22);
    }
    if (this.airFilter) {
      this.airFilter.frequency.setTargetAtTime(
        tuning.airCutoffHz * (0.65 + this.currentSoundNorm * 0.8),
        now,
        0.25
      );
    }
    if (this.lfo) {
      this.lfo.frequency.setTargetAtTime(
        tuning.pulseRateHz + this.currentSoundNorm * 0.14,
        now,
        0.3
      );
    }
    if (this.airGain) {
      this.airGain.gain.setTargetAtTime(0.03 + this.currentSoundNorm * 0.14, now, 0.2);
    }
    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(0.05 + this.currentSoundNorm * 0.13, now, 0.2);
    }

    const activeGain =
      this.enabled && this.currentSoundOn && this.currentPlaying
        ? 0.08 + this.currentSoundNorm * 0.42
        : 0.0001;
    this.masterGain.gain.setTargetAtTime(activeGain, now, 0.18);
  }

  private schedulePing(): void {
    if (this.pingTimer !== null) window.clearTimeout(this.pingTimer);
    const delayMs = 2400 + Math.random() * 2600 - this.currentSoundNorm * 900;
    this.pingTimer = window.setTimeout(() => {
      if (
        this.ctx &&
        this.masterGain &&
        this.enabled &&
        this.currentSoundOn &&
        this.currentPlaying &&
        this.ctx.state === 'running'
      ) {
        const notes = VENUE_TUNING[this.currentTypology].pingNotes;
        const freq = notes[Math.floor(Math.random() * notes.length)];
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.06 + this.currentSoundNorm * 0.07, now + 0.04);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.0);
      }
      this.schedulePing();
    }, Math.max(900, delayMs));
  }

  /**
   * Plays a crisp, low-frequency micro-thump when audio is on so desktop/iOS users
   * get tactile-feeling feedback alongside mobile vibration.
   */
  public triggerHapticThump(intensity01: number): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const clamped = Math.max(0.15, Math.min(1, intensity01));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72 + clamped * 28, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.055);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11 * clamped, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(env);
    env.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public dispose(): void {
    this.enabled = false;
    if (this.pingTimer !== null) {
      window.clearTimeout(this.pingTimer);
      this.pingTimer = null;
    }
    try {
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      this.noiseSource?.stop();
      this.lfo?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore audio shutdown races
    }
    this.ctx = null;
    this.masterGain = null;
  }
}
