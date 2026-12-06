import { LipSyncController } from '../audio/LipSyncController';
import type { AppSettings } from '../types/vtuber';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface VoiceCallbacks {
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onError?: (message: string) => void;
}

export class VoicePipeline {
  private lipSync: LipSyncController;
  private callbacks: VoiceCallbacks;
  private recognition: SpeechRecognitionLike | null = null;
  private isListening = false;
  private isSpeaking = false;
  private vadDesired = false;
  private pttActive = false;
  private lastLang = 'en-US';
  private speechKeepAliveTimer: number | null = null;
  private abortController: AbortController | null = null;

  constructor(lipSync: LipSyncController, callbacks: VoiceCallbacks = {}) {
    this.lipSync = lipSync;
    this.callbacks = callbacks;
  }

  public isSttSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return [];
    }
    return window.speechSynthesis.getVoices();
  }

  public setVadEnabled(enabled: boolean, lang: string): void {
    this.vadDesired = enabled;
    this.lastLang = lang;
    if (enabled && !this.isSpeaking && !this.pttActive) {
      this.startRecognition(lang, true);
    } else if (!enabled && !this.pttActive) {
      this.stopRecognition();
    }
  }

  public startPushToTalk(lang: string): void {
    this.lastLang = lang;
    this.pttActive = true;
    this.stopSpeaking();
    this.startRecognition(lang, true);
  }

  public stopPushToTalk(): void {
    this.pttActive = false;
    if (!this.vadDesired) {
      this.stopRecognition();
    }
  }

  private startRecognition(lang: string, continuous: boolean): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onError?.('SpeechRecognition is not supported in this browser (try Chrome or Edge).');
      return;
    }

    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = true;

    rec.onstart = () => {
      this.isListening = true;
      this.callbacks.onListeningChange?.(true);
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }
      if (interim.trim()) {
        this.callbacks.onInterimTranscript?.(interim.trim());
      }
      if (finalChunk.trim()) {
        this.callbacks.onInterimTranscript?.('');
        this.callbacks.onFinalTranscript?.(finalChunk.trim());
      }
    };

    rec.onerror = (event) => {
      const errCode = event.error ?? 'unknown';
      if (errCode !== 'no-speech' && errCode !== 'aborted') {
        this.callbacks.onError?.(`Microphone STT error: ${errCode}`);
      }
    };

    rec.onend = () => {
      this.isListening = false;
      this.callbacks.onListeningChange?.(false);
      // Auto-restart in VAD hands-free mode when not speaking
      if ((this.vadDesired || this.pttActive) && !this.isSpeaking) {
        window.setTimeout(() => {
          if ((this.vadDesired || this.pttActive) && !this.isSpeaking && !this.isListening) {
            this.startRecognition(this.lastLang, true);
          }
        }, 250);
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      // Already started
    }
  }

  private stopRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    this.isListening = false;
    this.callbacks.onListeningChange?.(false);
    this.callbacks.onInterimTranscript?.('');
  }

  public stopSpeaking(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.speechKeepAliveTimer !== null) {
      clearInterval(this.speechKeepAliveTimer);
      this.speechKeepAliveTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.lipSync.stopAudioPlayback();
    this.lipSync.stopProceduralSpeech();
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
    }
    if (this.vadDesired && !this.isListening && !this.pttActive) {
      this.startRecognition(this.lastLang, true);
    }
  }

  public async speak(text: string, settings: AppSettings): Promise<void> {
    if (!settings.ttsEnabled || !text.trim()) return;

    this.stopSpeaking();
    // Pause STT while speaking so the VTuber doesn't pick up her own TTS audio
    if (this.isListening) {
      this.stopRecognition();
    }

    this.isSpeaking = true;
    this.callbacks.onSpeakingChange?.(true);

    try {
      if (settings.ttsProvider === 'openai' && settings.openaiApiKey.trim()) {
        await this.speakWithOpenAI(text, settings);
      } else if (
        settings.ttsProvider === 'elevenlabs' &&
        settings.elevenlabsApiKey.trim() &&
        settings.elevenlabsVoiceId.trim()
      ) {
        await this.speakWithElevenLabs(text, settings);
      } else {
        await this.speakWithBrowser(text, settings);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS playback failed';
      if (msg !== 'AbortError' && !msg.includes('aborted')) {
        this.callbacks.onError?.(`${msg} — falling back to browser speech.`);
        try {
          await this.speakWithBrowser(text, settings);
        } catch {
          // Ignore fallback failure
        }
      }
    } finally {
      this.lipSync.stopProceduralSpeech();
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange?.(false);
      if (this.vadDesired && !this.pttActive) {
        this.startRecognition(this.lastLang, true);
      }
    }
  }

  private async speakWithOpenAI(text: string, settings: AppSettings): Promise<void> {
    const controller = new AbortController();
    this.abortController = controller;

    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.openaiApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice: settings.openaiTtsVoice || 'nova',
        input: text,
        speed: settings.speechRate || 1.0,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`OpenAI TTS error (${res.status})`);
    }
    const buffer = await res.arrayBuffer();
    if (controller.signal.aborted) return;
    await this.lipSync.playAudioData(buffer);
  }

  private async speakWithElevenLabs(text: string, settings: AppSettings): Promise<void> {
    const controller = new AbortController();
    this.abortController = controller;

    const voiceId = settings.elevenlabsVoiceId.trim();
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': settings.elevenlabsApiKey.trim(),
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
          },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      throw new Error(`ElevenLabs TTS error (${res.status})`);
    }
    const buffer = await res.arrayBuffer();
    if (controller.signal.aborted) return;
    await this.lipSync.playAudioData(buffer);
  }

  private speakWithBrowser(text: string, settings: AppSettings): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = settings.speechRate || 1.05;
      utterance.pitch = settings.speechPitch || 1.15;

      const voices = synth.getVoices();
      if (settings.browserVoiceName) {
        const chosen = voices.find((v) => v.name === settings.browserVoiceName);
        if (chosen) utterance.voice = chosen;
      } else if (voices.length > 0) {
        const preferred =
          voices.find(
            (v) =>
              v.lang.startsWith(settings.sttLang.slice(0, 2)) &&
              /aria|jenny|zira|nanami|haruka|kyoko|xiaoxiao|natural|female/i.test(v.name)
          ) ?? voices.find((v) => v.lang.startsWith(settings.sttLang.slice(0, 2)));
        if (preferred) utterance.voice = preferred;
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.speechKeepAliveTimer !== null) {
          clearInterval(this.speechKeepAliveTimer);
          this.speechKeepAliveTimer = null;
        }
        this.lipSync.stopProceduralSpeech();
        resolve();
      };

      utterance.onstart = () => {
        this.lipSync.startProceduralSpeech();
      };
      utterance.onboundary = () => {
        this.lipSync.triggerSpeechSyllable();
      };
      utterance.onend = finish;
      utterance.onerror = finish;

      // Keep Chrome speechSynthesis alive on longer replies
      this.speechKeepAliveTimer = window.setInterval(() => {
        if (synth.speaking && !synth.paused) {
          synth.pause();
          synth.resume();
        }
      }, 10000);

      synth.speak(utterance);
      // Safety start in case onstart lags
      this.lipSync.startProceduralSpeech();
    });
  }

  public destroy(): void {
    this.stopSpeaking();
    this.stopRecognition();
  }
}
