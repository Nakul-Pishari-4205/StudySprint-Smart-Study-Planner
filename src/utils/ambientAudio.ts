import { AmbientSoundType } from '../types/study';

export interface AmbientSoundMeta {
  id: AmbientSoundType;
  label: string;
  description: string;
}

export const AMBIENT_SOUND_OPTIONS: AmbientSoundMeta[] = [
  {
    id: 'rain',
    label: 'Rain',
    description: 'Gentle steady rainfall to mask sharp distractions',
  },
  {
    id: 'cafe',
    label: 'Cafe',
    description: 'Warm ambient coffee-shop room murmur',
  },
  {
    id: 'white',
    label: 'White Noise',
    description: 'Smooth studio noise for sustained deep focus',
  },
  {
    id: 'forest',
    label: 'Forest',
    description: 'Soft breeze through leaves with distant woodland calm',
  },
  {
    id: 'fireplace',
    label: 'Fireplace',
    description: 'Cozy hearth warmth with gentle wood crackles',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Slow rolling coastal waves for deep concentration',
  },
];

interface ActiveNodes {
  stop: () => void;
}

/**
 * Self-contained Web Audio API ambient sound synthesizer for Rain, Cafe, White Noise,
 * Forest, Fireplace, and Ocean Waves. Works completely offline with smooth gain fading.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeGraph: ActiveNodes | null = null;
  private currentSound: AmbientSoundType | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private createStereoNoiseBuffer(
    ctx: AudioContext,
    durationSeconds: number,
    pink: boolean
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSeconds);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (!pink) {
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else {
        // Paul Kellet pink-noise approximation for natural warm ambient texture
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          const out = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          b6 = white * 0.115926;
          data[i] = Math.max(-1, Math.min(1, out * 0.11));
        }
      }

      // Crossfade last 200ms into start so looping is seamless
      const fadeSamples = Math.min(Math.floor(sampleRate * 0.2), length / 4);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const tailIdx = length - fadeSamples + i;
        data[i] = data[i] * t + data[tailIdx] * (1 - t);
      }
    }

    return buffer;
  }

  private createCrackleBuffer(
    ctx: AudioContext,
    durationSeconds: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSeconds);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let idx = Math.floor(Math.random() * 2400);
      while (idx < length) {
        const amp = 0.25 + Math.random() * 0.55;
        const burstLen = Math.floor(8 + Math.random() * 26);
        for (let j = 0; j < burstLen && idx + j < length; j++) {
          const decay = Math.exp(-j / (burstLen * 0.32));
          data[idx + j] = (Math.random() * 2 - 1) * amp * decay;
        }
        idx += Math.floor(sampleRate * (0.04 + Math.random() * 0.32));
      }
    }
    return buffer;
  }

  private buildSoundGraph(
    ctx: AudioContext,
    destination: AudioNode,
    sound: AmbientSoundType
  ): ActiveNodes {
    const cleanups: Array<() => void> = [];

    if (sound === 'white') {
      const src = ctx.createBufferSource();
      src.buffer = this.createStereoNoiseBuffer(ctx, 5, false);
      src.loop = true;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 90;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 5400;
      lowpass.Q.value = 0.5;

      const trim = ctx.createGain();
      trim.gain.value = 0.24;

      src.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(trim);
      trim.connect(destination);
      src.start();

      cleanups.push(() => {
        try {
          src.stop();
          src.disconnect();
          highpass.disconnect();
          lowpass.disconnect();
          trim.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    } else if (sound === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createStereoNoiseBuffer(ctx, 6, true);
      src.loop = true;

      const bodyLowpass = ctx.createBiquadFilter();
      bodyLowpass.type = 'lowpass';
      bodyLowpass.frequency.value = 1450;
      bodyLowpass.Q.value = 0.6;

      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.68;

      const dropletBand = ctx.createBiquadFilter();
      dropletBand.type = 'bandpass';
      dropletBand.frequency.value = 2850;
      dropletBand.Q.value = 0.9;

      const dropletGain = ctx.createGain();
      dropletGain.gain.value = 0.22;

      const swellOsc = ctx.createOscillator();
      swellOsc.type = 'sine';
      swellOsc.frequency.value = 0.14;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 0.08;
      swellOsc.connect(swellDepth);
      swellDepth.connect(dropletGain.gain);

      src.connect(bodyLowpass);
      bodyLowpass.connect(bodyGain);
      bodyGain.connect(destination);

      src.connect(dropletBand);
      dropletBand.connect(dropletGain);
      dropletGain.connect(destination);

      src.start();
      swellOsc.start();

      cleanups.push(() => {
        try {
          src.stop();
          swellOsc.stop();
          src.disconnect();
          swellOsc.disconnect();
          swellDepth.disconnect();
          bodyLowpass.disconnect();
          bodyGain.disconnect();
          dropletBand.disconnect();
          dropletGain.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    } else if (sound === 'cafe') {
      const src = ctx.createBufferSource();
      src.buffer = this.createStereoNoiseBuffer(ctx, 7, true);
      src.loop = true;

      const roomLowpass = ctx.createBiquadFilter();
      roomLowpass.type = 'lowpass';
      roomLowpass.frequency.value = 460;
      roomLowpass.Q.value = 0.7;

      const roomGain = ctx.createGain();
      roomGain.gain.value = 0.62;

      const murmurBandA = ctx.createBiquadFilter();
      murmurBandA.type = 'bandpass';
      murmurBandA.frequency.value = 680;
      murmurBandA.Q.value = 1.6;
      const murmurGainA = ctx.createGain();
      murmurGainA.gain.value = 0.34;

      const lfoA = ctx.createOscillator();
      lfoA.type = 'sine';
      lfoA.frequency.value = 0.27;
      const lfoDepthA = ctx.createGain();
      lfoDepthA.gain.value = 0.16;
      lfoA.connect(lfoDepthA);
      lfoDepthA.connect(murmurGainA.gain);

      const murmurBandB = ctx.createBiquadFilter();
      murmurBandB.type = 'bandpass';
      murmurBandB.frequency.value = 1220;
      murmurBandB.Q.value = 2.0;
      const murmurGainB = ctx.createGain();
      murmurGainB.gain.value = 0.18;

      const lfoB = ctx.createOscillator();
      lfoB.type = 'triangle';
      lfoB.frequency.value = 0.41;
      const lfoDepthB = ctx.createGain();
      lfoDepthB.gain.value = 0.1;
      lfoB.connect(lfoDepthB);
      lfoDepthB.connect(murmurGainB.gain);

      src.connect(roomLowpass);
      roomLowpass.connect(roomGain);
      roomGain.connect(destination);

      src.connect(murmurBandA);
      murmurBandA.connect(murmurGainA);
      murmurGainA.connect(destination);

      src.connect(murmurBandB);
      murmurBandB.connect(murmurGainB);
      murmurGainB.connect(destination);

      src.start();
      lfoA.start();
      lfoB.start();

      cleanups.push(() => {
        try {
          src.stop();
          lfoA.stop();
          lfoB.stop();
          src.disconnect();
          lfoA.disconnect();
          lfoB.disconnect();
          lfoDepthA.disconnect();
          lfoDepthB.disconnect();
          roomLowpass.disconnect();
          roomGain.disconnect();
          murmurBandA.disconnect();
          murmurGainA.disconnect();
          murmurBandB.disconnect();
          murmurGainB.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    } else if (sound === 'forest') {
      // Soft wind through foliage with slow swaying canopy filter + gentle distant chirps
      const src = ctx.createBufferSource();
      src.buffer = this.createStereoNoiseBuffer(ctx, 7, true);
      src.loop = true;

      const canopyFilter = ctx.createBiquadFilter();
      canopyFilter.type = 'bandpass';
      canopyFilter.frequency.value = 780;
      canopyFilter.Q.value = 0.75;

      const breezeOsc = ctx.createOscillator();
      breezeOsc.type = 'sine';
      breezeOsc.frequency.value = 0.11;
      const breezeSweep = ctx.createGain();
      breezeSweep.gain.value = 260;
      breezeOsc.connect(breezeSweep);
      breezeSweep.connect(canopyFilter.frequency);

      const canopyGain = ctx.createGain();
      canopyGain.gain.value = 0.42;

      const breezeGainMod = ctx.createGain();
      breezeGainMod.gain.value = 0.14;
      breezeOsc.connect(breezeGainMod);
      breezeGainMod.connect(canopyGain.gain);

      const bedLowpass = ctx.createBiquadFilter();
      bedLowpass.type = 'lowpass';
      bedLowpass.frequency.value = 340;
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.32;

      src.connect(canopyFilter);
      canopyFilter.connect(canopyGain);
      canopyGain.connect(destination);

      src.connect(bedLowpass);
      bedLowpass.connect(bedGain);
      bedGain.connect(destination);

      src.start();
      breezeOsc.start();

      // Subtle periodic distant woodland bird chirp
      const chirpInterval = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const baseFreq = 2100 + Math.random() * 900;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(
          baseFreq * (1.16 + Math.random() * 0.14),
          now + 0.08
        );
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.025, now + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(env);
        env.connect(destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }, 3600);

      cleanups.push(() => {
        window.clearInterval(chirpInterval);
        try {
          src.stop();
          breezeOsc.stop();
          src.disconnect();
          breezeOsc.disconnect();
          breezeSweep.disconnect();
          breezeGainMod.disconnect();
          canopyFilter.disconnect();
          canopyGain.disconnect();
          bedLowpass.disconnect();
          bedGain.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    } else if (sound === 'fireplace') {
      // Deep cozy ember rumble + crackling wood bursts
      const emberSrc = ctx.createBufferSource();
      emberSrc.buffer = this.createStereoNoiseBuffer(ctx, 6, true);
      emberSrc.loop = true;

      const emberLowpass = ctx.createBiquadFilter();
      emberLowpass.type = 'lowpass';
      emberLowpass.frequency.value = 240;
      emberLowpass.Q.value = 0.8;

      const emberGain = ctx.createGain();
      emberGain.gain.value = 0.78;

      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = this.createCrackleBuffer(ctx, 6);
      crackleSrc.loop = true;

      const crackleBand = ctx.createBiquadFilter();
      crackleBand.type = 'bandpass';
      crackleBand.frequency.value = 2200;
      crackleBand.Q.value = 0.7;

      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.34;

      emberSrc.connect(emberLowpass);
      emberLowpass.connect(emberGain);
      emberGain.connect(destination);

      crackleSrc.connect(crackleBand);
      crackleBand.connect(crackleGain);
      crackleGain.connect(destination);

      emberSrc.start();
      crackleSrc.start();

      cleanups.push(() => {
        try {
          emberSrc.stop();
          crackleSrc.stop();
          emberSrc.disconnect();
          crackleSrc.disconnect();
          emberLowpass.disconnect();
          emberGain.disconnect();
          crackleBand.disconnect();
          crackleGain.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    } else {
      // Ocean waves: rhythmic rolling surf cycle (~9s per swell)
      const src = ctx.createBufferSource();
      src.buffer = this.createStereoNoiseBuffer(ctx, 7, true);
      src.loop = true;

      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 540;
      surfFilter.Q.value = 0.65;

      const surfGain = ctx.createGain();
      surfGain.gain.value = 0.44;

      const waveOsc = ctx.createOscillator();
      waveOsc.type = 'sine';
      waveOsc.frequency.value = 0.11;

      const filterMod = ctx.createGain();
      filterMod.gain.value = 340;
      waveOsc.connect(filterMod);
      filterMod.connect(surfFilter.frequency);

      const gainMod = ctx.createGain();
      gainMod.gain.value = 0.28;
      waveOsc.connect(gainMod);
      gainMod.connect(surfGain.gain);

      src.connect(surfFilter);
      surfFilter.connect(surfGain);
      surfGain.connect(destination);

      src.start();
      waveOsc.start();

      cleanups.push(() => {
        try {
          src.stop();
          waveOsc.stop();
          src.disconnect();
          waveOsc.disconnect();
          filterMod.disconnect();
          gainMod.disconnect();
          surfFilter.disconnect();
          surfGain.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
    }

    return {
      stop: () => {
        cleanups.forEach((fn) => fn());
      },
    };
  }

  private mixerNodes: Map<
    AmbientSoundType,
    { graph: ActiveNodes; gain: GainNode }
  > = new Map();

  public syncMixer(
    channels: Record<AmbientSoundType, number>,
    isPlaying: boolean,
    masterVolume: number
  ): void {
    const safeMaster = Math.max(0, Math.min(1, masterVolume));
    if (!isPlaying) {
      if (this.ctx && this.masterGain && this.ctx.state !== 'closed') {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.05);
      }
      if (this.mixerNodes.size > 0) {
        const entries = Array.from(this.mixerNodes.values());
        this.mixerNodes.clear();
        window.setTimeout(() => {
          entries.forEach(({ graph, gain }) => {
            graph.stop();
            try {
              gain.disconnect();
            } catch {
              // ignore
            }
          });
        }, 180);
      }
      return;
    }

    // Stop any legacy single-channel graph when switching to mixer
    if (this.activeGraph) {
      this.activeGraph.stop();
      this.activeGraph = null;
      this.currentSound = null;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(safeMaster * 0.9, now, 0.08);

    const allSounds: AmbientSoundType[] = [
      'rain',
      'cafe',
      'white',
      'forest',
      'fireplace',
      'ocean',
    ];
    for (const s of allSounds) {
      const vol = Math.max(0, Math.min(1, channels[s] ?? 0));
      const existing = this.mixerNodes.get(s);
      if (vol <= 0.01) {
        if (existing) {
          existing.gain.gain.setTargetAtTime(0, now, 0.05);
          this.mixerNodes.delete(s);
          window.setTimeout(() => {
            existing.graph.stop();
            try {
              existing.gain.disconnect();
            } catch {
              // ignore
            }
          }, 160);
        }
        continue;
      }
      if (!existing) {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.connect(this.masterGain);
        const graph = this.buildSoundGraph(ctx, gain, s);
        gain.gain.setTargetAtTime(vol, now, 0.08);
        this.mixerNodes.set(s, { graph, gain });
      } else {
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setTargetAtTime(vol, now, 0.08);
      }
    }
  }

  public sync(sound: AmbientSoundType, isPlaying: boolean, volume: number): void {
    const safeVol = Math.max(0, Math.min(1, volume));

    // Clean up mixer nodes if using single-sound sync
    if (this.mixerNodes.size > 0) {
      const entries = Array.from(this.mixerNodes.values());
      this.mixerNodes.clear();
      entries.forEach(({ graph, gain }) => {
        graph.stop();
        try {
          gain.disconnect();
        } catch {
          // ignore
        }
      });
    }

    if (!isPlaying) {
      if (this.ctx && this.masterGain && this.ctx.state !== 'closed') {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.05);
      }
      if (this.activeGraph) {
        const graph = this.activeGraph;
        this.activeGraph = null;
        this.currentSound = null;
        window.setTimeout(() => graph.stop(), 180);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (!this.activeGraph || this.currentSound !== sound) {
      if (this.activeGraph) {
        this.activeGraph.stop();
        this.activeGraph = null;
      }
      this.activeGraph = this.buildSoundGraph(ctx, this.masterGain, sound);
      this.currentSound = sound;
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(safeVol * 0.9, now, 0.08);
  }

  public dispose(): void {
    if (this.mixerNodes.size > 0) {
      this.mixerNodes.forEach(({ graph, gain }) => {
        graph.stop();
        try {
          gain.disconnect();
        } catch {
          // ignore
        }
      });
      this.mixerNodes.clear();
    }
    if (this.activeGraph) {
      this.activeGraph.stop();
      this.activeGraph = null;
    }
    this.currentSound = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

export const ambientAudioEngine = new AmbientAudioEngine();
