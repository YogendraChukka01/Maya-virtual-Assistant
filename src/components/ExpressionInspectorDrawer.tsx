import React, { useState } from 'react';
import {
  Activity,
  Check,
  Edit3,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  X,
} from 'lucide-react';
import type { ActiveExpressionState } from '../live2d/Live2DStage';
import type {
  ExpressionCategory,
  ExpressionDefinition,
  LiveTelemetry,
  ParsedModelManifest,
} from '../types/vtuber';

interface ExpressionInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  manifest: ParsedModelManifest | null;
  activeExpressions: ActiveExpressionState;
  previewIntensity: number;
  onPreviewIntensityChange: (val: number) => void;
  onToggleExpression: (code: string) => void;
  onResetAll: () => void;
  onUpdateLabel: (code: string, newLabel: string) => void;
  telemetry: LiveTelemetry;
}

const CATEGORY_ORDER: ExpressionCategory[] = ['emotion', 'accessory', 'pose'];
const CATEGORY_TITLE: Record<ExpressionCategory, string> = {
  emotion: 'Facial emotions',
  accessory: 'Props & accessories',
  pose: 'Hand poses',
};

export const ExpressionInspectorDrawer: React.FC<ExpressionInspectorDrawerProps> = ({
  isOpen,
  onClose,
  manifest,
  activeExpressions,
  previewIntensity,
  onPreviewIntensityChange,
  onToggleExpression,
  onResetAll,
  onUpdateLabel,
  telemetry,
}) => {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');

  if (!isOpen) return null;

  const expressions = manifest?.expressions ?? [];

  const startEdit = (expr: ExpressionDefinition, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCode(expr.code);
    setDraftLabel(expr.customLabel);
  };

  const commitEdit = (code: string) => {
    const trimmed = draftLabel.trim();
    if (trimmed) {
      onUpdateLabel(code, trimmed);
    }
    setEditingCode(null);
  };

  return (
    <aside className="pointer-events-auto flex-1 min-h-0 w-full flex flex-col rounded-2xl border border-[#ededed]/8 bg-[#19191b]/95 backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#ededed]/8 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Smile className="h-4 w-4 text-[#a1a1a6] shrink-0" strokeWidth={1.5} />
          <div className="min-w-0">
            <h2 className="text-[13px] font-medium text-[#ededed]">
              Expression Inspector
            </h2>
            <p className="text-xs text-[#85858b] tabular-nums">
              {expressions.length} expressions loaded
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onResetAll}
            title="Reset all active expressions [0]"
            className="h-7 flex items-center gap-1.5 rounded-lg border border-[#ededed]/8 bg-[#232325] px-2.5 text-xs text-[#ededed] hover:bg-[#2c2c2f] transition-colors duration-150"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] transition-colors duration-150"
            aria-label="Close Expression Inspector"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Live Cubism Telemetry */}
      <div className="px-4 py-3 border-b border-[#ededed]/8 bg-[#141415]/60 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 font-medium text-[#a1a1a6]">
            <Activity className="h-3.5 w-3.5 text-[#4cc38a]" strokeWidth={1.5} />
            <span>Cubism telemetry</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#85858b]">
            {telemetry.fps} fps · {telemetry.textureSizeLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-[#141415] border border-[#ededed]/8 px-2.5 py-2">
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="font-mono text-[#85858b]">ParamMouthOpenY</span>
              <span className="font-mono tabular-nums text-[#ededed]">
                {telemetry.mouthOpenY.toFixed(2)}
              </span>
            </div>
            <div className="h-1 w-full rounded bg-[#232325] overflow-hidden">
              <div
                className="h-full bg-[#a78bfa]"
                style={{ width: `${Math.min(100, telemetry.mouthOpenY * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg bg-[#141415] border border-[#ededed]/8 px-2.5 py-2">
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="font-mono text-[#85858b]">ParamMouthForm</span>
              <span className="font-mono tabular-nums text-[#ededed]">
                {telemetry.mouthForm.toFixed(2)}
              </span>
            </div>
            <div className="h-1 w-full rounded bg-[#232325] overflow-hidden relative">
              <div
                className="h-full bg-[#a1a1a6]"
                style={{
                  width: `${Math.min(100, Math.abs(telemetry.mouthForm) * 100)}%`,
                  marginLeft:
                    telemetry.mouthForm >= 0
                      ? '50%'
                      : `${Math.max(0, 50 - Math.abs(telemetry.mouthForm) * 50)}%`,
                  maxWidth: '50%',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#85858b]">
          <span>
            Eye <span className="text-[#a1a1a6]">{telemetry.eyeOpen.toFixed(2)}</span>
          </span>
          <span>
            Head{' '}
            <span className="text-[#a1a1a6]">
              {telemetry.angleX.toFixed(1)}°, {telemetry.angleY.toFixed(1)}°
            </span>
          </span>
          <span>
            cdi3{' '}
            <span className="text-[#4cc38a]">
              {manifest?.hasMouthOpenY ? 'verified' : 'missing'}
            </span>
          </span>
        </div>
      </div>

      {/* Blend Intensity */}
      <div className="px-4 py-2.5 border-b border-[#ededed]/8 flex items-center gap-3 shrink-0">
        <SlidersHorizontal
          className="h-3.5 w-3.5 text-[#85858b] shrink-0"
          strokeWidth={1.5}
        />
        <span className="text-xs text-[#a1a1a6] shrink-0">Blend intensity</span>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={previewIntensity}
          onChange={(e) => onPreviewIntensityChange(parseFloat(e.target.value))}
          className="w-full accent-[#ededed] cursor-pointer"
        />
        <span className="font-mono text-xs tabular-nums text-[#ededed] w-9 text-right">
          {previewIntensity.toFixed(2)}
        </span>
      </div>

      {/* Expression List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-5">
        {CATEGORY_ORDER.map((cat) => {
          const group = expressions.filter((e) => e.category === cat);
          if (group.length === 0) return null;

          return (
            <section key={cat} className="space-y-2">
              <h3 className="text-xs font-medium text-[#85858b]">
                {CATEGORY_TITLE[cat]}
              </h3>

              <div className="space-y-1.5">
                {group.map((expr) => {
                  const activeWeight = activeExpressions[expr.code] ?? 0;
                  const isActive = activeWeight > 0.01;
                  const isEditing = editingCode === expr.code;

                  return (
                    <div
                      key={expr.code}
                      onClick={() => {
                        if (!isEditing) onToggleExpression(expr.code);
                      }}
                      className={`group rounded-xl border p-3 cursor-pointer transition-colors duration-150 ${
                        isActive
                          ? 'border-[#a78bfa]/45 bg-[#232325]'
                          : 'border-[#ededed]/8 bg-[#141415]/70 hover:bg-[#232325]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-xs font-medium text-[#ededed]">
                                {expr.code}
                              </span>
                              <span className="text-[11px] text-[#85858b]">
                                {expr.category}
                              </span>
                              {isActive && (
                                <span className="font-mono text-[11px] tabular-nums text-[#a78bfa]">
                                  {Math.round(activeWeight * 100)}%
                                </span>
                              )}
                            </div>

                            {expr.hotkey && (
                              <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#19191b] text-[#85858b] border border-[#ededed]/8 shrink-0">
                                {expr.hotkey}
                              </kbd>
                            )}
                          </div>

                          {isEditing ? (
                            <div
                              className="mt-2 flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={draftLabel}
                                onChange={(e) => setDraftLabel(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit(expr.code);
                                  if (e.key === 'Escape') setEditingCode(null);
                                }}
                                autoFocus
                                className="flex-1 rounded-lg border border-[#a78bfa]/50 bg-[#0f0f10] px-2.5 py-1 text-xs text-[#ededed] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitEdit(expr.code)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg bg-[#ededed] text-[#141415] hover:bg-white transition-colors"
                                aria-label="Save label"
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          ) : (
                            <div className="mt-1 flex items-center gap-1.5">
                              <p className="text-[13px] text-[#a1a1a6] truncate">
                                {expr.customLabel}
                              </p>
                              <button
                                type="button"
                                onClick={(e) => startEdit(expr, e)}
                                title="Rename emotion label for AI routing"
                                className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[#85858b] hover:text-[#ededed] transition-opacity duration-150"
                              >
                                <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </aside>
  );
};
