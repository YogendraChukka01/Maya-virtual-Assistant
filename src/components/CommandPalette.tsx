import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';

export interface CommandPaletteAction {
  id: string;
  label: string;
  category:
    | 'Studio'
    | 'View'
    | 'Camera'
    | 'Expressions'
    | 'Voice & Chat'
    | 'Model & Physics';
  keywords?: string;
  shortcut?: string;
  active?: boolean;
  onExecute: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  actions: CommandPaletteAction[];
}

function fuzzyMatch(query: string, text: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (t.includes(q)) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.every((tok) => t.includes(tok))) return true;

  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
  }
  return qi === q.length;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    return actions.filter((a) =>
      fuzzyMatch(query, `${a.category} ${a.label} ${a.keywords ?? ''}`)
    );
  }, [actions, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = listRef.current?.querySelector(
      `[data-cmd-index="${selectedIndex}"]`
    ) as HTMLElement | null;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex, isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((idx) =>
        filtered.length > 0 ? (idx + 1) % filtered.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((idx) =>
        filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[selectedIndex];
      if (target) {
        target.onExecute();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/65 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#ededed]/10 bg-[#19191b] shadow-2xl overflow-hidden flex flex-col"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#ededed]/8">
          <Search className="h-4 w-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands, expressions, presets"
            className="flex-1 bg-transparent text-sm text-[#ededed] placeholder:text-[#85858b] outline-none"
          />
          <kbd className="rounded bg-[#141415] border border-[#ededed]/8 px-1.5 py-0.5 font-mono text-[11px] text-[#85858b]">
            Esc
          </kbd>
        </div>

        <div
          ref={listRef}
          className="max-h-80 overflow-y-auto custom-scrollbar p-2 space-y-0.5"
        >
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#85858b]">
              No matching commands
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-cmd-index={idx}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.onExecute();
                    onClose();
                  }}
                  className={`w-full h-9 flex items-center justify-between gap-3 rounded-lg px-3 text-left text-[13px] transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#232325] text-[#ededed]'
                      : 'text-[#a1a1a6] hover:bg-[#232325]/60 hover:text-[#ededed]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#141415] border border-[#ededed]/8 text-[#85858b] shrink-0">
                      {item.category}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.active && (
                      <Check className="h-3.5 w-3.5 text-[#a78bfa]" strokeWidth={1.5} />
                    )}
                    {item.shortcut && (
                      <kbd className="rounded bg-[#141415] border border-[#ededed]/8 px-1.5 py-0.5 font-mono text-[11px] text-[#85858b]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
