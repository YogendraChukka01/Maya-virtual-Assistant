export type BackdropTheme = 'studio-dark' | 'cozy-room' | 'chroma-green';

export type ExpressionCategory = 'emotion' | 'accessory' | 'pose';

export interface ExpressionParameterDef {
  Id: string;
  Value: number;
  Blend?: 'Add' | 'Multiply' | 'Overwrite';
}

export interface ExpressionDefinition {
  code: string;
  file: string;
  defaultLabel: string;
  customLabel: string;
  nativeName?: string;
  hotkey?: string;
  category: ExpressionCategory;
  parameters: ExpressionParameterDef[];
}

export interface ModelParameterInfo {
  id: string;
  name: string;
  groupId: string;
}

export interface ParsedModelManifest {
  modelUrl: string;
  basePath: string;
  modelName: string;
  model3Json: Record<string, unknown>;
  textures: string[];
  idleMotionFile: string | null;
  expressions: ExpressionDefinition[];
  parameters: ModelParameterInfo[];
  hasMouthOpenY: boolean;
  hasMouthForm: boolean;
  eyeBlinkIds: string[];
  lipSyncIds: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  expression?: string;
  expressionLabel?: string;
  intensity?: number;
  timestamp: number;
}

export type AIProvider = 'demo' | 'gemini' | 'openai' | 'anthropic';

export type TTSProvider = 'browser' | 'openai' | 'elevenlabs';

export interface AppSettings {
  // AI
  aiProvider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
  personaPrompt: string;

  // Voice & TTS
  ttsProvider: TTSProvider;
  ttsEnabled: boolean;
  browserVoiceName: string;
  speechRate: number;
  speechPitch: number;
  openaiTtsVoice: string;
  elevenlabsApiKey: string;
  elevenlabsVoiceId: string;
  sttLang: string;
  vadEnabled: boolean;

  // Live2D Performance & Behavior
  downscale4k: boolean;
  idleMotionEnabled: boolean;
  autoBlinkEnabled: boolean;
  cursorTrackingEnabled: boolean;
  physicsEnabled: boolean;
}

export interface LiveTelemetry {
  fps: number;
  mouthOpenY: number;
  mouthForm: number;
  eyeOpen: number;
  angleX: number;
  angleY: number;
  rmsVolume: number;
  textureSizeLabel: string;
  zoom: number;
}

export type CameraCommandType = 'reset' | 'zoomIn' | 'zoomOut' | 'preset';

export interface CameraCommand {
  id: number;
  type: CameraCommandType;
  zoom?: number;
  panYRatio?: number;
}

export interface StudioProfile {
  version: number;
  exportedAt: string;
  backdrop: BackdropTheme;
  previewIntensity: number;
  customExpressionLabels: Record<string, string>;
  settings: Pick<
    AppSettings,
    | 'aiProvider'
    | 'geminiModel'
    | 'openaiModel'
    | 'anthropicModel'
    | 'personaPrompt'
    | 'ttsProvider'
    | 'ttsEnabled'
    | 'browserVoiceName'
    | 'speechRate'
    | 'speechPitch'
    | 'openaiTtsVoice'
    | 'sttLang'
    | 'vadEnabled'
    | 'downscale4k'
    | 'idleMotionEnabled'
    | 'autoBlinkEnabled'
    | 'cursorTrackingEnabled'
    | 'physicsEnabled'
  >;
}

export interface AIEmotionResponse {
  reply: string;
  expression: string;
  intensity: number;
}
