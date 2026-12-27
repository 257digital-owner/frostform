import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { ENGINE_OPTIONS, FAMILY_LABEL, PROMPT_SUGGESTIONS, STYLE_OPTIONS } from '../src/data';
import type { ModelDetail, ModelSpec, ModelStats, ModelStyle, ShapeFamily } from '../src/types';
import { buildModel, computeStats, disposeModel, generateModelSpec } from '../src/three/procedural';
import { build3MF, buildBinarySTL, buildOBJ, collectCadTriangles } from '../src/three/exportCad';
import { slugify } from '../src/three/exportGlb';

/**
 * Node wrapper around the same procedural engine the browser studio uses.
 * The engine only needs Three.js math and geometry, so it runs headless here.
 * Three's GLTFExporter asks for FileReader when it packs a binary GLB, which
 * Node does not provide, so a small Blob-based shim is installed once.
 */
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsArrayBuffer(blob: Blob): void {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    }, (error) => this.onerror?.(error));
  }

  readAsDataURL(blob: Blob): void {
    blob.arrayBuffer().then((buffer) => {
      const base64 = Buffer.from(buffer).toString('base64');
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${base64}`;
      this.onloadend?.();
    }, (error) => this.onerror?.(error));
  }
}

const globalScope = globalThis as unknown as { FileReader?: unknown };
if (typeof globalScope.FileReader === 'undefined') {
  globalScope.FileReader = NodeFileReader;
}

export const API_VERSION = '1.0.0';
export const DEFAULT_SITE_URL = 'https://257digital-owner.github.io/frostform';

export const OUTPUT_FORMATS = ['glb', 'stl', 'obj', '3mf'] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];
export type ResponseFormat = OutputFormat | 'json';

export const FORMAT_INFO: Record<OutputFormat, { mime: string; label: string; use: string }> = {
  glb: {
    mime: 'model/gltf-binary',
    label: 'GLB',
    use: 'Game engines, Blender and any glTF viewer. Materials included.',
  },
  stl: {
    mime: 'model/stl',
    label: 'STL',
    use: 'CAD and 3D printing. Millimeters, Z-up, base at 0, longest side 100 mm.',
  },
  obj: {
    mime: 'model/obj',
    label: 'OBJ',
    use: 'CAD and mesh tools. Millimeters, Z-up, base at 0, longest side 100 mm.',
  },
  '3mf': {
    mime: 'model/3mf',
    label: '3MF',
    use: 'Modern slicers. Millimeters, Z-up, base at 0, longest side 100 mm.',
  },
};

const VALID_STYLES: ModelStyle[] = STYLE_OPTIONS.map((option) => option.id);
const VALID_ENGINES = ENGINE_OPTIONS.map((option) => option.id);
const VALID_DETAILS: ModelDetail[] = ['high', 'medium', 'low'];
const MAX_PROMPT_LENGTH = 1200;

const FAMILY_EXAMPLES: Record<ShapeFamily, string> = {
  dragon: 'a fire dragon with spread wings',
  golem: 'a moss golem made of stones',
  robot: 'a retro robot with a glowing visor',
  rocket: 'a toy rocket with red fins',
  ship: 'a pirate ship with sails',
  train: 'a steam train',
  plane: 'a propeller airplane',
  tree: 'an oak tree',
  blade: 'a rune sword',
  mushroom: 'a cozy mushroom house',
  potion: 'a glowing potion bottle',
  tower: 'a castle on a hill',
  vehicle: 'a race car',
  character: 'a forest wizard with a staff',
  critter: 'a golden retriever',
  food: 'a birthday cake with candles',
  plant: 'a potted flower',
  aquatic: 'a blue whale',
  object: 'a snowman with a hat',
  relic: 'a floating crystal artifact',
  relief: 'upload an image in the studio',
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface GenerateInput {
  prompt?: unknown;
  format?: unknown;
  style?: unknown;
  engine?: unknown;
  detail?: unknown;
  title?: unknown;
  colors?: unknown;
  seed?: unknown;
}

export interface NormalizedOptions {
  prompt: string;
  style?: ModelStyle;
  engine: string;
  detail: ModelDetail;
  title?: string;
  colors?: [string, string, string];
  seed?: number;
}

export interface ModelSummary {
  title: string;
  prompt: string;
  family: ShapeFamily;
  familyLabel: string;
  style: ModelStyle;
  engine: string;
  engineName: string;
  detail: ModelDetail;
  colors: [string, string, string];
  seed: number;
  stats: ModelStats;
  workspaceUrl: string;
}

export interface ModelArtifact {
  summary: ModelSummary;
  format: OutputFormat;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export function siteUrl(): string {
  return (process.env.FROSTFORM_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

export function workspaceUrlFor(prompt: string): string {
  return `${siteUrl()}/workspace?prompt=${encodeURIComponent(prompt)}`;
}

export function parseColors(raw: unknown): [string, string, string] | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  let parts: unknown[];
  if (typeof raw === 'string') parts = raw.split(',');
  else if (Array.isArray(raw)) parts = raw;
  else throw new ApiError(400, 'colors must be an array of three hex colors or a comma-separated string.');
  if (parts.length !== 3) {
    throw new ApiError(400, 'colors needs exactly three hex values: primary, secondary, accent.');
  }
  const colors = parts.map((part) => {
    if (typeof part !== 'string') throw new ApiError(400, 'Each color must be a hex string like #ffcc00.');
    const match = /^#?([0-9a-fA-F]{6})$/.exec(part.trim());
    if (!match) throw new ApiError(400, `Color "${part.trim()}" is not valid. Use hex like #ffcc00.`);
    return `#${match[1].toLowerCase()}`;
  });
  return colors as [string, string, string];
}

function parseSeed(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const value = typeof raw === 'string' ? Number(raw.trim()) : raw;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 4294967295) {
    throw new ApiError(400, 'seed must be an integer from 0 to 4294967295.');
  }
  return value;
}

function parseTitle(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') throw new ApiError(400, 'title must be a string.');
  const title = raw.trim();
  if (!title) return undefined;
  if (title.length > 80) throw new ApiError(400, 'title must be 80 characters or fewer.');
  return title;
}

export function normalizeGenerateOptions(raw: GenerateInput): NormalizedOptions {
  if (typeof raw.prompt !== 'string' || !raw.prompt.trim()) {
    throw new ApiError(400, 'prompt is required. Send a text description, for example "a golden retriever".');
  }
  const prompt = raw.prompt.trim();
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new ApiError(400, `prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`);
  }

  const engine = raw.engine === undefined || raw.engine === null || raw.engine === '' ? 'flagship' : String(raw.engine).trim().toLowerCase();
  if (!VALID_ENGINES.includes(engine)) {
    throw new ApiError(400, `engine "${String(raw.engine)}" is not supported. Use one of: ${VALID_ENGINES.join(', ')}.`);
  }

  const engineDetail: ModelDetail = engine === 'flagship' ? 'high' : engine === 'balanced' ? 'medium' : 'low';
  let detail: ModelDetail = engineDetail;
  if (raw.detail !== undefined && raw.detail !== null && raw.detail !== '') {
    const value = String(raw.detail).trim().toLowerCase() as ModelDetail;
    if (!VALID_DETAILS.includes(value)) {
      throw new ApiError(400, `detail "${String(raw.detail)}" is not supported. Use one of: ${VALID_DETAILS.join(', ')}.`);
    }
    detail = value;
  }

  let style: ModelStyle | undefined;
  if (raw.style !== undefined && raw.style !== null && raw.style !== '') {
    const value = String(raw.style).trim().toLowerCase() as ModelStyle;
    if (!VALID_STYLES.includes(value)) {
      throw new ApiError(400, `style "${String(raw.style)}" is not supported. Use one of: ${VALID_STYLES.join(', ')}.`);
    }
    style = value;
  }
  // Match the studio: the light engine makes low poly models unless a different style is asked for.
  if (engine === 'lowpoly') {
    if (!style || style === 'realistic') style = 'lowpoly';
  }

  return {
    prompt,
    style,
    engine,
    detail,
    title: parseTitle(raw.title),
    colors: parseColors(raw.colors),
    seed: parseSeed(raw.seed),
  };
}

export function normalizeFormat(raw: unknown, fallback: ResponseFormat = 'json'): ResponseFormat {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'format must be one of: json, glb, stl, obj, 3mf.');
  }
  const value = raw.trim().toLowerCase().replace(/^\./, '');
  if (value === 'json' || (OUTPUT_FORMATS as readonly string[]).includes(value)) {
    return value as ResponseFormat;
  }
  throw new ApiError(400, `format "${raw}" is not supported. Use one of: json, glb, stl, obj, 3mf.`);
}

function buildSummary(spec: ModelSpec, opts: NormalizedOptions, stats: ModelStats): ModelSummary {
  return {
    title: spec.title,
    prompt: spec.prompt,
    family: spec.family,
    familyLabel: FAMILY_LABEL[spec.family],
    style: spec.style,
    engine: opts.engine,
    engineName: ENGINE_OPTIONS.find((option) => option.id === opts.engine)?.name ?? opts.engine,
    detail: opts.detail,
    colors: spec.colors,
    seed: spec.seed,
    stats,
    workspaceUrl: workspaceUrlFor(spec.prompt),
  };
}

function specOptions(opts: NormalizedOptions) {
  return {
    style: opts.style,
    detail: opts.detail,
    title: opts.title,
    colors: opts.colors,
    seed: opts.seed,
  };
}

/** Build the model in memory and return its details without exporting a file. */
export function previewModel(input: GenerateInput): ModelSummary {
  const opts = normalizeGenerateOptions(input);
  const spec = generateModelSpec(opts.prompt, specOptions(opts));
  const root = buildModel(spec);
  try {
    root.updateMatrixWorld(true);
    return buildSummary(spec, opts, computeStats(root));
  } finally {
    disposeModel(root);
  }
}

/** Build the model and encode it in the requested file format. */
export async function generateArtifact(input: GenerateInput, format: OutputFormat): Promise<ModelArtifact> {
  if (!OUTPUT_FORMATS.includes(format)) {
    throw new ApiError(400, `format "${String(format)}" is not supported. Use one of: ${OUTPUT_FORMATS.join(', ')}.`);
  }
  const opts = normalizeGenerateOptions(input);
  const spec = generateModelSpec(opts.prompt, specOptions(opts));
  const root = buildModel(spec);
  root.updateMatrixWorld(true);
  try {
    const stats = computeStats(root);
    let bytes: Uint8Array;
    if (format === 'glb') {
      const exporter = new GLTFExporter();
      const result = (await exporter.parseAsync(root, { binary: true, onlyVisible: true })) as ArrayBuffer;
      bytes = new Uint8Array(result);
    } else {
      const cad = collectCadTriangles(root);
      const blob = format === 'stl'
        ? buildBinarySTL(cad, spec.title)
        : format === 'obj'
          ? buildOBJ(cad, spec.title)
          : build3MF(cad, spec.title);
      bytes = new Uint8Array(await blob.arrayBuffer());
    }
    return {
      summary: buildSummary(spec, opts, stats),
      format,
      filename: `${slugify(spec.title)}.${format}`,
      mimeType: FORMAT_INFO[format].mime,
      bytes,
    };
  } finally {
    disposeModel(root);
  }
}

export function listFamilies() {
  return (Object.keys(FAMILY_LABEL) as ShapeFamily[])
    .filter((id) => id !== 'relief')
    .map((id) => ({ id, label: FAMILY_LABEL[id], example: FAMILY_EXAMPLES[id] }));
}

export function listStyles() {
  return STYLE_OPTIONS.map((option) => ({ id: option.id, label: option.label, note: option.note }));
}

export function listEngines() {
  return ENGINE_OPTIONS.map((option) => ({ id: option.id, name: option.name, badge: option.badge, note: option.note }));
}

export function listFormats() {
  return OUTPUT_FORMATS.map((id) => ({ id, ...FORMAT_INFO[id] }));
}

export function listExamples() {
  return PROMPT_SUGGESTIONS.map((item) => ({ label: item.label, prompt: item.prompt }));
}
