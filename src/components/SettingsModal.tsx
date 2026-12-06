import React, { useEffect, useState } from 'react';
import { Cpu, Gauge, SlidersHorizontal, Volume2, X } from 'lucide-react';
import type { AIProvider, AppSettings, TTSProvider } from '../types/vtuber';

export type SettingsTab = 'ai' | 'voice' | 'performance';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  availableVoices: SpeechSynthesisVoice[];
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'ai',
  settings,
  onUpdateSettings,
  availableVoices,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#ededed]/10 bg-[#19191b] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ededed]/8">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal
              className="h-4 w-4 text-[#a1a1a6]"
              strokeWidth={1.5}
            />
            <h2 className="text-sm font-medium text-[#ededed]">
              Studio Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
            aria-label="Close Studio Configuration"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#ededed]/8 px-5 gap-2 bg-[#141415]">
          {[
            { id: 'ai' as const, label: 'AI & Persona', icon: Cpu },
            { id: 'voice' as const, label: 'Voice & Lip-Sync', icon: Volume2 },
            { id: 'performance' as const, label: '8K & Physics', icon: Gauge },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors duration-150 ${
                tab === id
                  ? 'border-[#ededed] text-[#ededed]'
                  : 'border-transparent text-[#85858b] hover:text-[#a1a1a6]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 text-xs">
          {tab === 'ai' && (
            <>
              <div>
                <label className="block text-[#a1a1a6] font-medium mb-2">
                  AI provider
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'demo', label: 'Demo Witch' },
                      { id: 'gemini', label: 'Gemini' },
                      { id: 'openai', label: 'OpenAI' },
                      { id: 'anthropic', label: 'Anthropic' },
                    ] as Array<{ id: AIProvider; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdateSettings({ aiProvider: p.id })}
                      className={`h-9 rounded-lg border px-3 text-center font-medium transition-colors duration-150 ${
                        settings.aiProvider === p.id
                          ? 'border-[#a78bfa]/60 bg-[#232325] text-[#ededed]'
                          : 'border-[#ededed]/8 bg-[#141415] text-[#85858b] hover:text-[#ededed]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#85858b]">
                  API keys stay in browser localStorage. Demo Witch runs offline without a key.
                </p>
              </div>

              {settings.aiProvider === 'gemini' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      Gemini API key
                    </label>
                    <input
                      type="password"
                      value={settings.geminiApiKey}
                      onChange={(e) =>
                        onUpdateSettings({ geminiApiKey: e.target.value })
                      }
                      placeholder="AIza..."
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      Gemini model
                    </label>
                    <select
                      value={settings.geminiModel}
                      onChange={(e) =>
                        onUpdateSettings({ geminiModel: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    >
                      <option value="gemini-4-hydrogen">
                        gemini-4-hydrogen (Balanced)
                      </option>
                      <option value="gemini-4-neon">
                        gemini-4-neon (Fast Frontier)
                      </option>
                      <option value="gemini-3.5-flash-lite">
                        gemini-3.5-flash-lite (Ultra Fast)
                      </option>
                    </select>
                  </div>
                </div>
              )}

              {settings.aiProvider === 'openai' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      OpenAI API key
                    </label>
                    <input
                      type="password"
                      value={settings.openaiApiKey}
                      onChange={(e) =>
                        onUpdateSettings({ openaiApiKey: e.target.value })
                      }
                      placeholder="sk-..."
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">Model</label>
                    <input
                      type="text"
                      value={settings.openaiModel}
                      onChange={(e) =>
                        onUpdateSettings({ openaiModel: e.target.value })
                      }
                      placeholder="gpt-4o-mini"
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                </div>
              )}

              {settings.aiProvider === 'anthropic' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      Anthropic API key
                    </label>
                    <input
                      type="password"
                      value={settings.anthropicApiKey}
                      onChange={(e) =>
                        onUpdateSettings({ anthropicApiKey: e.target.value })
                      }
                      placeholder="sk-ant-..."
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">Model</label>
                    <input
                      type="text"
                      value={settings.anthropicModel}
                      onChange={(e) =>
                        onUpdateSettings({ anthropicModel: e.target.value })
                      }
                      placeholder="claude-sonnet-4-20250514"
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#a1a1a6] font-medium mb-1.5">
                  VTuber persona prompt
                </label>
                <textarea
                  rows={4}
                  value={settings.personaPrompt}
                  onChange={(e) =>
                    onUpdateSettings({ personaPrompt: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#ededed]/8 bg-[#141415] p-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60 resize-none leading-relaxed"
                />
              </div>
            </>
          )}

          {tab === 'voice' && (
            <>
              <label className="flex items-center justify-between rounded-xl border border-[#ededed]/8 bg-[#141415] px-4 py-3 cursor-pointer">
                <div>
                  <p className="font-medium text-[#ededed]">
                    Enable voice output (TTS)
                  </p>
                  <p className="text-xs text-[#85858b] mt-0.5">
                    Speak AI replies aloud with real-time lip-sync
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.ttsEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ ttsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#ededed] cursor-pointer"
                />
              </label>

              <div>
                <label className="block text-[#a1a1a6] font-medium mb-2">
                  TTS engine
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'browser', label: 'Web Speech (Free)' },
                      { id: 'openai', label: 'OpenAI Audio' },
                      { id: 'elevenlabs', label: 'ElevenLabs' },
                    ] as Array<{ id: TTSProvider; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ttsProvider: p.id })}
                      className={`h-9 rounded-lg border px-3 font-medium transition-colors duration-150 ${
                        settings.ttsProvider === p.id
                          ? 'border-[#a78bfa]/60 bg-[#232325] text-[#ededed]'
                          : 'border-[#ededed]/8 bg-[#141415] text-[#85858b] hover:text-[#ededed]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {settings.ttsProvider === 'browser' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      System voice
                    </label>
                    <select
                      value={settings.browserVoiceName}
                      onChange={(e) =>
                        onUpdateSettings({ browserVoiceName: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    >
                      <option value="">Auto-detect best voice</option>
                      {availableVoices.map((v) => (
                        <option key={`${v.name}-${v.lang}`} value={v.name}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[#a1a1a6] mb-1.5">
                        <span>Speech rate</span>
                        <span className="font-mono tabular-nums text-[#ededed]">
                          {settings.speechRate.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={settings.speechRate}
                        onChange={(e) =>
                          onUpdateSettings({
                            speechRate: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-[#ededed]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[#a1a1a6] mb-1.5">
                        <span>Voice pitch</span>
                        <span className="font-mono tabular-nums text-[#ededed]">
                          {settings.speechPitch.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={settings.speechPitch}
                        onChange={(e) =>
                          onUpdateSettings({
                            speechPitch: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-[#ededed]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {settings.ttsProvider === 'openai' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      OpenAI API key
                    </label>
                    <input
                      type="password"
                      value={settings.openaiApiKey}
                      onChange={(e) =>
                        onUpdateSettings({ openaiApiKey: e.target.value })
                      }
                      placeholder="sk-..."
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      OpenAI voice
                    </label>
                    <select
                      value={settings.openaiTtsVoice}
                      onChange={(e) =>
                        onUpdateSettings({ openaiTtsVoice: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    >
                      {['nova', 'shimmer', 'alloy', 'echo', 'fable', 'onyx'].map(
                        (v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>
              )}

              {settings.ttsProvider === 'elevenlabs' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      ElevenLabs API key
                    </label>
                    <input
                      type="password"
                      value={settings.elevenlabsApiKey}
                      onChange={(e) =>
                        onUpdateSettings({ elevenlabsApiKey: e.target.value })
                      }
                      placeholder="xi-..."
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a1a6] mb-1.5">
                      Voice ID
                    </label>
                    <input
                      type="text"
                      value={settings.elevenlabsVoiceId}
                      onChange={(e) =>
                        onUpdateSettings({ elevenlabsVoiceId: e.target.value })
                      }
                      placeholder="21m00Tcm4TlvDq8ikWAM"
                      className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#a1a1a6] mb-1.5">
                  Speech recognition language (STT)
                </label>
                <select
                  value={settings.sttLang}
                  onChange={(e) =>
                    onUpdateSettings({ sttLang: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-[#ededed]/8 bg-[#141415] px-3 text-[#ededed] outline-none focus:border-[#a78bfa]/60"
                >
                  <option value="en-US">English (en-US)</option>
                  <option value="ja-JP">Japanese (ja-JP)</option>
                  <option value="zh-CN">Mandarin Chinese (zh-CN)</option>
                  <option value="ko-KR">Korean (ko-KR)</option>
                </select>
              </div>
            </>
          )}

          {tab === 'performance' && (
            <div className="space-y-2">
              {[
                {
                  key: 'downscale4k' as const,
                  title: '4K texture downscale (Mobile / Low-VRAM)',
                  desc: 'Pre-scales 8192×8192 textures to 4096px before WebGL upload.',
                },
                {
                  key: 'physicsEnabled' as const,
                  title: 'Cubism physics',
                  desc: 'Simulate hair, ribbons, and outfit inertia in real time.',
                },
                {
                  key: 'idleMotionEnabled' as const,
                  title: 'Idle motion loop',
                  desc: 'Continuously play the subtle base idle animation.',
                },
                {
                  key: 'autoBlinkEnabled' as const,
                  title: 'Procedural auto-blinking',
                  desc: 'Natural randomized blinking on ParamEyeLOpen and ParamEyeROpen.',
                },
                {
                  key: 'cursorTrackingEnabled' as const,
                  title: 'Cursor eye & head tracking',
                  desc: 'Smoothly track pointer movement with eyes and head rotation.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#ededed]/8 bg-[#141415] px-4 py-3 cursor-pointer hover:bg-[#232325]/60 transition-colors duration-150"
                >
                  <div>
                    <p className="font-medium text-[#ededed]">{item.title}</p>
                    <p className="text-xs text-[#85858b] mt-0.5">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(e) =>
                      onUpdateSettings({ [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#ededed] cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#ededed]/8 bg-[#141415] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg bg-[#ededed] px-4 text-xs font-medium text-[#141415] hover:bg-white transition-colors duration-150"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
