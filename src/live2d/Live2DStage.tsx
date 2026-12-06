import React, { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display/cubism4';
import type { LipSyncController } from '../audio/LipSyncController';
import type {
  BackdropTheme,
  CameraCommand,
  ExpressionDefinition,
  LiveTelemetry,
  ParsedModelManifest,
} from '../types/vtuber';
import {
  optimizeLive2DBaseTextures,
  prepareOptimizedModelSettings,
} from './textureOptimizer';

let tickerRegistered = false;
function ensureTickerRegistered(): void {
  if (!tickerRegistered) {
    Live2DModel.registerTicker(
      PIXI.Ticker as unknown as Parameters<typeof Live2DModel.registerTicker>[0]
    );
    // PixiJS v7 EventSystem calls DisplayObject.isInteractive() during hit-testing.
    // pixi-live2d-display extends Pixi v6 Container, so provide a safe v7 shim.
    const proto = Live2DModel.prototype as unknown as {
      isInteractive?: () => boolean;
      eventMode?: string;
    };
    if (typeof proto.isInteractive !== 'function') {
      proto.isInteractive = () => false;
    }
    if (proto.eventMode === undefined) {
      proto.eventMode = 'none';
    }
    tickerRegistered = true;
  }
}

export interface ActiveExpressionState {
  [code: string]: number; // 0 = off, >0..1 = intensity
}

interface Live2DStageProps {
  manifest: ParsedModelManifest | null;
  backdrop: BackdropTheme;
  downscale4k: boolean;
  idleMotionEnabled: boolean;
  autoBlinkEnabled: boolean;
  cursorTrackingEnabled: boolean;
  physicsEnabled: boolean;
  activeExpressions: ActiveExpressionState;
  lipSyncController: LipSyncController;
  cameraCommand?: CameraCommand | null;
  onZoomChange?: (zoom: number) => void;
  onTelemetry?: (telemetry: LiveTelemetry) => void;
  onModelError?: (error: string) => void;
  onModelReady?: () => void;
}

interface CoreModelExtended {
  setParameterValueById(id: string, value: number, weight?: number): void;
  addParameterValueById(id: string, value: number, weight?: number): void;
  multiplyParameterValueById(id: string, value: number, weight?: number): void;
  getParameterValueById(id: string): number;
}

export const Live2DStage: React.FC<Live2DStageProps> = ({
  manifest,
  backdrop,
  downscale4k,
  idleMotionEnabled,
  autoBlinkEnabled,
  cursorTrackingEnabled,
  physicsEnabled,
  activeExpressions,
  lipSyncController,
  cameraCommand,
  onZoomChange,
  onTelemetry,
  onModelError,
  onModelReady,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<string>('Initializing Live2D engine...');
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Live mutable refs read inside the 60fps Pixi ticker without recreating the WebGL app
  const activeExprRef = useRef<ActiveExpressionState>(activeExpressions);
  activeExprRef.current = activeExpressions;

  const flagsRef = useRef({
    idleMotionEnabled,
    autoBlinkEnabled,
    cursorTrackingEnabled,
    physicsEnabled,
  });
  flagsRef.current = {
    idleMotionEnabled,
    autoBlinkEnabled,
    cursorTrackingEnabled,
    physicsEnabled,
  };

  const exprDefsRef = useRef<ExpressionDefinition[]>([]);
  exprDefsRef.current = manifest?.expressions ?? [];

  const cameraRef = useRef({
    userZoom: 1,
    panX: 0,
    panY: 0,
    baseScale: 1,
    baseX: 0,
    baseY: 0,
  });

  const modelRef = useRef<Live2DModel | null>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const textureSizeLabelRef = useRef<string>(downscale4k ? '4096px Safe' : '8192px Native');

  const applyModelTransform = () => {
    const model = modelRef.current;
    const app = appRef.current;
    if (!model || !app) return;

    const w = app.screen.width;
    const h = app.screen.height;
    const rawW = model.internalModel.originalWidth || 2000;
    const rawH = model.internalModel.originalHeight || 2000;

    // Fit full upper body/character comfortably in viewport
    const fitScale = Math.min((w * 0.88) / rawW, (h * 0.96) / rawH);
    const scale = Math.max(0.05, fitScale * 1.12 * cameraRef.current.userZoom);
    cameraRef.current.baseScale = scale;
    cameraRef.current.baseX = w * 0.5 + cameraRef.current.panX;
    cameraRef.current.baseY = h * 0.56 + cameraRef.current.panY;

    model.anchor.set(0.5, 0.5);
    model.scale.set(scale);
    model.position.set(cameraRef.current.baseX, cameraRef.current.baseY);
    onZoomChange?.(cameraRef.current.userZoom);
  };

  // Handle programmatic camera commands (reset, zoomIn, zoomOut, presets)
  useEffect(() => {
    if (!cameraCommand) return;
    if (cameraCommand.type === 'reset') {
      cameraRef.current.userZoom = 1;
      cameraRef.current.panX = 0;
      cameraRef.current.panY = 0;
    } else if (cameraCommand.type === 'zoomIn') {
      cameraRef.current.userZoom = Math.min(2.8, cameraRef.current.userZoom * 1.15);
    } else if (cameraCommand.type === 'zoomOut') {
      cameraRef.current.userZoom = Math.max(0.55, cameraRef.current.userZoom / 1.15);
    } else if (cameraCommand.type === 'preset') {
      const targetZoom = cameraCommand.zoom ?? 1;
      cameraRef.current.userZoom = Math.max(0.55, Math.min(2.8, targetZoom));
      cameraRef.current.panX = 0;
      const h = appRef.current?.screen.height ?? window.innerHeight;
      cameraRef.current.panY = (cameraCommand.panYRatio ?? 0) * h;
    }
    applyModelTransform();
  }, [cameraCommand]);

  // Trigger or stop idle motion when toggled
  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    if (idleMotionEnabled) {
      void model.motion('Idle', 0);
    } else {
      model.internalModel.motionManager.stopAllMotions();
    }
  }, [idleMotionEnabled]);

  useEffect(() => {
    if (!manifest || !containerRef.current) return;
    ensureTickerRegistered();

    const container = containerRef.current;
    let disposed = false;
    let cleanupAssets: (() => void) | null = null;
    let loadedModel: Live2DModel | null = null;

    setIsModelLoaded(false);
    setContextLost(false);
    setLoadingProgress(
      downscale4k
        ? 'Downscaling 8K textures to 4K for WebGL...'
        : 'Loading 8K textures & Cubism 4 model...'
    );

    const app = new PIXI.Application({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      powerPreference: 'high-performance',
      resizeTo: container,
    });
    appRef.current = app;

    const canvas = app.view as HTMLCanvasElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
      onModelError?.(
        'WebGL context lost (likely GPU VRAM limit on 8K textures). Try enabling 4K Safe Texture mode in Settings.'
      );
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Smooth expression interpolation weights
    const currentWeights = new Map<string, number>();

    // Procedural auto-blink state
    const blinkState = {
      timer: 2.2,
      phase: 'open' as 'open' | 'closing' | 'opening',
      value: 1,
      doubleBlinkPending: false,
    };

    // Cached physics reference so we can toggle physics live
    let savedPhysics: unknown = null;

    // Telemetry throttle
    let lastTelemetryTime = performance.now();
    let currentEyeOpen = 1;

    // Pointer tracking
    const onPointerMove = (e: PointerEvent) => {
      if (!loadedModel || !flagsRef.current.cursorTrackingEnabled) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const faceCenterX = rect.left + rect.width * 0.5 + cameraRef.current.panX;
      const faceCenterY = rect.top + rect.height * 0.34 + cameraRef.current.panY;
      const normX = Math.max(-1, Math.min(1, (e.clientX - faceCenterX) / (rect.width * 0.42)));
      const normY = Math.max(-1, Math.min(1, -(e.clientY - faceCenterY) / (rect.height * 0.42)));
      loadedModel.internalModel.focusController.focus(normX, normY);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Mouse wheel zoom + drag pan on canvas
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let startPanX = 0;
    let startPanY = 0;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      cameraRef.current.userZoom = Math.max(
        0.55,
        Math.min(2.8, cameraRef.current.userZoom + delta)
      );
      applyModelTransform();
    };
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      startPanX = cameraRef.current.panX;
      startPanY = cameraRef.current.panY;
      canvas.style.cursor = 'grabbing';
    };
    const onWindowPointerMoveDrag = (e: PointerEvent) => {
      if (!isDragging) return;
      cameraRef.current.panX = startPanX + (e.clientX - dragStartX);
      cameraRef.current.panY = startPanY + (e.clientY - dragStartY);
      applyModelTransform();
    };
    const onWindowPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      canvas.style.cursor = 'grab';
    };

    canvas.style.cursor = 'grab';
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onWindowPointerMoveDrag);
    window.addEventListener('pointerup', onWindowPointerUp);

    const onResize = () => {
      app.resize();
      applyModelTransform();
    };
    window.addEventListener('resize', onResize);
    app.renderer.on('resize', applyModelTransform);
    const resizeObserver = new ResizeObserver(() => {
      app.resize();
      applyModelTransform();
    });
    resizeObserver.observe(container);

    // Load model asynchronously
    (async () => {
      try {
        const optimized = await prepareOptimizedModelSettings(
          manifest.modelUrl,
          manifest.model3Json,
          downscale4k
        );
        if (disposed) {
          optimized.cleanup();
          return;
        }
        cleanupAssets = optimized.cleanup;
        textureSizeLabelRef.current = optimized.textureSizeLabel;

        setLoadingProgress('Compiling Cubism 4 physics & shaders...');
        const model = await Live2DModel.from(optimized.settings, {
          autoInteract: false,
          autoUpdate: true,
        });

        if (disposed) {
          model.destroy({ texture: true, baseTexture: true });
          return;
        }

        loadedModel = model;
        modelRef.current = model;
        (model as unknown as { eventMode?: string; isInteractive?: () => boolean }).eventMode = 'none';
        (model as unknown as { isInteractive?: () => boolean }).isInteractive = () => false;
        optimizeLive2DBaseTextures(model.textures as unknown as PIXI.Texture[]);

        // Preserve physics instance so user can toggle physics live
        const internal = model.internalModel as unknown as {
          physics?: unknown;
          coreModel: CoreModelExtended;
          motionManager: { isFinished(): boolean };
          focusController: { focus(x: number, y: number, instant?: boolean): void };
          on(event: string, fn: () => void): void;
        };
        savedPhysics = internal.physics ?? null;

        // Hook right before Cubism model.update() to layer expressions, blink, and lip-sync
        internal.on('beforeModelUpdate', () => {
          const core = internal.coreModel;
          if (!core) return;

          const dtSec = Math.min(0.05, app.ticker.deltaMS / 1000 || 1 / 60);

          // 1. Toggle physics cleanly
          if (flagsRef.current.physicsEnabled) {
            if (!internal.physics && savedPhysics) {
              internal.physics = savedPhysics;
            }
          } else {
            if (internal.physics) {
              internal.physics = null;
            }
          }

          // 2. Keep Scene1 idle motion looping if enabled
          if (flagsRef.current.idleMotionEnabled && internal.motionManager.isFinished()) {
            void model.motion('Idle', 0);
          }

          // 3. Smooth multi-layer expression blending (supports intensity + simultaneous accessories/emotions)
          const targets = activeExprRef.current;
          for (const def of exprDefsRef.current) {
            const target = targets[def.code] ?? 0;
            const prev = currentWeights.get(def.code) ?? 0;
            const next = prev + (target - prev) * Math.min(1, dtSec * 10);
            const settled = Math.abs(next - target) < 0.002 ? target : next;
            currentWeights.set(def.code, settled);

            if (settled > 0.001) {
              for (const p of def.parameters) {
                if (p.Blend === 'Multiply') {
                  core.multiplyParameterValueById(p.Id, 1 + (p.Value - 1) * settled);
                } else if (p.Blend === 'Overwrite') {
                  core.setParameterValueById(p.Id, p.Value, settled);
                } else {
                  core.addParameterValueById(p.Id, p.Value * settled);
                }
              }
            }
          }

          // 4. Procedural auto-blink layered over Scene1.motion3.json
          if (flagsRef.current.autoBlinkEnabled) {
            if (blinkState.phase === 'open') {
              blinkState.timer -= dtSec;
              if (blinkState.timer <= 0) {
                blinkState.phase = 'closing';
                if (!blinkState.doubleBlinkPending && Math.random() < 0.22) {
                  blinkState.doubleBlinkPending = true;
                }
              }
            } else if (blinkState.phase === 'closing') {
              blinkState.value = Math.max(0, blinkState.value - dtSec * 13);
              if (blinkState.value <= 0) {
                blinkState.phase = 'opening';
              }
            } else if (blinkState.phase === 'opening') {
              blinkState.value = Math.min(1, blinkState.value + dtSec * 9.5);
              if (blinkState.value >= 1) {
                blinkState.phase = 'open';
                if (blinkState.doubleBlinkPending) {
                  blinkState.doubleBlinkPending = false;
                  blinkState.timer = 0.14;
                } else {
                  blinkState.timer = 2.4 + Math.random() * 3.2;
                }
              }
            }

            currentEyeOpen = blinkState.value;
            for (const eyeId of manifest.eyeBlinkIds) {
              core.setParameterValueById(eyeId, blinkState.value);
            }
          } else {
            currentEyeOpen = 1;
          }

          // 5. Center gaze smoothly if cursor tracking disabled
          if (!flagsRef.current.cursorTrackingEnabled) {
            internal.focusController.focus(0, 0);
          }

          // 6. Real-time Audio Lip-Sync (ParamMouthOpenY + ParamMouthForm)
          lipSyncController.applyToCoreModel(
            core,
            manifest.hasMouthOpenY,
            manifest.hasMouthForm
          );

          // 7. Throttled telemetry push (~10Hz)
          const now = performance.now();
          if (now - lastTelemetryTime >= 100 && onTelemetry) {
            lastTelemetryTime = now;
            const snap = lipSyncController.getSnapshot();
            onTelemetry({
              fps: Math.round(app.ticker.FPS),
              mouthOpenY: snap.mouthOpenY,
              mouthForm: snap.mouthForm,
              eyeOpen: currentEyeOpen,
              angleX: core.getParameterValueById('ParamAngleX'),
              angleY: core.getParameterValueById('ParamAngleY'),
              rmsVolume: snap.rmsVolume,
              textureSizeLabel: textureSizeLabelRef.current,
              zoom: cameraRef.current.userZoom,
            });
          }
        });

        app.stage.addChild(model as unknown as PIXI.DisplayObject);
        applyModelTransform();

        if (flagsRef.current.idleMotionEnabled) {
          void model.motion('Idle', 0);
        }

        setIsModelLoaded(true);
        onModelReady?.();
      } catch (err) {
        if (!disposed) {
          const message = err instanceof Error ? err.message : 'Failed to load Live2D model';
          onModelError?.(message);
        }
      }
    })();

    return () => {
      disposed = true;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onWindowPointerMoveDrag);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('resize', onResize);
      app.renderer.off('resize', applyModelTransform);
      resizeObserver.disconnect();
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      if (loadedModel) {
        loadedModel.destroy({ texture: true, baseTexture: true });
      }
      PIXI.utils.clearTextureCache();
      modelRef.current = null;
      app.destroy(true, { children: true, texture: true, baseTexture: true });
      appRef.current = null;
      cleanupAssets?.();
    };
  }, [manifest, downscale4k]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Backdrop Theme Layers */}
      {backdrop === 'studio-dark' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 50% 42%, #1d1d21 0%, #141415 58%, #0c0c0d 100%)',
          }}
        />
      )}

      {backdrop === 'cozy-room' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 65% 28%, #2a221b 0%, #181512 52%, #100e0c 100%)',
          }}
        />
      )}

      {backdrop === 'chroma-green' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: '#00FF00' }}
        />
      )}

      {/* PixiJS Live2D WebGL Canvas Mount */}
      <div ref={containerRef} className="relative z-10 w-full h-full" />

      {/* Loading Overlay */}
      {!isModelLoaded && !contextLost && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0f0f10]/85 backdrop-blur-sm">
          <div className="h-8 w-8 rounded-full border-2 border-[#ededed]/15 border-t-[#ededed] animate-spin mb-4" />
          <p className="text-sm font-medium text-[#ededed]">
            {loadingProgress}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-[#85858b]">
            Maya · Cubism 4 · {downscale4k ? '4096px Safe' : '8192px Native'}
          </p>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f0f10]/90 p-6">
          <div className="max-w-md rounded-2xl border border-[#ededed]/10 bg-[#19191b] p-6 text-center">
            <h3 className="text-base font-medium text-[#e5484d]">WebGL context lost</h3>
            <p className="mt-2 text-xs text-[#a1a1a6] leading-relaxed">
              Texture memory was exhausted while rendering 8192×8192 textures.
              Open Model &amp; Physics or Settings and enable 4096px Safe mode.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
