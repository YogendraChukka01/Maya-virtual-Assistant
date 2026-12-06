import * as PIXI from 'pixi.js';
import { Cubism4ModelSettings } from 'pixi-live2d-display/cubism4';

export interface OptimizedModelSource {
  settings: Cubism4ModelSettings;
  cleanup: () => void;
  textureSizeLabel: string;
}

/**
 * Downscales an image blob if either dimension exceeds maxDimension (e.g., 4096px)
 * so mobile or low-VRAM WebGL contexts don't crash on 8192x8192 textures.
 */
async function downscaleTextureToBlobUrl(
  url: string,
  maxDimension: number
): Promise<{ blobUrl: string; width: number; height: number }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch texture ${url}: ${response.status}`);
  }
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  const srcWidth = bitmap.width;
  const srcHeight = bitmap.height;

  if (srcWidth <= maxDimension && srcHeight <= maxDimension) {
    bitmap.close();
    return {
      blobUrl: URL.createObjectURL(blob),
      width: srcWidth,
      height: srcHeight,
    };
  }

  const scale = Math.min(maxDimension / srcWidth, maxDimension / srcHeight);
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not create 2D canvas context for texture downscale');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const resizedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))),
      'image/png'
    );
  });

  return {
    blobUrl: URL.createObjectURL(resizedBlob),
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Builds a Cubism4ModelSettings instance, optionally pre-downscaling 8K textures
 * to 4096px before WebGL texture upload.
 */
export async function prepareOptimizedModelSettings(
  modelUrl: string,
  rawModel3Json: Record<string, unknown>,
  downscale4k: boolean
): Promise<OptimizedModelSource> {
  const clonedJson = structuredClone(rawModel3Json) as unknown as ConstructorParameters<
    typeof Cubism4ModelSettings
  >[0];
  clonedJson.url = modelUrl;

  const settings = new Cubism4ModelSettings(clonedJson);
  const createdBlobUrls: string[] = [];
  const textureOverrides = new Map<string, string>();
  let textureSizeLabel = '8192px Native';

  if (downscale4k && settings.textures.length > 0) {
    const maxDim = 4096;
    const results = await Promise.all(
      settings.textures.map(async (texRelPath) => {
        const resolvedUrl = Cubism4ModelSettings.prototype.resolveURL.call(settings, texRelPath);
        const result = await downscaleTextureToBlobUrl(resolvedUrl, maxDim);
        createdBlobUrls.push(result.blobUrl);
        textureOverrides.set(texRelPath, result.blobUrl);
        return result;
      })
    );

    const maxW = Math.max(...results.map((r) => r.width));
    textureSizeLabel = `${maxW}px Safe`;

    settings.resolveURL = function resolveOptimizedURL(path: string): string {
      const override = textureOverrides.get(path);
      if (override) return override;
      return Cubism4ModelSettings.prototype.resolveURL.call(this, path);
    };
  }

  return {
    settings,
    textureSizeLabel,
    cleanup: () => {
      for (const blobUrl of createdBlobUrls) {
        URL.revokeObjectURL(blobUrl);
      }
    },
  };
}

/**
 * Configures PixiJS BaseTextures with clean mipmapping and linear filtering
 * to eliminate aliasing/shimmering on high-resolution Live2D artwork.
 */
export function optimizeLive2DBaseTextures(textures: PIXI.Texture[]): void {
  for (const texture of textures) {
    const base = texture.baseTexture;
    if (!base) continue;
    base.mipmap = PIXI.MIPMAP_MODES.ON;
    base.scaleMode = PIXI.SCALE_MODES.LINEAR;
    base.wrapMode = PIXI.WRAP_MODES.CLAMP;
    base.update();
  }
}
