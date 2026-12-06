import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  EyeOff,
  Menu,
  RotateCcw,
  Search,
  Smile,
  Upload,
  X,
} from 'lucide-react';
import type { ActiveExpressionState } from '../live2d/Live2DStage';
import type {
  AIProvider,
  AppSettings,
  BackdropTheme,
  ExpressionDefinition,
  LiveTelemetry,
} from '../types/vtuber';
import type { SettingsTab } from './SettingsModal';

export type TopMenuId =
  | 'studio'
  | 'view'
  | 'camera'
  | 'expressions'
  | 'voice'
  | 'model';

interface TopMenuBarProps {
  settings: AppSettings;
  backdrop: BackdropTheme;
  chatVisible: boolean;
  inspectorOpen: boolean;
  telemetryVisible: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  micTestActive: boolean;
  previewIntensity: number;
  expressions: ExpressionDefinition[];
  activeExpressions: ActiveExpressionState;
  telemetry: LiveTelemetry;
  zoom: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSetBackdrop: (theme: BackdropTheme) => void;
  onToggleChatVisible: () => void;
  onToggleInspector: () => void;
  onToggleTelemetryVisible: () => void;
  onToggleObsCleanMode: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onOpenCommandPalette: () => void;
  onExportProfile: () => void;
  onImportProfile: (file: File) => void;
  onCameraReset: () => void;
  onCameraPreset: (zoom: number, panYRatio?: number) => void;
  onCameraZoomIn: () => void;
  onCameraZoomOut: () => void;
  onToggleExpression: (code: string) => void;
  onResetExpressions: () => void;
  onSetPreviewIntensity: (val: number) => void;
  onTogglePushToTalk: () => void;
  onToggleVad: () => void;
  onToggleMicTest: () => void;
  onToggleTts: () => void;
  onSkipSpeaking: () => void;
  onClearChat: () => void;
}

const MENUS: Array<{ id: TopMenuId; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'view', label: 'View' },
  { id: 'camera', label: 'Camera' },
  { id: 'expressions', label: 'Expressions' },
  { id: 'voice', label: 'Voice & Chat' },
  { id: 'model', label: 'Model & Physics' },
];

const AI_PROVIDERS: Array<{ id: AIProvider; label: string }> = [
  { id: 'demo', label: 'Demo Witch (Offline)' },
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic Claude' },
];

const BACKDROPS: Array<{ id: BackdropTheme; label: string; dot: string }> = [
  { id: 'studio-dark', label: 'Studio dark', dot: 'bg-[#a1a1a6]' },
  { id: 'cozy-room', label: 'Cozy room', dot: 'bg-[#d99b52]' },
  { id: 'chroma-green', label: 'Chroma green (#00FF00)', dot: 'bg-[#4cc38a]' },
];

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  settings,
  backdrop,
  chatVisible,
  inspectorOpen,
  telemetryVisible,
  isListening,
  isSpeaking,
  micTestActive,
  previewIntensity,
  expressions,
  activeExpressions,
  telemetry,
  zoom,
  onUpdateSettings,
  onSetBackdrop,
  onToggleChatVisible,
  onToggleInspector,
  onToggleTelemetryVisible,
  onToggleObsCleanMode,
  onOpenSettings,
  onOpenCommandPalette,
  onExportProfile,
  onImportProfile,
  onCameraReset,
  onCameraPreset,
  onCameraZoomIn,
  onCameraZoomOut,
  onToggleExpression,
  onResetExpressions,
  onSetPreviewIntensity,
  onTogglePushToTalk,
  onToggleVad,
  onToggleMicTest,
  onToggleTts,
  onSkipSpeaking,
  onClearChat,
}) => {
  const [openMenu, setOpenMenu] = useState<TopMenuId | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeTags = expressions.filter((e) => (activeExpressions[e.code] ?? 0) > 0.01);

  const runAndClose = (fn: () => void) => {
    fn();
    setOpenMenu(null);
    setMobileDrawerOpen(false);
  };

  const renderMenuItem = (
    label: string,
    onClick: () => void,
    options?: {
      shortcut?: string;
      checked?: boolean;
      radio?: boolean;
      dotClass?: string;
      disabled?: boolean;
      icon?: React.ReactNode;
    }
  ) => (
    <button
      key={label}
      type="button"
      disabled={options?.disabled}
      onClick={() => runAndClose(onClick)}
      className="w-full h-8 flex items-center justify-between gap-4 rounded-lg px-2.5 text-left text-[13px] text-[#ededed] hover:bg-[#232325] disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      <span className="flex items-center gap-2 min-w-0">
        <span className="w-4 h-4 flex items-center justify-center shrink-0 text-[#85858b]">
          {options?.icon ? (
            options.icon
          ) : options?.dotClass ? (
            <span
              className={`h-2 w-2 rounded-full ${options.dotClass} ${
                options.checked ? 'ring-2 ring-[#ededed]/80' : 'opacity-65'
              }`}
            />
          ) : options?.checked ? (
            <Check className="h-3.5 w-3.5 text-[#a78bfa]" strokeWidth={1.5} />
          ) : options?.radio ? (
            <span className="h-1.5 w-1.5 rounded-full bg-[#85858b]/40" />
          ) : null}
        </span>
        <span className="truncate">{label}</span>
      </span>
      {options?.shortcut && (
        <kbd className="rounded bg-[#141415] border border-[#ededed]/8 px-1.5 py-0.5 font-mono text-[11px] text-[#85858b] shrink-0">
          {options.shortcut}
        </kbd>
      )}
    </button>
  );

  const renderMenuBody = (menuId: TopMenuId) => {
    if (menuId === 'studio') {
      return (
        <div className="w-full md:w-64 p-1.5 space-y-0.5">
          <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
            AI provider
          </div>
          {AI_PROVIDERS.map((p) =>
            renderMenuItem(
              p.label,
              () => onUpdateSettings({ aiProvider: p.id }),
              { checked: settings.aiProvider === p.id, radio: true }
            )
          )}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem('Studio Configuration', () => onOpenSettings('ai'), {
            shortcut: 'Ctrl+,',
          })}
          {renderMenuItem('Command Palette', onOpenCommandPalette, {
            shortcut: 'Ctrl+K',
          })}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem('Export Studio Profile (.json)', onExportProfile, {
            icon: <Download className="h-3.5 w-3.5" strokeWidth={1.5} />,
          })}
          {renderMenuItem(
            'Import Studio Profile (.json)',
            () => fileInputRef.current?.click(),
            {
              icon: <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />,
            }
          )}
        </div>
      );
    }

    if (menuId === 'view') {
      return (
        <div className="w-full md:w-64 p-1.5 space-y-0.5">
          <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
            Backdrop theme
          </div>
          {BACKDROPS.map((b) =>
            renderMenuItem(b.label, () => onSetBackdrop(b.id), {
              checked: backdrop === b.id,
              dotClass: b.dot,
            })
          )}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
            Workspace panels
          </div>
          {renderMenuItem('Conversation & Voice Dock', onToggleChatVisible, {
            checked: chatVisible,
            shortcut: 'Ctrl+1',
          })}
          {renderMenuItem('Expression Inspector', onToggleInspector, {
            checked: inspectorOpen,
            shortcut: 'Ctrl+2',
          })}
          {renderMenuItem('Live Telemetry Strip', onToggleTelemetryVisible, {
            checked: telemetryVisible,
          })}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem('OBS Clean Mode (Hide All UI)', onToggleObsCleanMode, {
            shortcut: 'H',
          })}
        </div>
      );
    }

    if (menuId === 'camera') {
      return (
        <div className="w-full md:w-60 p-1.5 space-y-0.5">
          {renderMenuItem('Reset Camera (1.0x)', onCameraReset)}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
            Framing presets
          </div>
          {renderMenuItem('Full Body (0.65x)', () => onCameraPreset(0.65, 0))}
          {renderMenuItem('Waist Up (1.0x)', () => onCameraPreset(1.0, 0))}
          {renderMenuItem('Face Close-Up (1.8x)', () => onCameraPreset(1.8, 0.25))}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem('Zoom In (+15%)', onCameraZoomIn, { shortcut: '+' })}
          {renderMenuItem('Zoom Out (-15%)', onCameraZoomOut, { shortcut: '-' })}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem(
            'Cursor Eye & Head Tracking',
            () =>
              onUpdateSettings({
                cursorTrackingEnabled: !settings.cursorTrackingEnabled,
              }),
            { checked: settings.cursorTrackingEnabled }
          )}
        </div>
      );
    }

    if (menuId === 'expressions') {
      return (
        <div className="w-96 max-w-[calc(100vw-2rem)] p-2 space-y-2">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ededed]/8">
            <button
              type="button"
              onClick={onResetExpressions}
              className="h-7 flex items-center gap-1.5 rounded-lg border border-[#ededed]/8 bg-[#232325] px-2.5 text-xs text-[#ededed] hover:bg-[#2c2c2f] transition-colors duration-150"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
              <span>Reset all</span>
              <kbd className="font-mono text-[11px] text-[#85858b]">0</kbd>
            </button>

            <div className="flex items-center gap-1">
              <span className="text-xs text-[#85858b] mr-1">Intensity</span>
              {[0.35, 0.75, 1.0].map((val) => {
                const selected = Math.abs(previewIntensity - val) < 0.05;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetPreviewIntensity(val)}
                    className={`h-7 rounded-md px-2 text-xs font-mono tabular-nums border transition-colors duration-150 ${
                      selected
                        ? 'border-[#a78bfa]/50 bg-[#232325] text-[#ededed]'
                        : 'border-[#ededed]/8 bg-[#141415] text-[#85858b] hover:text-[#ededed]'
                    }`}
                  >
                    {Math.round(val * 100)}%
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {expressions.map((expr) => {
              const active = (activeExpressions[expr.code] ?? 0) > 0.01;
              return (
                <button
                  key={expr.code}
                  type="button"
                  onClick={() => onToggleExpression(expr.code)}
                  className={`h-8 flex items-center justify-between gap-2 rounded-lg px-2 text-left text-xs border transition-colors duration-150 ${
                    active
                      ? 'border-[#a78bfa]/40 bg-[#232325] text-[#ededed]'
                      : 'border-transparent bg-transparent text-[#a1a1a6] hover:bg-[#232325]/60 hover:text-[#ededed]'
                  }`}
                >
                  <span className="truncate">
                    {expr.customLabel.split('(')[0].trim()}{' '}
                    <span className="font-mono text-[11px] text-[#85858b]">
                      ({expr.code})
                    </span>
                  </span>
                  {expr.hotkey && (
                    <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#141415] text-[#85858b] border border-[#ededed]/8 shrink-0">
                      {expr.hotkey}
                    </kbd>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-1.5 border-t border-[#ededed]/8">
            {renderMenuItem('Open Expression Inspector Drawer', onToggleInspector, {
              checked: inspectorOpen,
              shortcut: 'Ctrl+2',
              icon: <Smile className="h-3.5 w-3.5" strokeWidth={1.5} />,
            })}
          </div>
        </div>
      );
    }

    if (menuId === 'voice') {
      return (
        <div className="w-full md:w-64 p-1.5 space-y-0.5">
          {renderMenuItem('Push-to-Talk (Hold Space)', onTogglePushToTalk, {
            checked: isListening && !settings.vadEnabled,
            shortcut: 'Space',
          })}
          {renderMenuItem('Hands-Free VAD Listening', onToggleVad, {
            checked: settings.vadEnabled,
            shortcut: 'Ctrl+M',
          })}
          {renderMenuItem('Mic Lip-Sync Test Mode', onToggleMicTest, {
            checked: micTestActive,
          })}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem(
            settings.ttsEnabled ? 'Mute TTS Voice' : 'Unmute TTS Voice',
            onToggleTts,
            {
              checked: !settings.ttsEnabled,
              shortcut: 'M',
            }
          )}
          {renderMenuItem('Skip Current Speech', onSkipSpeaking, {
            disabled: !isSpeaking,
            shortcut: 'Esc',
          })}
          <div className="my-1.5 border-t border-[#ededed]/8" />
          {renderMenuItem(
            chatVisible ? 'Hide Chat Dock' : 'Show Chat Dock',
            onToggleChatVisible,
            { shortcut: 'Ctrl+1' }
          )}
          {renderMenuItem('Clear Chat & Reset Session', onClearChat)}
        </div>
      );
    }

    return (
      <div className="w-full md:w-72 p-1.5 space-y-0.5">
        <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
          Texture resolution
        </div>
        {renderMenuItem(
          '8192px Native (Full 8K)',
          () => onUpdateSettings({ downscale4k: false }),
          { checked: !settings.downscale4k, radio: true }
        )}
        {renderMenuItem(
          '4096px Safe (Low-VRAM)',
          () => onUpdateSettings({ downscale4k: true }),
          { checked: settings.downscale4k, radio: true }
        )}
        <div className="my-1.5 border-t border-[#ededed]/8" />
        <div className="px-2.5 py-1.5 text-xs font-medium text-[#85858b]">
          Simulation &amp; rigging
        </div>
        {renderMenuItem(
          'Cubism Physics',
          () => onUpdateSettings({ physicsEnabled: !settings.physicsEnabled }),
          { checked: settings.physicsEnabled }
        )}
        {renderMenuItem(
          'Idle Motion Loop',
          () =>
            onUpdateSettings({ idleMotionEnabled: !settings.idleMotionEnabled }),
          { checked: settings.idleMotionEnabled }
        )}
        {renderMenuItem(
          'Procedural Auto-Blinking',
          () =>
            onUpdateSettings({ autoBlinkEnabled: !settings.autoBlinkEnabled }),
          { checked: settings.autoBlinkEnabled }
        )}
        <div className="my-1.5 border-t border-[#ededed]/8" />
        {renderMenuItem(
          'Voice & Physics Settings',
          () => onOpenSettings('performance'),
          { icon: <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} /> }
        )}
      </div>
    );
  };

  return (
    <div ref={barRef}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImportProfile(file);
            e.target.value = '';
          }
        }}
      />

      {/* Full-Width Top Studio Menu Bar */}
      <header className="fixed top-0 left-0 right-0 z-40 h-9 border-b border-[#ededed]/8 bg-[#0f0f10]/95 backdrop-blur-md px-3 flex items-center justify-between gap-3">
        {/* Left: Brand + 6 Menus */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((o) => !o)}
            className="md:hidden h-7 flex items-center gap-1.5 rounded-md px-2 text-xs text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
            aria-label="Open Studio Menu"
          >
            <Menu className="h-4 w-4 text-[#a1a1a6]" strokeWidth={1.5} />
            <span>Menu</span>
          </button>

          <div className="flex items-center gap-2 px-2 py-1">
            <span
              className={`h-2 w-2 rounded-full ${
                isSpeaking
                  ? 'bg-[#a78bfa]'
                  : isListening
                  ? 'bg-[#4cc38a]'
                  : 'bg-[#4cc38a]'
              }`}
            />
            <span className="text-[13px] font-medium text-[#ededed] whitespace-nowrap">
              Maya
            </span>
          </div>

          <div className="hidden md:block h-4 w-px bg-[#ededed]/8 mx-1" />

          <nav className="hidden md:flex items-center gap-0.5">
            {MENUS.map((m) => {
              const isOpen = openMenu === m.id;
              return (
                <div key={m.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(isOpen ? null : m.id)}
                    onMouseEnter={() => {
                      if (openMenu && openMenu !== m.id) {
                        setOpenMenu(m.id);
                      }
                    }}
                    className={`h-7 rounded-md px-2.5 text-[13px] font-normal whitespace-nowrap transition-colors duration-150 ${
                      isOpen
                        ? 'bg-[#232325] text-[#ededed]'
                        : 'text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]'
                    }`}
                  >
                    {m.label}
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 top-full mt-1 rounded-xl border border-[#ededed]/10 bg-[#19191b] shadow-xl z-50">
                      {renderMenuBody(m.id)}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Right: Command Palette + Telemetry Strip + Clean Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="h-7 flex items-center gap-2 rounded-lg border border-[#ededed]/8 bg-[#19191b] hover:bg-[#232325] px-2.5 text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
          >
            <Search className="h-3.5 w-3.5 text-[#85858b]" strokeWidth={1.5} />
            <span className="hidden sm:inline">Quick action</span>
            <kbd className="hidden lg:inline rounded bg-[#141415] border border-[#ededed]/8 px-1.5 py-0.5 font-mono text-[10px] text-[#85858b]">
              Ctrl K
            </kbd>
          </button>

          {telemetryVisible && (
            <div className="hidden lg:flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#85858b]">
              {activeTags.slice(0, 3).map((tag) => (
                <button
                  key={tag.code}
                  type="button"
                  onClick={() => onToggleExpression(tag.code)}
                  title={`Click to remove ${tag.customLabel}`}
                  className="h-6 flex items-center gap-1 rounded border border-[#a78bfa]/35 bg-[#232325] px-1.5 text-[11px] text-[#ededed] hover:border-[#e5484d]/50 transition-colors duration-150"
                >
                  <span>{tag.code}</span>
                  <X className="h-3 w-3 text-[#85858b]" strokeWidth={1.5} />
                </button>
              ))}
              {activeTags.length > 3 && (
                <span className="text-[11px] text-[#85858b]">
                  +{activeTags.length - 3}
                </span>
              )}

              <span className="px-1.5 text-[11px] text-[#4cc38a]">
                {telemetry.fps} fps
              </span>
              <span className="text-[#ededed]/15">·</span>
              <span className="px-1 text-[11px] text-[#a1a1a6]">
                {settings.downscale4k ? '4096px' : '8192px'}
              </span>
              <span className="text-[#ededed]/15">·</span>
              <span className="px-1 text-[11px] text-[#a1a1a6]">
                {Math.round(zoom * 100)}%
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleObsCleanMode}
            title="OBS Clean Mode (Hide All UI) [H]"
            className="h-7 flex items-center gap-1.5 rounded-lg border border-[#ededed]/8 bg-[#19191b] hover:bg-[#232325] px-2.5 text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
          >
            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="hidden xl:inline">Clean</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer (< md) */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[88vw] h-full bg-[#0f0f10] border-r border-[#ededed]/10 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#ededed]/8">
              <span className="text-[13px] font-medium text-[#ededed]">Studio menu</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-lg p-1 text-[#85858b] hover:text-[#ededed]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-4">
              {MENUS.map((m) => (
                <div key={m.id} className="space-y-1.5">
                  <div className="px-2 text-xs font-medium text-[#a1a1a6]">
                    {m.label}
                  </div>
                  <div className="rounded-xl border border-[#ededed]/8 bg-[#19191b]">
                    {renderMenuBody(m.id)}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
