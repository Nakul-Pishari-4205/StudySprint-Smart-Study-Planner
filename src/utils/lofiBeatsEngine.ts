export type LofiTrackId =
  | 'midnight-rhodes'
  | 'rainy-campus'
  | 'tokyo-sunset'
  | 'dawn-library';

export interface LofiTrackMeta {
  id: LofiTrackId;
  title: string;
  vibe: string;
  bpm: number;
  keyLabel: string;
  swingMs: number;
  chordColorFreq: number;
  chords: number[][];
  bassline: number[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  chordHits: number[];
}

export const LOFI_TRACKS: LofiTrackMeta[] = [
  {
    id: 'midnight-rhodes',
    title: 'Midnight Rhodes',
    vibe: 'Late-Night Study',
    bpm: 74,
    keyLabel: 'Fmaj7',
    swingMs: 18,
    chordColorFreq: 1650,
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
    bassline: [87.31, 82.41, 73.42, 65.41],
    kickSteps: [0, 7, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    chordHits: [0, 10],
  },
  {
    id: 'rainy-campus',
    title: 'Rainy Campus',
    vibe: 'Soft Felt Keys',
    bpm: 68,
    keyLabel: 'Am9',
    swingMs: 15,
    chordColorFreq: 1450,
    // Am9 -> Fmaj7 -> Dm9 -> Em7
    chords: [
      [220.0, 261.63, 329.63, 392.0, 493.88],
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
    ],
    bassline: [110.0, 87.31, 73.42, 82.41],
    kickSteps: [0, 6, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    chordHits: [0, 12],
  },
  {
    id: 'tokyo-sunset',
    title: 'Tokyo Sunset',
    vibe: 'Warm Tape Groove',
    bpm: 82,
    keyLabel: 'Cmaj7',
    swingMs: 20,
    chordColorFreq: 1850,
    // Cmaj7 -> Bm7 -> Em9 -> D6
    chords: [
      [196.0, 246.94, 261.63, 329.63],
      [185.0, 220.0, 246.94, 293.66],
      [164.81, 196.0, 246.94, 293.66, 369.99],
      [146.83, 220.0, 246.94, 293.66],
    ],
    bassline: [65.41, 61.74, 82.41, 73.42],
    kickSteps: [0, 3, 8, 11],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    chordHits: [0, 6, 11],
  },
  {
    id: 'dawn-library',
    title: 'Dawn Library',
    vibe: 'Minimal Deep Focus',
    bpm: 62,
    keyLabel: 'Dmaj9',
    swingMs: 12,
    chordColorFreq: 1350,
    // Dmaj9 -> Bm7 -> Gmaj7 -> A6
    chords: [
      [146.83, 220.0, 277.18, 329.63],
      [123.47, 185.0, 220.0, 293.66],
      [196.0, 246.94, 293.66, 369.99],
      [220.0, 277.18, 329.63, 369.99],
    ],
    bassline: [73.42, 61.74, 98.0, 110.0],
    kickSteps: [0, 8],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    chordHits: [0],
  },
];

export function getLofiTrack(trackId: LofiTrackId): LofiTrackMeta {
  return LOFI_TRACKS.find((t) => t.id === trackId) ?? LOFI_TRACKS[0];
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  return ctor ?? null;
}

function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(2, frameCount, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const crackle = Math.random() < 0.0005 ? (Math.random() * 2 - 1) * 0.25 : 0;
      data[i] = Math.max(-1, Math.min(1, last * 1.4 + crackle));
    }
  }
  return buffer;
}

function createShortWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

type StepListener = (stepIndex: number, barIndex: number) => void;

class LofiBeatsEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tapeLowpass: BiquadFilterNode | null = null;
  private vinylNode: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;
  private vinylBuffer: AudioBuffer | null = null;
  private drumNoiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private trackId: LofiTrackId = 'midnight-rhodes';
  private volume = 0.45;

  private schedulerTimerId: number | null = null;
  private stepTimeouts: Set<number> = new Set();
  private nextNoteTime = 0;
  private currentStep = 0;
  private currentBar = 0;

  private stepListeners: Set<StepListener> = new Set();

  public subscribeStep(listener: StepListener): () => void {
    this.stepListeners.add(listener);
    return () => {
      this.stepListeners.delete(listener);
    };
  }

  private notifyStep(step: number, bar: number) {
    this.stepListeners.forEach((cb) => {
      try {
        cb(step, bar);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  private ensureContext(): boolean {
    if (this.ctx) return true;
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const tapeLowpass = ctx.createBiquadFilter();
    tapeLowpass.type = 'lowpass';
    tapeLowpass.frequency.value = getLofiTrack(this.trackId).chordColorFreq + 550;
    tapeLowpass.Q.value = 0.65;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.25;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    tapeLowpass.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.tapeLowpass = tapeLowpass;
    this.masterGain = masterGain;
    this.vinylBuffer = createNoiseBuffer(ctx, 4);
    this.drumNoiseBuffer = createShortWhiteNoiseBuffer(ctx);
    return true;
  }

  private startVinylBed() {
    if (!this.ctx || !this.tapeLowpass || !this.vinylBuffer) return;
    this.stopVinylBed();

    const src = this.ctx.createBufferSource();
    src.buffer = this.vinylBuffer;
    src.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1100;
    bandpass.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.tapeLowpass);
    src.start();

    this.vinylNode = src;
    this.vinylGain = gain;
  }

  private stopVinylBed() {
    if (this.vinylNode) {
      try {
        this.vinylNode.stop();
        this.vinylNode.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.vinylNode = null;
    }
    if (this.vinylGain) {
      try {
        this.vinylGain.disconnect();
      } catch {
        // Ignore
      }
      this.vinylGain = null;
    }
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.tapeLowpass) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    filter.type = 'lowpass';
    filter.frequency.value = 240;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.55, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.tapeLowpass);

    osc.start(time);
    osc.stop(time + 0.3);
  }

  private triggerSnare(time: number) {
    if (!this.ctx || !this.tapeLowpass || !this.drumNoiseBuffer) return;
    const ctx = this.ctx;

    const noise = ctx.createBufferSource();
    noise.buffer = this.drumNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1250;
    filter.Q.value = 1.05;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, time);
    noiseGain.gain.linearRampToValueAtTime(0.18, time + 0.008);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.tapeLowpass);

    noise.start(time);
    noise.stop(time + 0.17);

    // Subtle body thump
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(170, time);
    body.frequency.exponentialRampToValueAtTime(118, time + 0.07);
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(0.09, time + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
    body.connect(bodyGain);
    bodyGain.connect(this.tapeLowpass);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHat(time: number, accent = false) {
    if (!this.ctx || !this.tapeLowpass || !this.drumNoiseBuffer) return;
    const ctx = this.ctx;

    const noise = ctx.createBufferSource();
    noise.buffer = this.drumNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6400;

    const gain = ctx.createGain();
    const peak = accent ? 0.055 : 0.03;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.tapeLowpass);

    noise.start(time);
    noise.stop(time + 0.06);
  }

  private triggerChord(
    time: number,
    freqs: number[],
    durationSec: number,
    colorFreq: number,
    velocity = 1
  ) {
    if (!this.ctx || !this.tapeLowpass) return;
    const ctx = this.ctx;

    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(colorFreq, time);
    chordFilter.frequency.exponentialRampToValueAtTime(
      Math.max(650, colorFreq * 0.55),
      time + durationSec
    );

    const chordGain = ctx.createGain();
    const perNotePeak = (0.14 * velocity) / Math.max(2, freqs.length * 0.55);
    chordGain.gain.setValueAtTime(0.0001, time);
    chordGain.gain.linearRampToValueAtTime(perNotePeak, time + 0.035);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    chordFilter.connect(chordGain);
    chordGain.connect(this.tapeLowpass);

    freqs.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sine';
      oscB.type = 'triangle';

      // Slight organic detune and micro-strum
      const strumOffset = idx * 0.012;
      oscA.frequency.setValueAtTime(freq, time + strumOffset);
      oscA.detune.setValueAtTime(-4, time + strumOffset);

      oscB.frequency.setValueAtTime(freq, time + strumOffset);
      oscB.detune.setValueAtTime(5, time + strumOffset);

      const mixB = ctx.createGain();
      mixB.gain.value = 0.22;

      oscA.connect(chordFilter);
      oscB.connect(mixB);
      mixB.connect(chordFilter);

      oscA.start(time + strumOffset);
      oscB.start(time + strumOffset);
      oscA.stop(time + durationSec + 0.05);
      oscB.stop(time + durationSec + 0.05);
    });
  }

  private triggerBass(time: number, freq: number, durationSec: number) {
    if (!this.ctx || !this.tapeLowpass) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.value = 230;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.26, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.tapeLowpass);

    osc.start(time);
    osc.stop(time + durationSec + 0.04);
  }

  private scheduleStep(step: number, bar: number, scheduledTime: number) {
    if (!this.ctx) return;
    const track = getLofiTrack(this.trackId);
    const stepDurationSec = 60 / track.bpm / 4;
    const swingOffset = step % 2 === 1 ? track.swingMs / 1000 : 0;
    const playTime = scheduledTime + swingOffset;

    if (track.kickSteps.includes(step)) {
      this.triggerKick(playTime);
    }
    if (track.snareSteps.includes(step)) {
      this.triggerSnare(playTime);
    }
    if (track.hatSteps.includes(step)) {
      this.triggerHat(playTime, step % 4 === 2);
    }

    const chord = track.chords[bar % track.chords.length];
    if (track.chordHits.includes(step)) {
      const isMainHit = step === 0;
      const dur = isMainHit
        ? stepDurationSec * 9.5
        : stepDurationSec * 4.5;
      this.triggerChord(
        playTime,
        chord,
        dur,
        track.chordColorFreq,
        isMainHit ? 1 : 0.62
      );
    }

    const bassRoot = track.bassline[bar % track.bassline.length];
    if (step === 0) {
      this.triggerBass(playTime, bassRoot, stepDurationSec * 8);
    } else if (step === 10) {
      this.triggerBass(playTime, bassRoot * 1.498, stepDurationSec * 4);
    }

    const delayMs = Math.max(0, (playTime - this.ctx.currentTime) * 1000);
    const timeoutId = window.setTimeout(() => {
      this.stepTimeouts.delete(timeoutId);
      if (this.isPlaying) {
        this.notifyStep(step, bar);
      }
    }, delayMs);
    this.stepTimeouts.add(timeoutId);
  }

  private schedulerTick = () => {
    if (!this.isPlaying || !this.ctx) return;
    const track = getLofiTrack(this.trackId);
    const stepDurationSec = 60 / track.bpm / 4;
    const scheduleAheadSec = 0.12;

    while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadSec) {
      this.scheduleStep(this.currentStep, this.currentBar, this.nextNoteTime);
      this.nextNoteTime += stepDurationSec;
      this.currentStep += 1;
      if (this.currentStep >= 16) {
        this.currentStep = 0;
        this.currentBar = (this.currentBar + 1) % track.chords.length;
      }
    }
  };

  public async play(trackId: LofiTrackId, volume: number): Promise<boolean> {
    this.trackId = trackId;
    this.volume = Math.max(0, Math.min(1, volume));

    if (!this.ensureContext() || !this.ctx || !this.masterGain) {
      return false;
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }

    if (this.tapeLowpass) {
      this.tapeLowpass.frequency.setTargetAtTime(
        getLofiTrack(trackId).chordColorFreq + 550,
        this.ctx.currentTime,
        0.08
      );
    }

    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(
      Math.max(0.0001, this.volume * 0.85),
      this.ctx.currentTime,
      0.08
    );

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.currentStep = 0;
      this.currentBar = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.04;
      this.startVinylBed();
      this.schedulerTimerId = window.setInterval(this.schedulerTick, 25);
      this.schedulerTick();
    }

    return true;
  }

  public setTrack(trackId: LofiTrackId) {
    this.trackId = trackId;
    this.currentStep = 0;
    this.currentBar = 0;
    if (this.ctx && this.tapeLowpass) {
      this.tapeLowpass.frequency.setTargetAtTime(
        getLofiTrack(trackId).chordColorFreq + 550,
        this.ctx.currentTime,
        0.08
      );
    }
    if (this.ctx && this.isPlaying) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }
  }

  public setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.0001, this.volume * 0.85),
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public stop() {
    this.isPlaying = false;

    if (this.schedulerTimerId !== null) {
      window.clearInterval(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }

    this.stepTimeouts.forEach((id) => window.clearTimeout(id));
    this.stepTimeouts.clear();

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }

    this.stopVinylBed();
  }
}

export const lofiBeatsEngine = new LofiBeatsEngine();
