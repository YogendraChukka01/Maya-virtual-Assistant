export interface LipSyncSnapshot {
  mouthOpenY: number;
  mouthForm: number;
  rmsVolume: number;
  isActive: boolean;
  mode: 'idle' | 'audio' | 'mic' | 'speech-fallback';
}

export interface LipSyncConfig {
  fftSize?: number;
  noiseGate?: number;
  gain?: number;
  attackLerp?: number;
  releaseLerp?: number;
}

export interface CoreModelLike {
  setParameterValueById(id: string, value: number, weight?: number): void;
}

/**
 * Real-time Web Audio API lip-sync engine using AnalyserNode (fftSize = 256).
 * Extracts RMS amplitude and vocal frequency energy on every animation frame,
 * applies noise-gate + smoothing, and drives ParamMouthOpenY / ParamMouthForm.
 */
export class LipSyncController {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private elementSourceMap = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
  private activeAudioElement: HTMLAudioElement | null = null;
  private activeBufferSource: AudioBufferSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;

  private rafId: number | null = null;
  private mode: LipSyncSnapshot['mode'] = 'idle';
  private proceduralActive = false;
  private proceduralPulse = 0;
  private proceduralPhase = 0;

  private currentMouthOpen = 0;
  private currentMouthForm = 0;
  private currentRms = 0;
  private emotionMouthBias = 0;

  private noiseGate: number;
  private gain: number;
  private attackLerp: number;
  private releaseLerp: number;
  private fftSize: number;

  private listeners = new Set<(snapshot: LipSyncSnapshot) => void>();

  constructor(config: LipSyncConfig = {}) {
    this.fftSize = config.fftSize ?? 256;
    this.noiseGate = config.noiseGate ?? 0.022;
    this.gain = config.gain ?? 4.2;
    this.attackLerp = config.attackLerp ?? 0.45;
    this.releaseLerp = config.releaseLerp ?? 0.25;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = 0.4;
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    }
    return this.audioCtx;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    const tick = () => {
      this.updateFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public subscribe(listener: (snapshot: LipSyncSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setEmotionMouthBias(bias: number): void {
    this.emotionMouthBias = Math.max(-0.8, Math.min(0.8, bias));
  }

  public getSnapshot(): LipSyncSnapshot {
    return {
      mouthOpenY: this.currentMouthOpen,
      mouthForm: this.currentMouthForm,
      rmsVolume: this.currentRms,
      isActive: this.mode !== 'idle' || this.currentMouthOpen > 0.01,
      mode: this.mode,
    };
  }

  /**
   * Drives Live2D core model mouth parameters directly.
   * Called inside Cubism4InternalModel's `beforeModelUpdate` hook.
   */
  public applyToCoreModel(
    coreModel: CoreModelLike,
    hasMouthOpenY: boolean,
    hasMouthForm: boolean
  ): void {
    if (hasMouthOpenY) {
      coreModel.setParameterValueById('ParamMouthOpenY', this.currentMouthOpen);
    }
    if (hasMouthForm) {
      coreModel.setParameterValueById('ParamMouthForm', this.currentMouthForm);
    }
  }

  /**
   * Connects an HTMLAudioElement (e.g., streaming TTS) to the AnalyserNode.
   */
  public attachAudioElement(audio: HTMLAudioElement): void {
    const ctx = this.ensureAudioContext();
    if (!this.analyser) return;

    let source = this.elementSourceMap.get(audio);
    if (!source) {
      source = ctx.createMediaElementSource(audio);
      source.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.elementSourceMap.set(audio, source);
    }

    this.activeAudioElement = audio;
    this.mode = audio.paused ? 'idle' : 'audio';
    this.startLoop();

    const onPlay = () => {
      if (ctx.state === 'suspended') void ctx.resume();
      this.mode = 'audio';
    };
    const onStop = () => {
      if (this.activeAudioElement === audio) {
        this.mode = 'idle';
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onStop);
    audio.addEventListener('ended', onStop);
  }

  /**
   * Plays a decoded audio file/stream (OpenAI TTS / ElevenLabs TTS) through AnalyserNode.
   */
  public async playAudioData(arrayBuffer: ArrayBuffer): Promise<void> {
    this.stopAudioPlayback();
    const ctx = this.ensureAudioContext();
    if (!this.analyser) return;

    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.activeBufferSource = source;
    this.mode = 'audio';
    this.startLoop();

    await new Promise<void>((resolve) => {
      source.onended = () => {
        if (this.activeBufferSource === source) {
          this.activeBufferSource = null;
          if (!this.micStream && !this.proceduralActive) {
            this.mode = 'idle';
          }
        }
        resolve();
      };
      source.start(0);
    });
  }

  public stopAudioPlayback(): void {
    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.stop();
        this.activeBufferSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeBufferSource = null;
    }
    if (this.activeAudioElement) {
      this.activeAudioElement.pause();
      this.activeAudioElement.currentTime = 0;
    }
    if (!this.micStream && !this.proceduralActive) {
      this.mode = 'idle';
    }
  }

  /**
   * Enables live Microphone Lip-Sync Test Mode via Web Audio AnalyserNode.
   */
  public async startMicTest(): Promise<void> {
    if (this.micStream) return;
    const ctx = this.ensureAudioContext();
    if (!this.analyser) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.micStream = stream;
    this.micSource = ctx.createMediaStreamSource(stream);
    // Disconnect destination to prevent acoustic feedback during mic test
    try {
      this.analyser.disconnect(ctx.destination);
    } catch {
      // Not connected to destination
    }
    this.micSource.connect(this.analyser);
    this.mode = 'mic';
    this.startLoop();
  }

  public stopMicTest(): void {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // Ignore
      }
      this.micSource = null;
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }
    if (this.analyser && this.audioCtx) {
      try {
        this.analyser.connect(this.audioCtx.destination);
      } catch {
        // Ignore
      }
    }
    if (!this.activeBufferSource && !this.proceduralActive) {
      this.mode = 'idle';
    }
  }

  /**
   * Fallback lip-sync envelope for browser speechSynthesis (which does not expose Web Audio nodes).
   */
  public startProceduralSpeech(): void {
    this.proceduralActive = true;
    this.proceduralPulse = 0.85;
    this.mode = 'speech-fallback';
    this.startLoop();
  }

  public triggerSpeechSyllable(): void {
    if (this.proceduralActive) {
      this.proceduralPulse = 0.72 + Math.random() * 0.28;
    }
  }

  public stopProceduralSpeech(): void {
    this.proceduralActive = false;
    this.proceduralPulse = 0;
    if (!this.micStream && !this.activeBufferSource) {
      this.mode = 'idle';
    }
  }

  private updateFrame(): void {
    let targetOpen = 0;
    let targetForm = this.emotionMouthBias;
    let rms = 0;

    if (
      (this.mode === 'audio' || this.mode === 'mic') &&
      this.analyser &&
      this.timeData &&
      this.freqData
    ) {
      this.analyser.getByteTimeDomainData(this.timeData);
      this.analyser.getByteFrequencyData(this.freqData);

      // Compute RMS amplitude from time-domain waveform
      let sumSquares = 0;
      for (let i = 0; i < this.timeData.length; i++) {
        const normalized = (this.timeData[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      rms = Math.sqrt(sumSquares / this.timeData.length);

      // Compute vocal band energy (bins ~2 to ~28 cover ~340Hz-4800Hz at 44.1kHz, fftSize 256)
      let lowMidEnergy = 0;
      let highEnergy = 0;
      const binCount = this.freqData.length;
      const splitBin = Math.min(18, binCount);
      for (let i = 1; i < splitBin; i++) {
        lowMidEnergy += this.freqData[i] / 255;
      }
      for (let i = splitBin; i < Math.min(48, binCount); i++) {
        highEnergy += this.freqData[i] / 255;
      }
      const vocalEnergy = lowMidEnergy / Math.max(1, splitBin - 1);
      const brightEnergy = highEnergy / Math.max(1, Math.min(48, binCount) - splitBin);

      const combinedLevel = rms * 0.68 + vocalEnergy * 0.32;
      if (combinedLevel > this.noiseGate) {
        const gated = combinedLevel - this.noiseGate;
        targetOpen = Math.min(1, Math.pow(gated * this.gain, 0.85));
        // Subtle smile/width modulation on bright vowel formants
        targetForm = Math.max(
          -1,
          Math.min(1, this.emotionMouthBias + (brightEnergy - vocalEnergy * 0.5) * 0.55)
        );
      }
    } else if (this.mode === 'speech-fallback' && this.proceduralActive) {
      this.proceduralPhase += 0.32;
      const cadence =
        0.5 +
        0.35 * Math.sin(this.proceduralPhase) +
        0.15 * Math.sin(this.proceduralPhase * 2.3);
      this.proceduralPulse *= 0.93;
      const envelope = Math.max(0.28, this.proceduralPulse) * cadence;
      targetOpen = Math.max(0, Math.min(1, envelope));
      rms = targetOpen * 0.25;
      targetForm = this.emotionMouthBias + 0.15 * Math.sin(this.proceduralPhase * 0.7);
    }

    const lerpOpen = targetOpen > this.currentMouthOpen ? this.attackLerp : this.releaseLerp;
    this.currentMouthOpen += (targetOpen - this.currentMouthOpen) * lerpOpen;
    if (targetOpen === 0 && this.currentMouthOpen < 0.008) {
      this.currentMouthOpen = 0;
    }

    this.currentMouthForm += (targetForm - this.currentMouthForm) * 0.18;
    this.currentRms = rms;

    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  public destroy(): void {
    this.stopLoop();
    this.stopMicTest();
    this.stopAudioPlayback();
    this.stopProceduralSpeech();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.listeners.clear();
  }
}
