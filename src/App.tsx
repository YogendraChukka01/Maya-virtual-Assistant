import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { DEFAULT_PERSONA_PROMPT, VTuberAIClient } from './ai/aiClient';
import { LipSyncController } from './audio/LipSyncController';
import { ChatVoiceDock } from './components/ChatVoiceDock';
import {
  CommandPalette,
  type CommandPaletteAction,
} from './components/CommandPalette';
import { ExpressionInspectorDrawer } from './components/ExpressionInspectorDrawer';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { TopMenuBar } from './components/TopMenuBar';
import { Live2DStage, type ActiveExpressionState } from './live2d/Live2DStage';
import {
  loadCustomExpressionLabels,
  parseLive2DModelManifest,
  saveCustomExpressionLabels,
} from './live2d/modelParser';
import type {
  AppSettings,
  BackdropTheme,
  CameraCommand,
  ChatMessage,
  LiveTelemetry,
  ParsedModelManifest,
  StudioProfile,
} from './types/vtuber';
import { VoicePipeline } from './voice/VoicePipeline';

const SETTINGS_STORAGE_KEY = 'maya_vtuber_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: 'demo',
  geminiApiKey: '',
  geminiModel: 'gemini-4-hydrogen',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  anthropicApiKey: '',
  anthropicModel: 'claude-sonnet-4-20250514',
  personaPrompt: DEFAULT_PERSONA_PROMPT,

  ttsProvider: 'browser',
  ttsEnabled: true,
  browserVoiceName: '',
  speechRate: 1.05,
  speechPitch: 1.15,
  openaiTtsVoice: 'nova',
  elevenlabsApiKey: '',
  elevenlabsVoiceId: '',
  sttLang: 'en-US',
  vadEnabled: false,

  downscale4k: false,
  idleMotionEnabled: true,
  autoBlinkEnabled: true,
  cursorTrackingEnabled: true,
  physicsEnabled: true,
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function App() {
  const [manifest, setManifest] = useState<ParsedModelManifest | null>(null);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [backdrop, setBackdrop] = useState<BackdropTheme>('studio-dark');

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [chatVisible, setChatVisible] = useState(true);
  const [telemetryVisible, setTelemetryVisible] = useState(true);
  const [cleanObsMode, setCleanObsMode] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('ai');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const cmdSeqRef = useRef(0);

  const [activeExpressions, setActiveExpressions] = useState<ActiveExpressionState>({});
  const [previewIntensity, setPreviewIntensity] = useState(1.0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micTestActive, setMicTestActive] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [modelError, setModelError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    fps: 60,
    mouthOpenY: 0,
    mouthForm: 0,
    eyeOpen: 1,
    angleX: 0,
    angleY: 0,
    rmsVolume: 0,
    textureSizeLabel: '8192px Native',
    zoom: 1.0,
  });

  const lipSyncRef = useRef<LipSyncController | null>(null);
  if (!lipSyncRef.current) {
    lipSyncRef.current = new LipSyncController({ fftSize: 256 });
  }
  const lipSync = lipSyncRef.current;

  const aiClientRef = useRef<VTuberAIClient | null>(null);
  if (!aiClientRef.current) {
    aiClientRef.current = new VTuberAIClient();
  }
  const aiClient = aiClientRef.current;

  const voiceRef = useRef<VoicePipeline | null>(null);
  const spacePttHeldRef = useRef(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const manifestRef = useRef(manifest);
  manifestRef.current = manifest;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const issueCameraCommand = useCallback(
    (type: CameraCommand['type'], targetZoom?: number, panYRatio?: number) => {
      cmdSeqRef.current += 1;
      setCameraCommand({
        id: cmdSeqRef.current,
        type,
        zoom: targetZoom,
        panYRatio,
      });
    },
    []
  );

  // Parse maya.model3.json & maya.cdi3.json at startup
  useEffect(() => {
    let active = true;
    parseLive2DModelManifest()
      .then((parsed) => {
        if (active) setManifest(parsed);
      })
      .catch((err) => {
        if (active) {
          setModelError(
            err instanceof Error ? err.message : 'Failed to parse model manifest'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Trigger an AI-selected expression cleanly
  const applyEmotionFromAI = useCallback(
    (code: string, intensity: number) => {
      const exprList = manifestRef.current?.expressions ?? [];
      const targetDef = exprList.find((e) => e.code === code);

      if (code === 'x' || code === 'xx') {
        lipSync.setEmotionMouthBias(0.45 * intensity);
      } else if (code === 'ku' || code === 'sq' || code === 'h') {
        lipSync.setEmotionMouthBias(-0.35 * intensity);
      } else {
        lipSync.setEmotionMouthBias(0.1);
      }

      setActiveExpressions((prev) => {
        const next: ActiveExpressionState = { ...prev };
        for (const def of exprList) {
          if (def.category === 'emotion' || def.category === 'pose') {
            next[def.code] = 0;
          }
        }
        if (code !== 'neutral' && targetDef) {
          next[code] = intensity;
        }
        return next;
      });
    },
    [lipSync]
  );

  // Send message to AI + route expression + speak TTS
  const handleSendMessage = useCallback(
    async (userText: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: userText,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      try {
        const exprs = manifestRef.current?.expressions ?? [];
        const response = await aiClient.sendMessage(
          userText,
          messagesRef.current,
          exprs,
          settingsRef.current
        );

        const matchedDef = exprs.find((e) => e.code === response.expression);
        applyEmotionFromAI(response.expression, response.intensity);

        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: response.reply,
          expression: response.expression,
          expressionLabel:
            matchedDef?.customLabel ??
            (response.expression === 'neutral' ? 'Neutral' : undefined),
          intensity: response.intensity,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, botMsg]);

        if (settingsRef.current.ttsEnabled && voiceRef.current) {
          await voiceRef.current.speak(response.reply, settingsRef.current);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI request failed';
        setMessages((prev) => [
          ...prev,
          {
            id: `s-${Date.now()}`,
            role: 'system',
            text: msg,
            timestamp: Date.now(),
          },
        ]);
      } finally {
        setIsThinking(false);
      }
    },
    [aiClient, applyEmotionFromAI]
  );

  const handleSendRef = useRef(handleSendMessage);
  handleSendRef.current = handleSendMessage;

  // Initialize VoicePipeline & speech synthesis voices
  useEffect(() => {
    const pipeline = new VoicePipeline(lipSync, {
      onInterimTranscript: (t) => setInterimTranscript(t),
      onFinalTranscript: (t) => {
        void handleSendRef.current(t);
      },
      onListeningChange: (val) => setIsListening(val),
      onSpeakingChange: (val) => setIsSpeaking(val),
      onError: (msg) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            role: 'system',
            text: msg,
            timestamp: Date.now(),
          },
        ]);
      },
    });
    voiceRef.current = pipeline;

    const refreshVoices = () => {
      setAvailableVoices(pipeline.getAvailableVoices());
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      }
      pipeline.destroy();
      voiceRef.current = null;
      lipSync.destroy();
    };
  }, [lipSync]);

  // Sync VAD toggle to VoicePipeline
  useEffect(() => {
    voiceRef.current?.setVadEnabled(settings.vadEnabled, settings.sttLang);
  }, [settings.vadEnabled, settings.sttLang]);

  const handleToggleExpression = useCallback(
    (code: string) => {
      const exprList = manifest?.expressions ?? [];
      const clicked = exprList.find((e) => e.code === code);

      setActiveExpressions((prev) => {
        const currentlyActive = (prev[code] ?? 0) > 0.01;
        const next: ActiveExpressionState = { ...prev };

        if (!currentlyActive) {
          if (code === 'x') next.xx = 0;
          if (code === 'xx') next.x = 0;
          if (code === 'zs1') next.zs2 = 0;
          if (code === 'zs2') next.zs1 = 0;
          if (clicked?.category === 'emotion') {
            if (code === 'x' || code === 'xx') {
              lipSync.setEmotionMouthBias(0.45 * previewIntensity);
            } else if (code === 'ku' || code === 'sq' || code === 'h') {
              lipSync.setEmotionMouthBias(-0.35 * previewIntensity);
            }
          }
          next[code] = previewIntensity;
        } else {
          next[code] = 0;
          if (clicked?.category === 'emotion') {
            lipSync.setEmotionMouthBias(0);
          }
        }
        return next;
      });
    },
    [manifest, previewIntensity, lipSync]
  );

  const handleResetExpressions = useCallback(() => {
    setActiveExpressions({});
    lipSync.setEmotionMouthBias(0);
  }, [lipSync]);

  const handleUpdateExpressionLabel = useCallback((code: string, newLabel: string) => {
    setManifest((prev) => {
      if (!prev) return prev;
      const updated = prev.expressions.map((e) =>
        e.code === code ? { ...e, customLabel: newLabel } : e
      );
      const labelMap: Record<string, string> = {};
      for (const e of updated) {
        if (e.customLabel !== e.defaultLabel) {
          labelMap[e.code] = e.customLabel;
        }
      }
      saveCustomExpressionLabels(labelMap);
      return { ...prev, expressions: updated };
    });
  }, []);

  const handleToggleMicTest = useCallback(async () => {
    if (micTestActive) {
      lipSync.stopMicTest();
      setMicTestActive(false);
    } else {
      try {
        await lipSync.startMicTest();
        setMicTestActive(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Microphone permission denied';
        setMessages((prev) => [
          ...prev,
          { id: `mic-${Date.now()}`, role: 'system', text: msg, timestamp: Date.now() },
        ]);
      }
    }
  }, [micTestActive, lipSync]);

  const handleSkipSpeaking = useCallback(() => {
    voiceRef.current?.stopSpeaking();
    lipSync.stopAudioPlayback();
    lipSync.stopProceduralSpeech();
  }, [lipSync]);

  const handleClearChat = useCallback(() => {
    setMessages([]);
    aiClient.resetSession();
  }, [aiClient]);

  const handleOpenSettings = useCallback((tab: SettingsTab = 'ai') => {
    setSettingsInitialTab(tab);
    setSettingsOpen(true);
  }, []);

  const handleExportProfile = useCallback(() => {
    const profile: StudioProfile = {
      version: 1,
      exportedAt: new Date().toISOString(),
      backdrop,
      previewIntensity,
      customExpressionLabels: loadCustomExpressionLabels(),
      settings: {
        aiProvider: settings.aiProvider,
        geminiModel: settings.geminiModel,
        openaiModel: settings.openaiModel,
        anthropicModel: settings.anthropicModel,
        personaPrompt: settings.personaPrompt,
        ttsProvider: settings.ttsProvider,
        ttsEnabled: settings.ttsEnabled,
        browserVoiceName: settings.browserVoiceName,
        speechRate: settings.speechRate,
        speechPitch: settings.speechPitch,
        openaiTtsVoice: settings.openaiTtsVoice,
        sttLang: settings.sttLang,
        vadEnabled: settings.vadEnabled,
        downscale4k: settings.downscale4k,
        idleMotionEnabled: settings.idleMotionEnabled,
        autoBlinkEnabled: settings.autoBlinkEnabled,
        cursorTrackingEnabled: settings.cursorTrackingEnabled,
        physicsEnabled: settings.physicsEnabled,
      },
    };
    const blob = new Blob([JSON.stringify(profile, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maya-studio-profile.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [backdrop, previewIntensity, settings]);

  const handleImportProfile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<StudioProfile>;
        if (parsed.backdrop) setBackdrop(parsed.backdrop);
        if (typeof parsed.previewIntensity === 'number') {
          setPreviewIntensity(Math.max(0.1, Math.min(1, parsed.previewIntensity)));
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          updateSettings(parsed.settings);
        }
        if (
          parsed.customExpressionLabels &&
          typeof parsed.customExpressionLabels === 'object'
        ) {
          saveCustomExpressionLabels(parsed.customExpressionLabels);
          setManifest((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              expressions: prev.expressions.map((e) => ({
                ...e,
                customLabel:
                  parsed.customExpressionLabels?.[e.code] || e.defaultLabel,
              })),
            };
          });
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Invalid studio profile JSON';
        setMessages((prev) => [
          ...prev,
          { id: `prof-${Date.now()}`, role: 'system', text: msg, timestamp: Date.now() },
        ]);
      }
    },
    [updateSettings]
  );

  // Global keyboard shortcuts with strict non-conflict input/modal guards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      // Ctrl/Cmd modifier shortcuts
      if (mod) {
        const k = e.key.toLowerCase();
        if (k === 'k') {
          e.preventDefault();
          setCommandPaletteOpen((o) => !o);
          return;
        }
        if (k === ',') {
          e.preventDefault();
          handleOpenSettings('ai');
          return;
        }
        if (e.key === '1') {
          e.preventDefault();
          setChatVisible((v) => !v);
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          setInspectorOpen((v) => !v);
          return;
        }
        if (k === 'm') {
          e.preventDefault();
          updateSettings({ vadEnabled: !settingsRef.current.vadEnabled });
          return;
        }
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (isSpeaking) {
          handleSkipSpeaking();
          return;
        }
      }

      // Ignore all single-key shortcuts inside editable fields or open modals/palette
      if (
        isEditableElement(e.target) ||
        commandPaletteOpen ||
        settingsOpen ||
        mod ||
        e.altKey
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && !spacePttHeldRef.current) {
          spacePttHeldRef.current = true;
          voiceRef.current?.startPushToTalk(settingsRef.current.sttLang);
        }
        return;
      }

      const keyUpper = e.key.toUpperCase();
      if (keyUpper === 'H') {
        setCleanObsMode((o) => !o);
        return;
      }
      if (keyUpper === 'M') {
        updateSettings({ ttsEnabled: !settingsRef.current.ttsEnabled });
        return;
      }
      if (e.key === '+' || e.key === '=') {
        issueCameraCommand('zoomIn');
        return;
      }
      if (e.key === '-') {
        issueCameraCommand('zoomOut');
        return;
      }
      if (e.key === '0') {
        handleResetExpressions();
        return;
      }

      const match = manifest?.expressions.find((ex) => ex.hotkey === keyUpper);
      if (match) {
        handleToggleExpression(match.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spacePttHeldRef.current) {
        spacePttHeldRef.current = false;
        voiceRef.current?.stopPushToTalk();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    manifest,
    commandPaletteOpen,
    settingsOpen,
    isSpeaking,
    handleOpenSettings,
    handleSkipSpeaking,
    handleResetExpressions,
    handleToggleExpression,
    issueCameraCommand,
    updateSettings,
  ]);

  // Indexed Command Palette Actions
  const commandActions = useMemo<CommandPaletteAction[]>(() => {
    const expressions = manifest?.expressions ?? [];
    return [
      // Studio
      {
        id: 'ai-demo',
        category: 'Studio',
        label: 'AI Provider: Demo Witch (Offline)',
        active: settings.aiProvider === 'demo',
        onExecute: () => updateSettings({ aiProvider: 'demo' }),
      },
      {
        id: 'ai-gemini',
        category: 'Studio',
        label: 'AI Provider: Google Gemini',
        active: settings.aiProvider === 'gemini',
        onExecute: () => updateSettings({ aiProvider: 'gemini' }),
      },
      {
        id: 'ai-openai',
        category: 'Studio',
        label: 'AI Provider: OpenAI',
        active: settings.aiProvider === 'openai',
        onExecute: () => updateSettings({ aiProvider: 'openai' }),
      },
      {
        id: 'ai-anthropic',
        category: 'Studio',
        label: 'AI Provider: Anthropic Claude',
        active: settings.aiProvider === 'anthropic',
        onExecute: () => updateSettings({ aiProvider: 'anthropic' }),
      },
      {
        id: 'studio-config',
        category: 'Studio',
        label: 'Open Studio Configuration',
        shortcut: 'Ctrl+,',
        keywords: 'settings api key persona voice',
        onExecute: () => handleOpenSettings('ai'),
      },
      {
        id: 'export-profile',
        category: 'Studio',
        label: 'Export Studio Profile (.json)',
        onExecute: handleExportProfile,
      },
      // View
      {
        id: 'bg-studio',
        category: 'View',
        label: 'Backdrop: Studio Dark',
        active: backdrop === 'studio-dark',
        onExecute: () => setBackdrop('studio-dark'),
      },
      {
        id: 'bg-cozy',
        category: 'View',
        label: 'Backdrop: Cozy Room',
        active: backdrop === 'cozy-room',
        onExecute: () => setBackdrop('cozy-room'),
      },
      {
        id: 'bg-chroma',
        category: 'View',
        label: 'Backdrop: Chroma Green (#00FF00)',
        active: backdrop === 'chroma-green',
        onExecute: () => setBackdrop('chroma-green'),
      },
      {
        id: 'toggle-chat',
        category: 'View',
        label: chatVisible ? 'Hide Conversation & Voice Dock' : 'Show Conversation & Voice Dock',
        shortcut: 'Ctrl+1',
        active: chatVisible,
        onExecute: () => setChatVisible((v) => !v),
      },
      {
        id: 'toggle-inspector',
        category: 'View',
        label: inspectorOpen ? 'Close Expression Inspector' : 'Open Expression Inspector',
        shortcut: 'Ctrl+2',
        active: inspectorOpen,
        onExecute: () => setInspectorOpen((v) => !v),
      },
      {
        id: 'toggle-telemetry',
        category: 'View',
        label: 'Toggle Live Telemetry Strip',
        active: telemetryVisible,
        onExecute: () => setTelemetryVisible((v) => !v),
      },
      {
        id: 'toggle-obs',
        category: 'View',
        label: 'Toggle OBS Clean Mode (Hide All UI)',
        shortcut: 'H',
        active: cleanObsMode,
        onExecute: () => setCleanObsMode((v) => !v),
      },
      // Camera
      {
        id: 'cam-reset',
        category: 'Camera',
        label: 'Reset Camera (1.0x Centered)',
        onExecute: () => issueCameraCommand('reset'),
      },
      {
        id: 'cam-full',
        category: 'Camera',
        label: 'Framing Preset: Full Body (0.65x)',
        onExecute: () => issueCameraCommand('preset', 0.65, 0),
      },
      {
        id: 'cam-waist',
        category: 'Camera',
        label: 'Framing Preset: Waist Up (1.0x)',
        onExecute: () => issueCameraCommand('preset', 1.0, 0),
      },
      {
        id: 'cam-face',
        category: 'Camera',
        label: 'Framing Preset: Face Close-Up (1.8x)',
        onExecute: () => issueCameraCommand('preset', 1.8, 0.25),
      },
      {
        id: 'cam-in',
        category: 'Camera',
        label: 'Camera Zoom In (+15%)',
        shortcut: '+',
        onExecute: () => issueCameraCommand('zoomIn'),
      },
      {
        id: 'cam-out',
        category: 'Camera',
        label: 'Camera Zoom Out (-15%)',
        shortcut: '-',
        onExecute: () => issueCameraCommand('zoomOut'),
      },
      {
        id: 'cam-track',
        category: 'Camera',
        label: 'Toggle Cursor Eye & Head Tracking',
        active: settings.cursorTrackingEnabled,
        onExecute: () =>
          updateSettings({ cursorTrackingEnabled: !settings.cursorTrackingEnabled }),
      },
      // Expressions
      {
        id: 'expr-reset',
        category: 'Expressions',
        label: 'Reset All Expressions',
        shortcut: '0',
        onExecute: handleResetExpressions,
      },
      ...expressions.map((expr) => ({
        id: `expr-${expr.code}`,
        category: 'Expressions' as const,
        label: `Toggle ${expr.customLabel} (${expr.code})`,
        keywords: `${expr.code} ${expr.nativeName ?? ''} ${expr.category}`,
        shortcut: expr.hotkey,
        active: (activeExpressions[expr.code] ?? 0) > 0.01,
        onExecute: () => handleToggleExpression(expr.code),
      })),
      // Voice & Chat
      {
        id: 'voice-vad',
        category: 'Voice & Chat',
        label: 'Toggle Hands-Free VAD Listening',
        shortcut: 'Ctrl+M',
        active: settings.vadEnabled,
        onExecute: () => updateSettings({ vadEnabled: !settings.vadEnabled }),
      },
      {
        id: 'voice-micsync',
        category: 'Voice & Chat',
        label: 'Toggle Mic Lip-Sync Test Mode',
        active: micTestActive,
        onExecute: () => void handleToggleMicTest(),
      },
      {
        id: 'voice-mute',
        category: 'Voice & Chat',
        label: settings.ttsEnabled ? 'Mute TTS Voice' : 'Unmute TTS Voice',
        shortcut: 'M',
        active: !settings.ttsEnabled,
        onExecute: () => updateSettings({ ttsEnabled: !settings.ttsEnabled }),
      },
      {
        id: 'voice-skip',
        category: 'Voice & Chat',
        label: 'Skip / Interrupt Current Speech',
        shortcut: 'Esc',
        onExecute: handleSkipSpeaking,
      },
      {
        id: 'chat-clear',
        category: 'Voice & Chat',
        label: 'Clear Chat & Reset Session',
        onExecute: handleClearChat,
      },
      // Model & Physics
      {
        id: 'tex-8k',
        category: 'Model & Physics',
        label: 'Textures: 8192px Native (Full 8K)',
        active: !settings.downscale4k,
        onExecute: () => updateSettings({ downscale4k: false }),
      },
      {
        id: 'tex-4k',
        category: 'Model & Physics',
        label: 'Textures: 4096px Safe (Low-VRAM)',
        active: settings.downscale4k,
        onExecute: () => updateSettings({ downscale4k: true }),
      },
      {
        id: 'phys-toggle',
        category: 'Model & Physics',
        label: 'Toggle Cubism Physics',
        active: settings.physicsEnabled,
        onExecute: () => updateSettings({ physicsEnabled: !settings.physicsEnabled }),
      },
      {
        id: 'idle-toggle',
        category: 'Model & Physics',
        label: 'Toggle Idle Motion Loop (Scene1)',
        active: settings.idleMotionEnabled,
        onExecute: () =>
          updateSettings({ idleMotionEnabled: !settings.idleMotionEnabled }),
      },
      {
        id: 'blink-toggle',
        category: 'Model & Physics',
        label: 'Toggle Procedural Auto-Blinking',
        active: settings.autoBlinkEnabled,
        onExecute: () =>
          updateSettings({ autoBlinkEnabled: !settings.autoBlinkEnabled }),
      },
      {
        id: 'perf-settings',
        category: 'Model & Physics',
        label: 'Open 8K & Physics Settings',
        onExecute: () => handleOpenSettings('performance'),
      },
    ];
  }, [
    manifest,
    settings,
    backdrop,
    chatVisible,
    inspectorOpen,
    telemetryVisible,
    cleanObsMode,
    activeExpressions,
    micTestActive,
    updateSettings,
    handleOpenSettings,
    handleExportProfile,
    issueCameraCommand,
    handleResetExpressions,
    handleToggleExpression,
    handleToggleMicTest,
    handleSkipSpeaking,
    handleClearChat,
  ]);

  const aiProviderLabel =
    settings.aiProvider === 'demo'
      ? 'Demo Witch'
      : settings.aiProvider === 'gemini'
      ? settings.geminiModel
      : settings.aiProvider === 'openai'
      ? settings.openaiModel
      : settings.anthropicModel;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0f0f10]">
      {/* Full-bleed Interactive Live2D Canvas */}
      <Live2DStage
        manifest={manifest}
        backdrop={backdrop}
        downscale4k={settings.downscale4k}
        idleMotionEnabled={settings.idleMotionEnabled}
        autoBlinkEnabled={settings.autoBlinkEnabled}
        cursorTrackingEnabled={settings.cursorTrackingEnabled}
        physicsEnabled={settings.physicsEnabled}
        activeExpressions={activeExpressions}
        lipSyncController={lipSync}
        cameraCommand={cameraCommand}
        onZoomChange={setZoom}
        onTelemetry={setTelemetry}
        onModelError={(err) => setModelError(err)}
        onModelReady={() => setModelError(null)}
      />

      {/* Model Error Toast */}
      {modelError && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 max-w-md rounded-xl border border-[#e5484d]/40 bg-[#19191b] px-4 py-2.5 text-xs text-[#ededed]">
          {modelError}
        </div>
      )}

      {/* Top Studio Menu Bar */}
      {!cleanObsMode && (
        <TopMenuBar
          settings={settings}
          backdrop={backdrop}
          chatVisible={chatVisible}
          inspectorOpen={inspectorOpen}
          telemetryVisible={telemetryVisible}
          isListening={isListening}
          isSpeaking={isSpeaking}
          micTestActive={micTestActive}
          previewIntensity={previewIntensity}
          expressions={manifest?.expressions ?? []}
          activeExpressions={activeExpressions}
          telemetry={telemetry}
          zoom={zoom}
          onUpdateSettings={updateSettings}
          onSetBackdrop={setBackdrop}
          onToggleChatVisible={() => setChatVisible((v) => !v)}
          onToggleInspector={() => setInspectorOpen((v) => !v)}
          onToggleTelemetryVisible={() => setTelemetryVisible((v) => !v)}
          onToggleObsCleanMode={() => setCleanObsMode(true)}
          onOpenSettings={handleOpenSettings}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onExportProfile={handleExportProfile}
          onImportProfile={(file) => void handleImportProfile(file)}
          onCameraReset={() => issueCameraCommand('reset')}
          onCameraPreset={(z, panYRatio) =>
            issueCameraCommand('preset', z, panYRatio)
          }
          onCameraZoomIn={() => issueCameraCommand('zoomIn')}
          onCameraZoomOut={() => issueCameraCommand('zoomOut')}
          onToggleExpression={handleToggleExpression}
          onResetExpressions={handleResetExpressions}
          onSetPreviewIntensity={setPreviewIntensity}
          onTogglePushToTalk={() => {
            if (isListening && !settings.vadEnabled) {
              voiceRef.current?.stopPushToTalk();
            } else {
              voiceRef.current?.startPushToTalk(settings.sttLang);
            }
          }}
          onToggleVad={() => updateSettings({ vadEnabled: !settings.vadEnabled })}
          onToggleMicTest={() => void handleToggleMicTest()}
          onToggleTts={() => updateSettings({ ttsEnabled: !settings.ttsEnabled })}
          onSkipSpeaking={handleSkipSpeaking}
          onClearChat={handleClearChat}
        />
      )}

      {/* Subtle Show HUD Pill in OBS Clean Mode */}
      {cleanObsMode && (
        <button
          type="button"
          onClick={() => setCleanObsMode(false)}
          title="Show Studio HUD [H]"
          className="fixed top-4 right-4 z-40 h-8 flex items-center gap-1.5 rounded-lg border border-[#ededed]/10 bg-[#19191b] px-3 text-xs text-[#ededed] transition-opacity duration-150 opacity-30 hover:opacity-100"
        >
          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Show HUD</span>
        </button>
      )}

      {/* Unified Right-Hand Docked Sidebar */}
      {!cleanObsMode && (
        <div className="fixed top-auto md:top-12 right-4 bottom-4 max-md:max-h-[48vh] z-30 w-96 max-w-[calc(100vw-2rem)] flex flex-col gap-3 pointer-events-none">
          <ExpressionInspectorDrawer
            isOpen={inspectorOpen}
            onClose={() => setInspectorOpen(false)}
            manifest={manifest}
            activeExpressions={activeExpressions}
            previewIntensity={previewIntensity}
            onPreviewIntensityChange={setPreviewIntensity}
            onToggleExpression={handleToggleExpression}
            onResetAll={handleResetExpressions}
            onUpdateLabel={handleUpdateExpressionLabel}
            telemetry={telemetry}
          />

          <ChatVoiceDock
            isVisible={chatVisible}
            messages={messages}
            isThinking={isThinking}
            isListening={isListening}
            isSpeaking={isSpeaking}
            interimTranscript={interimTranscript}
            vadEnabled={settings.vadEnabled}
            micTestActive={micTestActive}
            ttsEnabled={settings.ttsEnabled}
            rmsVolume={telemetry.rmsVolume}
            aiProviderLabel={aiProviderLabel}
            onSendMessage={handleSendMessage}
            onStartPtt={() => voiceRef.current?.startPushToTalk(settings.sttLang)}
            onStopPtt={() => voiceRef.current?.stopPushToTalk()}
            onToggleVad={() => updateSettings({ vadEnabled: !settings.vadEnabled })}
            onToggleMicTest={() => void handleToggleMicTest()}
            onToggleTts={() => updateSettings({ ttsEnabled: !settings.ttsEnabled })}
            onSkipSpeaking={handleSkipSpeaking}
            onClearChat={handleClearChat}
            onHideChat={() => setChatVisible(false)}
            onShowChat={() => setChatVisible(true)}
          />
        </div>
      )}

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={commandActions}
      />

      {/* Studio Configuration Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        initialTab={settingsInitialTab}
        settings={settings}
        onUpdateSettings={updateSettings}
        availableVoices={availableVoices}
      />
    </main>
  );
}

export default App;
