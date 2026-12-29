import { ENGINE_OPTIONS, FAMILY_LABEL, PROMPT_SUGGESTIONS, STYLE_OPTIONS } from '../src/data';
import type { ModelDetail, ModelRescale, ModelSpec, ModelStats, ModelStyle, ReliefStyle, ShapeFamily } from '../src/types';
import { analyzeImage, parseImageInput, type ParsedImage } from './image';
import { decodeRecipe, encodeRecipe, type RecipeMeta } from './recipe';
import { buildModel, computeStats, disposeModel, generateModelSpec } from '../src/three/procedural';
import { build3MF, buildBinarySTL, buildOBJ, collectCadTriangles } from '../src/three/exportCad';
import { hasTurnaroundViews } from '../src/three/imageGrid';
import { slugify } from '../src/three/exportGlb';
import { encodeGlb } from '../src/three/glb/encode';
import {
  DEFAULT_GAME_TRIANGLES,
  GAME_TRIANGLE_MAX,
  GAME_TRIANGLE_MIN,
  buildGameReadyMesh,
} from '../src/three/gameMesh';

/**
 * Node wrapper around the same procedural engine the browser studio uses.
 * The engine only needs Three.js math and geometry, so it runs headless here.
 * GLB files are packed by Frostform's own encoder (src/three/glb), which needs
 * no browser APIs.
 */
export const API_VERSION = '1.0.0';
/** How long a generated file and its signed download link stay valid. */
export const FILE_TTL_MS = 60 * 60 * 1000;
export const DEFAULT_SITE_URL = 'https://257digital-owner.github.io/frostform';

export const OUTPUT_FORMATS = ['glb', 'game', 'stl', 'obj', '3mf'] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];
export type ResponseFormat = OutputFormat | 'json';

export const FORMAT_INFO: Record<OutputFormat, { mime: string; label: string; use: string }> = {
  glb: {
    mime: 'model/gltf-binary',
    label: 'GLB',
    use: 'Game engines, Blender and any glTF viewer. Materials included.',
  },
  game: {
    mime: 'model/gltf-binary',
    label: 'Game GLB',
    use: 'Game engines. One merged static mesh, reduced to the polys budget (default 10,000 triangles), with UVs, vertex colours and crease-aware normals.',
  },
  stl: {
    mime: 'model/stl',
    label: 'STL',
    use: 'CAD and 3D printing. Millimeters, Z-up, base at 0, longest side 100 mm (set size_mm to change).',
  },
  obj: {
    mime: 'model/obj',
    label: 'OBJ',
    use: 'CAD and mesh tools. Millimeters, Z-up, base at 0, longest side 100 mm (set size_mm to change).',
  },
  '3mf': {
    mime: 'model/3mf',
    label: '3MF',
    use: 'Modern slicers. Millimeters, Z-up, base at 0, longest side 100 mm (set size_mm to change).',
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
  relief: 'send an image with the generate request',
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
  image?: unknown;
  relief_style?: unknown;
  relief_depth?: unknown;
  remove_background?: unknown;
  size_mm?: unknown;
  stretch?: unknown;
  polys?: unknown;
}

export interface NormalizedOptions {
  prompt: string;
  style?: ModelStyle;
  engine: string;
  detail: ModelDetail;
  title?: string;
  colors?: [string, string, string];
  seed?: number;
  image?: ParsedImage;
  reliefStyle: ReliefStyle;
  reliefDepth: number;
  removeBackground: boolean;
  sizeMm?: number;
  stretch?: [number, number, number];
  polys: number;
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
  relief?: { style: ReliefStyle; depth: number };
  rescale?: ModelRescale;
}

export interface ModelArtifact {
  summary: ModelSummary;
  format: OutputFormat;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
  /** Signed build recipe for MCP download links, so the file can be rebuilt after a restart. */
  recipe?: string;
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

function parseBoolean(raw: unknown, fallback: boolean, name: string): boolean {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const value = raw.trim().toLowerCase();
    if (value === 'true' || value === '1' || value === 'yes') return true;
    if (value === 'false' || value === '0' || value === 'no') return false;
  }
  throw new ApiError(400, `${name} must be true or false.`);
}

function parseNumberInRange(raw: unknown, min: number, max: number, name: string, fallback: number): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const value = typeof raw === 'string' ? Number(raw.trim()) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new ApiError(400, `${name} must be a number from ${min} to ${max}.`);
  }
  return value;
}

function parsePolys(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_GAME_TRIANGLES;
  const value = typeof raw === 'string' ? Number(raw.trim()) : raw;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < GAME_TRIANGLE_MIN || value > GAME_TRIANGLE_MAX) {
    throw new ApiError(400, `polys must be an integer from ${GAME_TRIANGLE_MIN} to ${GAME_TRIANGLE_MAX}.`);
  }
  return value;
}

function parseStretch(raw: unknown): [number, number, number] | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parts = typeof raw === 'string' ? raw.split(',') : Array.isArray(raw) ? raw : null;
  if (!parts || parts.length !== 3) {
    throw new ApiError(400, 'stretch must be three numbers: [x, y, z], each from 0.25 to 4.');
  }
  const values = parts.map((part) => {
    const value = typeof part === 'string' ? Number(part.trim()) : part;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0.25 || value > 4) {
      throw new ApiError(400, 'stretch must be three numbers: [x, y, z], each from 0.25 to 4.');
    }
    return value;
  });
  return values as [number, number, number];
}

export function normalizeGenerateOptions(raw: GenerateInput): NormalizedOptions {
  let image: ParsedImage | undefined;
  try {
    image = parseImageInput(raw.image);
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : 'image is not valid.');
  }
  const rawPrompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
  if (!image && !rawPrompt) {
    throw new ApiError(400, 'prompt is required. Send a text description, for example "a golden retriever", or send an image.');
  }
  if (rawPrompt.length > MAX_PROMPT_LENGTH) {
    throw new ApiError(400, `prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`);
  }
  const prompt = rawPrompt || 'A 3D relief built from the uploaded image';

  let reliefStyle: ReliefStyle = 'sculpted';
  if (raw.relief_style !== undefined && raw.relief_style !== null && raw.relief_style !== '') {
    const value = String(raw.relief_style).trim().toLowerCase();
    if (value !== 'sculpted' && value !== 'flat') {
      throw new ApiError(400, `relief_style "${String(raw.relief_style)}" is not supported. Use one of: sculpted, flat.`);
    }
    reliefStyle = value;
  }
  const reliefDepth = parseNumberInRange(raw.relief_depth, 0.4, 2, 'relief_depth', 1);
  const removeBackground = parseBoolean(raw.remove_background, true, 'remove_background');
  const sizeMm = raw.size_mm === undefined || raw.size_mm === null || raw.size_mm === ''
    ? undefined
    : parseNumberInRange(raw.size_mm, 10, 400, 'size_mm', 100);
  const stretch = parseStretch(raw.stretch);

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
    image,
    reliefStyle,
    reliefDepth,
    removeBackground,
    sizeMm,
    stretch,
    polys: parsePolys(raw.polys),
  };
}

export function normalizeFormat(raw: unknown, fallback: ResponseFormat = 'json'): ResponseFormat {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string') {
    throw new ApiError(400, `format must be one of: json, ${OUTPUT_FORMATS.join(', ')}.`);
  }
  const value = raw.trim().toLowerCase().replace(/^\./, '');
  if (value === 'json' || (OUTPUT_FORMATS as readonly string[]).includes(value)) {
    return value as ResponseFormat;
  }
  throw new ApiError(400, `format "${raw}" is not supported. Use one of: json, ${OUTPUT_FORMATS.join(', ')}.`);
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
    relief: spec.relief,
    rescale: spec.rescale,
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

function rescaleFor(opts: NormalizedOptions): ModelRescale | undefined {
  if (opts.sizeMm === undefined && !opts.stretch) return undefined;
  const [x, y, z] = opts.stretch ?? [1, 1, 1];
  return { sizeMm: opts.sizeMm ?? 100, x, y, z };
}

/** Build the model spec, including headless image analysis when an image is sent. */
async function prepareSpec(opts: NormalizedOptions): Promise<ModelSpec> {
  const rescale = rescaleFor(opts);
  if (opts.image) {
    let analyzed;
    try {
      analyzed = await analyzeImage(opts.image, { detail: opts.detail, removeBackground: opts.removeBackground });
    } catch (error) {
      throw new ApiError(400, error instanceof Error ? error.message : 'image could not be processed.');
    }
    return generateModelSpec(opts.prompt, {
      source: 'image',
      style: opts.style,
      detail: opts.detail,
      family: 'relief',
      title: opts.title ?? 'Image Relief',
      colors: opts.colors ?? analyzed.colors,
      seed: opts.seed,
      imageDataUrl: analyzed.dataUrl,
      imageModel: analyzed.model,
      relief: { style: opts.reliefStyle, depth: opts.reliefDepth },
      rescale,
    });
  }
  return generateModelSpec(opts.prompt, { ...specOptions(opts), rescale });
}

/** Build the model in memory and return its details without exporting a file. */
export async function previewModel(input: GenerateInput): Promise<ModelSummary> {
  const opts = normalizeGenerateOptions(input);
  const spec = await prepareSpec(opts);
  const root = buildModel(spec);
  try {
    root.updateMatrixWorld(true);
    return buildSummary(spec, opts, computeStats(root));
  } finally {
    disposeModel(root);
  }
}

/** Build a prepared spec and encode it in the requested file format. */
async function buildArtifact(opts: NormalizedOptions, spec: ModelSpec, format: OutputFormat): Promise<ModelArtifact> {
  const root = buildModel(spec);
  root.updateMatrixWorld(true);
  try {
    let stats = computeStats(root);
    let bytes: Uint8Array;
    let filename = `${slugify(spec.title)}.${format}`;
    if (format === 'glb') {
      bytes = encodeGlb(root);
    } else if (format === 'game') {
      const game = buildGameReadyMesh(root, { triangleBudget: opts.polys });
      try {
        bytes = encodeGlb(game.mesh);
      } finally {
        game.mesh.geometry.dispose();
        const materials = Array.isArray(game.mesh.material) ? game.mesh.material : [game.mesh.material];
        materials.forEach((material) => material.dispose());
      }
      stats = game.stats;
      filename = `${slugify(spec.title)}-game.glb`;
    } else {
      if (spec.family === 'relief' && spec.imageModel && !hasTurnaroundViews(spec.imageModel)) {
        // Image reliefs stand upright in the viewer. Lay them flat for CAD so the image
        // sits on the print bed, matching the studio export. Turnaround 3D forms stay upright.
        root.rotation.x = -Math.PI / 2;
        root.updateMatrixWorld(true);
      }
      const cad = collectCadTriangles(root, spec.rescale?.sizeMm ?? 100);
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
      filename,
      mimeType: FORMAT_INFO[format].mime,
      bytes,
    };
  } finally {
    disposeModel(root);
  }
}

/** Build the model and encode it in the requested file format. */
export async function generateArtifact(
  input: GenerateInput,
  format: OutputFormat,
  options: { recipe?: boolean } = {},
): Promise<ModelArtifact> {
  if (!OUTPUT_FORMATS.includes(format)) {
    throw new ApiError(400, `format "${String(format)}" is not supported. Use one of: ${OUTPUT_FORMATS.join(', ')}.`);
  }
  const opts = normalizeGenerateOptions(input);
  const spec = await prepareSpec(opts);
  const artifact = await buildArtifact(opts, spec, format);
  if (options.recipe) {
    const meta: RecipeMeta = {
      format,
      prompt: spec.prompt,
      title: spec.title,
      style: spec.style,
      engine: opts.engine,
      detail: opts.detail,
      colors: spec.colors,
      seed: spec.seed,
      relief: spec.relief,
      rescale: spec.rescale,
      polys: format === 'game' ? opts.polys : undefined,
      expiresAt: Math.floor((Date.now() + FILE_TTL_MS) / 1000),
    };
    artifact.recipe = encodeRecipe(meta, spec.imageModel, format === 'glb' || format === 'game');
  }
  return artifact;
}

/** Rebuild a file from a signed download-link recipe (used after a restart or cache eviction). */
export async function generateArtifactFromRecipe(token: string): Promise<ModelArtifact> {
  let decoded;
  try {
    decoded = decodeRecipe(token);
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : 'download link recipe is not valid.');
  }
  const { meta, image } = decoded;
  const format = normalizeFormat(meta.format, 'json');
  if (format === 'json') throw new ApiError(400, 'download link recipe has no file format.');
  const input: GenerateInput = {
    prompt: meta.prompt,
    style: meta.style,
    engine: meta.engine,
    detail: meta.detail,
    title: meta.title,
    colors: meta.colors,
    seed: meta.seed,
    relief_style: meta.relief?.style,
    relief_depth: meta.relief?.depth,
    size_mm: meta.rescale?.sizeMm,
    stretch: meta.rescale ? [meta.rescale.x, meta.rescale.y, meta.rescale.z] : undefined,
    polys: meta.polys,
  };
  let opts: NormalizedOptions;
  let spec: ModelSpec;
  try {
    opts = normalizeGenerateOptions(input);
    const rescale = rescaleFor(opts);
    spec = image
      ? generateModelSpec(opts.prompt, {
          source: 'image',
          style: opts.style,
          detail: opts.detail,
          family: 'relief',
          title: opts.title ?? 'Image Relief',
          colors: opts.colors,
          seed: opts.seed,
          imageModel: image,
          relief: { style: opts.reliefStyle, depth: opts.reliefDepth },
          rescale,
        })
      : generateModelSpec(opts.prompt, { ...specOptions(opts), rescale });
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : 'download link recipe is not valid.');
  }
  return buildArtifact(opts, spec, format);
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
