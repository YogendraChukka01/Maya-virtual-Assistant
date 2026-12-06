import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Mic,
  Radio,
  Send,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/vtuber';

interface ChatVoiceDockProps {
  isVisible: boolean;
  messages: ChatMessage[];
  isThinking: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  interimTranscript: string;
  vadEnabled: boolean;
  micTestActive: boolean;
  ttsEnabled: boolean;
  rmsVolume: number;
  aiProviderLabel: string;
  onSendMessage: (text: string) => void;
  onStartPtt: () => void;
  onStopPtt: () => void;
  onToggleVad: () => void;
  onToggleMicTest: () => void;
  onToggleTts: () => void;
  onSkipSpeaking: () => void;
  onClearChat: () => void;
  onHideChat: () => void;
  onShowChat: () => void;
}

const QUICK_PROMPTS = [
  'Show me some magic',
  'Tell me about your witch hat',
  'Let us play a game together',
  'Put on your glasses and sing',
];

export const ChatVoiceDock: React.FC<ChatVoiceDockProps> = ({
  isVisible,
  messages,
  isThinking,
  isListening,
  isSpeaking,
  interimTranscript,
  vadEnabled,
  micTestActive,
  ttsEnabled,
  rmsVolume,
  aiProviderLabel,
  onSendMessage,
  onStartPtt,
  onStopPtt,
  onToggleVad,
  onToggleMicTest,
  onToggleTts,
  onSkipSpeaking,
  onClearChat,
  onHideChat,
  onShowChat,
}) => {
  const [input, setInput] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimTranscript, isThinking]);

  if (!isVisible) {
    return (
      <button
        type="button"
        onClick={onShowChat}
        title="Show Conversation & Voice Dock [Ctrl+1]"
        className="pointer-events-auto fixed bottom-4 right-4 z-30 h-9 flex items-center gap-2 rounded-lg border border-[#ededed]/10 bg-[#19191b] px-3.5 text-xs font-medium text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
      >
        <MessageSquare className="h-4 w-4 text-[#a1a1a6]" strokeWidth={1.5} />
        <span>Show chat</span>
      </button>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <section
      className={`pointer-events-auto w-full flex flex-col rounded-2xl border border-[#ededed]/8 bg-[#19191b]/95 backdrop-blur-md overflow-hidden ${
        collapsed ? 'shrink-0' : 'flex-1 min-h-64'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#ededed]/8 shrink-0">
        {/* 1. Status Dot + Title + Active Model */}
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              isSpeaking
                ? 'bg-[#a78bfa]'
                : isListening
                ? 'bg-[#4cc38a]'
                : 'bg-[#85858b]'
            }`}
          />
          <span className="text-[13px] font-medium text-[#ededed] whitespace-nowrap">
            Conversation
          </span>
          <span className="text-[11px] font-mono text-[#85858b] truncate max-w-28">
            {aiProviderLabel}
          </span>
        </div>

        {/* 2..6 Header Action Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {/* 2. Skip Button */}
          <button
            type="button"
            disabled={!isSpeaking}
            onClick={onSkipSpeaking}
            title="Skip current reply [Esc]"
            className={`h-7 flex items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 ${
              isSpeaking
                ? 'border-[#e5484d]/50 bg-[#e5484d]/15 text-[#ededed] hover:bg-[#e5484d]/25'
                : 'border-transparent bg-transparent text-[#85858b]/45 cursor-not-allowed'
            }`}
          >
            <SkipForward className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Skip</span>
          </button>

          {/* 3. Mute / Unmute TTS */}
          <button
            type="button"
            onClick={onToggleTts}
            title={ttsEnabled ? 'Mute voice output [M]' : 'Unmute voice output [M]'}
            className={`h-7 w-7 flex items-center justify-center rounded-lg transition-colors duration-150 ${
              ttsEnabled
                ? 'text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]'
                : 'text-[#e5484d] hover:bg-[#232325]'
            }`}
          >
            {ttsEnabled ? (
              <Volume2 className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <VolumeX className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          {/* 4. Clear Chat */}
          <button
            type="button"
            onClick={onClearChat}
            title="Clear chat history"
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          {/* 5. Collapse / Minimize */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand chat' : 'Collapse chat'}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
          >
            {collapsed ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          {/* 6. Hide Chat */}
          <button
            type="button"
            onClick={onHideChat}
            title="Hide Chat [Ctrl+1]"
            aria-label="Hide Chat"
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Message Feed */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center px-2 space-y-4">
                <p className="text-[13px] text-[#a1a1a6] leading-relaxed">
                  Type or speak to talk with Maya. Replies drive expressions and audio lip-sync.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendMessage(q)}
                      className="rounded-lg border border-[#ededed]/8 bg-[#141415] px-2.5 py-1.5 text-xs text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3 py-2 text-[13px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#232325] border border-[#ededed]/10 text-[#ededed]'
                        : msg.role === 'system'
                        ? 'bg-[#e5484d]/10 border border-[#e5484d]/30 text-[#ededed]'
                        : 'bg-[#141415] border border-[#ededed]/8 text-[#ededed]'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.role === 'assistant' && msg.expression && (
                      <div className="mt-2 pt-1.5 border-t border-[#ededed]/6 flex items-center gap-2 text-[11px] text-[#85858b]">
                        <span className="font-mono px-1.5 py-0.5 rounded bg-[#19191b] border border-[#ededed]/8 text-[#a78bfa]">
                          {msg.expression}
                        </span>
                        {msg.expressionLabel && (
                          <span className="truncate">{msg.expressionLabel}</span>
                        )}
                        {msg.intensity !== undefined && (
                          <span className="font-mono tabular-nums ml-auto">
                            {Math.round(msg.intensity * 100)}%
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {interimTranscript && (
              <div className="flex justify-end">
                <div className="max-w-[90%] rounded-xl border border-[#4cc38a]/35 bg-[#141415] px-3 py-1.5 text-xs text-[#a1a1a6]">
                  {interimTranscript}
                </div>
              </div>
            )}

            {isThinking && (
              <div className="flex justify-start">
                <div className="rounded-xl bg-[#141415] border border-[#ededed]/8 px-3 py-2 text-xs text-[#85858b]">
                  Thinking
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Voice Controls Bar */}
          <div className="px-3.5 py-2 border-t border-[#ededed]/8 bg-[#141415]/60 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={onStartPtt}
                onPointerUp={onStopPtt}
                onPointerLeave={() => {
                  if (isListening && !vadEnabled) onStopPtt();
                }}
                title="Hold to speak (or hold Space)"
                className={`h-7 flex items-center gap-1.5 rounded-lg px-2 text-xs font-medium whitespace-nowrap border transition-colors duration-150 ${
                  isListening && !vadEnabled
                    ? 'border-[#4cc38a]/60 bg-[#4cc38a]/15 text-[#ededed]'
                    : 'border-[#ededed]/8 bg-[#19191b] text-[#a1a1a6] hover:bg-[#232325] hover:text-[#ededed]'
                }`}
              >
                <Mic className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                <span>Talk</span>
              </button>

              <button
                type="button"
                onClick={onToggleVad}
                title="Hands-Free VAD Listening [Ctrl+M]"
                className={`h-7 flex items-center gap-1.5 rounded-lg px-2 text-xs font-medium whitespace-nowrap border transition-colors duration-150 ${
                  vadEnabled
                    ? 'border-[#4cc38a]/50 bg-[#4cc38a]/15 text-[#ededed]'
                    : 'border-[#ededed]/8 bg-[#19191b] text-[#85858b] hover:bg-[#232325] hover:text-[#ededed]'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                <span>VAD</span>
              </button>

              <button
                type="button"
                onClick={onToggleMicTest}
                title="Test real-time lip-sync directly from microphone"
                className={`h-7 flex items-center gap-1.5 rounded-lg px-2 text-xs font-medium whitespace-nowrap border transition-colors duration-150 ${
                  micTestActive
                    ? 'border-[#a78bfa]/50 bg-[#232325] text-[#ededed]'
                    : 'border-[#ededed]/8 bg-[#19191b] text-[#85858b] hover:bg-[#232325] hover:text-[#ededed]'
                }`}
              >
                <AudioLines className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                <span>Mic sync</span>
              </button>
            </div>

            {/* Live Audio RMS Meter */}
            <div className="flex items-center w-12" title="Live audio RMS energy">
              <div className="h-1 flex-1 rounded bg-[#232325] overflow-hidden">
                <div
                  className="h-full bg-[#4cc38a]"
                  style={{ width: `${Math.min(100, rmsVolume * 320)}%` }}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Text Input Form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 p-3 border-t border-[#ededed]/8 bg-[#141415]/80 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message Maya"
          className="h-9 flex-1 rounded-lg border border-[#ededed]/8 bg-[#19191b] px-3 text-[13px] text-[#ededed] placeholder:text-[#85858b] outline-none focus:border-[#a78bfa]/60 transition-colors duration-150"
        />
        <button
          type="submit"
          disabled={!input.trim() || isThinking}
          className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#ededed] text-[#141415] hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors duration-150 shrink-0"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </form>
    </section>
  );
};
