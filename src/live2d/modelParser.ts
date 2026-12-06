import type {
  ExpressionCategory,
  ExpressionDefinition,
  ExpressionParameterDef,
  ModelParameterInfo,
  ParsedModelManifest,
} from '../types/vtuber';

export const MODEL_URL = '/models/maya/maya.model3.json';
export const MODEL_BASE_PATH = '/models/maya/';
const CUSTOM_LABELS_STORAGE_KEY = 'maya_custom_expression_labels_v1';

interface DefaultExpressionMeta {
  defaultLabel: string;
  category: ExpressionCategory;
  hotkey?: string;
}

/**
 * Default human-readable labels derived from maya.vtube.json and .exp3.json definitions.
 */
export const DEFAULT_EXPRESSION_META: Record<string, DefaultExpressionMeta> = {
  x: { defaultLabel: 'Heart Eyes (Love / Affection)', category: 'emotion', hotkey: 'S' },
  xx: { defaultLabel: 'Star Eyes (Excited / Sparkle)', category: 'emotion', hotkey: 'D' },
  ku: { defaultLabel: 'Crying (Sad / Tears)', category: 'emotion', hotkey: 'R' },
  sq: { defaultLabel: 'Angry (Pout / Annoyed)', category: 'emotion', hotkey: 'A' },
  h: { defaultLabel: 'Dark Face (Gloomy / Embarrassed)', category: 'emotion', hotkey: 'W' },
  cw: { defaultLabel: 'Little Ghost (Familiar)', category: 'accessory', hotkey: 'Q' },
  fz: { defaultLabel: 'Magic Wand (Summon Staff)', category: 'accessory', hotkey: 'C' },
  hdj: { defaultLabel: 'Ribbon Bow Toggle', category: 'accessory', hotkey: 'E' },
  mz: { defaultLabel: 'Witch Hat Toggle', category: 'accessory', hotkey: 'V' },
  yj: { defaultLabel: 'Glasses Toggle', category: 'accessory', hotkey: 'F' },
  zs1: { defaultLabel: 'Gaming Pose (Controller)', category: 'pose', hotkey: 'Z' },
  zs2: { defaultLabel: 'Microphone Pose (Singing)', category: 'pose', hotkey: 'X' },
};

const KNOWN_EXPRESSION_CODES = [
  'cw',
  'fz',
  'h',
  'hdj',
  'ku',
  'mz',
  'sq',
  'x',
  'xx',
  'yj',
  'zs1',
  'zs2',
];

export function loadCustomExpressionLabels(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CUSTOM_LABELS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomExpressionLabels(labels: Record<string, string>): void {
  try {
    localStorage.setItem(CUSTOM_LABELS_STORAGE_KEY, JSON.stringify(labels));
  } catch {
    // Ignore storage quota errors
  }
}

interface RawModel3Json {
  Version?: number;
  FileReferences?: {
    Moc?: string;
    Textures?: string[];
    Physics?: string;
    DisplayInfo?: string;
    Motions?: Record<string, Array<{ File: string }>>;
    Expressions?: Array<{ Name?: string; File: string }>;
  };
  Groups?: Array<{
    Target?: string;
    Name?: string;
    Ids?: string[];
  }>;
}

interface RawCdi3Json {
  Parameters?: Array<{
    Id: string;
    GroupId?: string;
    Name?: string;
  }>;
}

interface RawVtubeJson {
  Hotkeys?: Array<{
    Name?: string;
    Action?: string;
    File?: string;
    Triggers?: { Trigger1?: string };
  }>;
}

interface RawExp3Json {
  Type?: string;
  Parameters?: ExpressionParameterDef[];
}

export async function parseLive2DModelManifest(
  modelUrl = MODEL_URL,
  basePath = MODEL_BASE_PATH
): Promise<ParsedModelManifest> {
  const modelRes = await fetch(modelUrl);
  if (!modelRes.ok) {
    throw new Error(`Failed to fetch model3.json (${modelRes.status})`);
  }
  const model3Json = (await modelRes.json()) as RawModel3Json;

  // Parse DisplayInfo (.cdi3.json)
  let parameters: ModelParameterInfo[] = [];
  const displayInfoRel = model3Json.FileReferences?.DisplayInfo;
  if (displayInfoRel) {
    try {
      const cdiRes = await fetch(`${basePath}${displayInfoRel}`);
      if (cdiRes.ok) {
        const cdiJson = (await cdiRes.json()) as RawCdi3Json;
        parameters = (cdiJson.Parameters ?? []).map((p) => ({
          id: p.Id,
          name: p.Name ?? p.Id,
          groupId: p.GroupId ?? '',
        }));
      }
    } catch {
      // Optional metadata
    }
  }

  // Parse optional VTube Studio config (.vtube.json) for native expression names/hotkeys
  const vtubeHotkeyMap = new Map<string, { nativeName: string; hotkey?: string }>();
  try {
    const vtubeRes = await fetch(`${basePath}maya.vtube.json`);
    if (vtubeRes.ok) {
      const vtubeJson = (await vtubeRes.json()) as RawVtubeJson;
      for (const hk of vtubeJson.Hotkeys ?? []) {
        if (hk.Action === 'ToggleExpression' && hk.File) {
          vtubeHotkeyMap.set(hk.File, {
            nativeName: hk.Name ?? hk.File,
            hotkey: hk.Triggers?.Trigger1 || undefined,
          });
        }
      }
    }
  } catch {
    // Optional metadata
  }

  // Gather expression list from model3.json or fallback to known codes
  const declaredExpressions = model3Json.FileReferences?.Expressions ?? [];
  const exprEntries =
    declaredExpressions.length > 0
      ? declaredExpressions.map((e) => ({
          code: e.Name ?? e.File.replace(/\.exp3\.json$/i, ''),
          file: e.File,
        }))
      : KNOWN_EXPRESSION_CODES.map((code) => ({
          code,
          file: `${code}.exp3.json`,
        }));

  const customLabels = loadCustomExpressionLabels();

  const expressions: ExpressionDefinition[] = await Promise.all(
    exprEntries.map(async ({ code, file }) => {
      let expParams: ExpressionParameterDef[] = [];
      try {
        const expRes = await fetch(`${basePath}${file}`);
        if (expRes.ok) {
          const expJson = (await expRes.json()) as RawExp3Json;
          expParams = expJson.Parameters ?? [];
        }
      } catch {
        // Fallback to empty param list
      }

      const meta = DEFAULT_EXPRESSION_META[code];
      const vtubeMeta = vtubeHotkeyMap.get(file);
      const defaultLabel = meta?.defaultLabel ?? vtubeMeta?.nativeName ?? code;

      return {
        code,
        file,
        defaultLabel,
        customLabel: customLabels[code] || defaultLabel,
        nativeName: vtubeMeta?.nativeName,
        hotkey: meta?.hotkey ?? vtubeMeta?.hotkey,
        category: meta?.category ?? 'emotion',
        parameters: expParams,
      };
    })
  );

  // Verify LipSync & EyeBlink parameters from Groups + cdi3.json
  const groups = model3Json.Groups ?? [];
  const eyeBlinkGroup = groups.find((g) => g.Name === 'EyeBlink');
  const lipSyncGroup = groups.find((g) => g.Name === 'LipSync');

  const paramIdSet = new Set(parameters.map((p) => p.id));
  const hasMouthOpenY = paramIdSet.size > 0 ? paramIdSet.has('ParamMouthOpenY') : true;
  const hasMouthForm = paramIdSet.size > 0 ? paramIdSet.has('ParamMouthForm') : true;

  const eyeBlinkIds =
    eyeBlinkGroup?.Ids && eyeBlinkGroup.Ids.length > 0
      ? eyeBlinkGroup.Ids
      : ['ParamEyeLOpen', 'ParamEyeROpen'];

  const lipSyncIds =
    lipSyncGroup?.Ids && lipSyncGroup.Ids.length > 0
      ? lipSyncGroup.Ids
      : ['ParamMouthOpenY'];

  const idleMotionFile = model3Json.FileReferences?.Motions?.Idle?.[0]?.File ?? 'Scene1.motion3.json';

  return {
    modelUrl,
    basePath,
    modelName: 'Maya',
    model3Json: model3Json as Record<string, unknown>,
    textures: model3Json.FileReferences?.Textures ?? [],
    idleMotionFile,
    expressions,
    parameters,
    hasMouthOpenY,
    hasMouthForm,
    eyeBlinkIds,
    lipSyncIds,
  };
}
