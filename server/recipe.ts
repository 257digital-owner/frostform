import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import type { ImageModelData, ModelDetail, ModelRescale, ModelStyle, ReliefStyle } from '../src/types';

/**
 * Signed build recipes for download links.
 *
 * A link carries the recipe as `r=<token>`. If the file is no longer in memory
 * (the free Render instance slept, restarted or evicted it), the server rebuilds
 * the model from the recipe and serves the same file.
 *
 * Text recipes are a small JSON object. Image recipes store the analyzed pixel
 * grid: the depth/mask plane is lossless, so STL, OBJ and 3MF exports match the
 * original bytes. GLB and game GLB links also store colors as an indexed palette
 * (6 bits per channel when it fits, then fewer bits) to keep the URL short.
 */

export interface RecipeRelief {
  style: ReliefStyle;
  depth: number;
}

export interface RecipeMeta {
  format: string;
  prompt: string;
  title: string;
  style: ModelStyle;
  engine: string;
  detail: ModelDetail;
  colors: [string, string, string];
  seed: number;
  relief?: RecipeRelief;
  rescale?: ModelRescale;
  /** Triangle budget for the game-ready GLB format. */
  polys?: number;
  expiresAt: number;
}

export interface DecodedRecipe {
  meta: RecipeMeta;
  image?: ImageModelData;
}

const RECIPE_VERSION = 1;
const MAX_TOKEN_CHARS = 16000;
const IMAGE_RECIPE_TARGET = 6700;
const MAX_GRID = 256;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const COLOR_BITS = [6, 5, 4, 3, 2] as const;
const BROTLI_OPTIONS = { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } };

function compress(payload: Uint8Array): string {
  return brotliCompressSync(payload, BROTLI_OPTIONS).toString('base64url');
}

function decompress(data: string): Buffer {
  return brotliDecompressSync(Buffer.from(data, 'base64url'), { maxOutputLength: MAX_PAYLOAD_BYTES });
}

function quantKey(r: number, g: number, b: number, bits: number): number {
  const shift = 8 - bits;
  const levels = 1 << bits;
  return ((r >> shift) * levels + (g >> shift)) * levels + (b >> shift);
}

/** Pack the pixel grid: depth plane (lossless), then indexed colors when bits > 0. */
function encodeImageGrid(cols: number, rows: number, cellsBase64: string, bits: number): Buffer {
  const total = cols * rows;
  const cells = Buffer.from(cellsBase64, 'base64');
  const depth = Buffer.alloc(total);
  for (let i = 0; i < total; i++) depth[i] = cells[i * 4 + 3];
  if (bits === 0) return depth;

  interface Entry { key: number; count: number; sumR: number; sumG: number; sumB: number; first: number }
  const buckets = new Map<number, Entry>();
  for (let i = 0; i < total; i++) {
    if (!depth[i]) continue;
    const r = cells[i * 4];
    const g = cells[i * 4 + 1];
    const b = cells[i * 4 + 2];
    const key = quantKey(r, g, b, bits);
    const entry = buckets.get(key);
    if (entry) {
      entry.count += 1;
      entry.sumR += r;
      entry.sumG += g;
      entry.sumB += b;
    } else {
      buckets.set(key, { key, count: 1, sumR: r, sumG: g, sumB: b, first: i });
    }
  }
  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, 255);
  const paletteCount = sorted.length;
  const palette = Buffer.alloc(paletteCount * 3);
  const keyToIndex = new Map<number, number>();
  sorted.forEach((entry, index) => {
    palette[index * 3] = Math.round(entry.sumR / entry.count);
    palette[index * 3 + 1] = Math.round(entry.sumG / entry.count);
    palette[index * 3 + 2] = Math.round(entry.sumB / entry.count);
    keyToIndex.set(entry.key, index + 1);
  });
  const index = Buffer.alloc(total);
  for (let i = 0; i < total; i++) {
    if (!depth[i]) continue;
    const r = cells[i * 4];
    const g = cells[i * 4 + 1];
    const b = cells[i * 4 + 2];
    let slot = keyToIndex.get(quantKey(r, g, b, bits));
    if (slot === undefined) {
      // Too many buckets for the palette: use the nearest palette color.
      let best = -1;
      let bestDistance = Infinity;
      for (let k = 0; k < paletteCount; k++) {
        const dr = r - palette[k * 3];
        const dg = g - palette[k * 3 + 1];
        const db = b - palette[k * 3 + 2];
        const distance = dr * dr + dg * dg + db * db;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = k;
        }
      }
      slot = best + 1;
    }
    index[i] = slot;
  }
  return Buffer.concat([depth, Buffer.from([paletteCount]), palette, index]);
}

function decodeImageGrid(payload: Buffer, cols: number, rows: number, cutout: boolean, bits: number): ImageModelData {
  const total = cols * rows;
  if (payload.length < total) throw new Error('image recipe payload is too short.');
  const depth = payload.subarray(0, total);
  let paletteCount = 0;
  let palette: Buffer | null = null;
  let index: Buffer | null = null;
  if (bits > 0) {
    paletteCount = payload[total];
    const expected = total + 1 + paletteCount * 3 + total;
    if (payload.length !== expected) throw new Error('image recipe payload has the wrong size.');
    palette = payload.subarray(total + 1, total + 1 + paletteCount * 3);
    index = payload.subarray(total + 1 + paletteCount * 3);
  } else if (payload.length !== total) {
    throw new Error('image recipe payload has the wrong size.');
  }
  const cells = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i++) {
    const alpha = depth[i];
    if (!alpha) continue;
    if (palette && index) {
      const slot = index[i];
      if (slot < 1 || slot > paletteCount) throw new Error('image recipe palette index is out of range.');
      cells[i * 4] = palette[(slot - 1) * 3];
      cells[i * 4 + 1] = palette[(slot - 1) * 3 + 1];
      cells[i * 4 + 2] = palette[(slot - 1) * 3 + 2];
    }
    cells[i * 4 + 3] = alpha;
  }
  return { cols, rows, cutout, cells: cells.toString('base64') };
}

/** Encode a build recipe. GLB links include colors; CAD links need only the depth grid. */
export function encodeRecipe(meta: RecipeMeta, image: ImageModelData | undefined, withColors: boolean): string {
  const base: Record<string, unknown> = {
    v: RECIPE_VERSION,
    f: meta.format,
    p: meta.prompt,
    t: meta.title,
    s: meta.style,
    e: meta.engine,
    dt: meta.detail,
    c: meta.colors,
    sd: meta.seed,
    x: meta.expiresAt,
  };
  if (meta.relief) base.rl = { s: meta.relief.style, d: meta.relief.depth };
  if (meta.rescale) base.rs = { m: meta.rescale.sizeMm, x: meta.rescale.x, y: meta.rescale.y, z: meta.rescale.z };
  if (meta.polys !== undefined) base.pl = meta.polys;
  if (!image) return JSON.stringify(base);

  const bitsList = withColors ? COLOR_BITS : [0];
  let token = '';
  for (const bits of bitsList) {
    const payload = encodeImageGrid(image.cols, image.rows, image.cells, bits);
    token = JSON.stringify({
      ...base,
      img: { c: image.cols, r: image.rows, k: image.cutout ? 1 : 0, q: bits, d: compress(payload) },
    });
    if (token.length <= IMAGE_RECIPE_TARGET) break;
  }
  return token;
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

/** Parse a recipe token. Throws a plain Error for malformed or expired tokens. */
export function decodeRecipe(token: string): DecodedRecipe {
  if (!token || token.length > MAX_TOKEN_CHARS) throw new Error('download link recipe is missing or too long.');
  let raw: unknown;
  try {
    raw = JSON.parse(token);
  } catch {
    throw new Error('download link recipe is not valid.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('download link recipe is not valid.');
  const data = raw as Record<string, unknown>;
  if (data.v !== RECIPE_VERSION) throw new Error('download link recipe version is not supported.');
  const str = (value: unknown, name: string): string => {
    if (typeof value !== 'string' || !value.trim()) throw new Error(`download link recipe field ${name} is not valid.`);
    return value;
  };
  const colors = data.c;
  if (!Array.isArray(colors) || colors.length !== 3 || colors.some((c) => typeof c !== 'string')) {
    throw new Error('download link recipe colors are not valid.');
  }
  const reliefRaw = data.rl as Record<string, unknown> | undefined;
  let relief: RecipeRelief | undefined;
  if (reliefRaw !== undefined) {
    if (!reliefRaw || typeof reliefRaw !== 'object') throw new Error('download link recipe relief is not valid.');
    if (reliefRaw.s !== 'sculpted' && reliefRaw.s !== 'flat') throw new Error('download link recipe relief style is not valid.');
    if (typeof reliefRaw.d !== 'number' || !Number.isFinite(reliefRaw.d)) throw new Error('download link recipe relief depth is not valid.');
    relief = { style: reliefRaw.s, depth: reliefRaw.d };
  }
  const rescaleRaw = data.rs as Record<string, unknown> | undefined;
  let rescale: ModelRescale | undefined;
  if (rescaleRaw !== undefined) {
    if (!rescaleRaw || typeof rescaleRaw !== 'object') throw new Error('download link recipe rescale is not valid.');
    const values = [rescaleRaw.m, rescaleRaw.x, rescaleRaw.y, rescaleRaw.z];
    if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v))) throw new Error('download link recipe rescale is not valid.');
    rescale = { sizeMm: rescaleRaw.m as number, x: rescaleRaw.x as number, y: rescaleRaw.y as number, z: rescaleRaw.z as number };
  }
  let polys: number | undefined;
  if (data.pl !== undefined) {
    if (!isIntegerInRange(data.pl, 100, 200000)) throw new Error('download link recipe poly budget is not valid.');
    polys = data.pl;
  }
  if (typeof data.x !== 'number' || !Number.isFinite(data.x)) throw new Error('download link recipe expiry is not valid.');
  if (data.x * 1000 < Date.now()) throw new Error('download link has expired. Generate the model again.');

  const meta: RecipeMeta = {
    format: str(data.f, 'f'),
    prompt: str(data.p, 'p'),
    title: str(data.t, 't'),
    style: str(data.s, 's') as ModelStyle,
    engine: str(data.e, 'e'),
    detail: str(data.dt, 'dt') as ModelDetail,
    colors: colors as [string, string, string],
    seed: data.sd as number,
    relief,
    rescale,
    polys,
    expiresAt: data.x,
  };
  if (!isIntegerInRange(meta.seed, 0, 4294967295)) throw new Error('download link recipe seed is not valid.');

  const imgRaw = data.img as Record<string, unknown> | undefined;
  if (imgRaw === undefined) return { meta };
  if (!imgRaw || typeof imgRaw !== 'object') throw new Error('download link recipe image is not valid.');
  const cols = imgRaw.c;
  const rows = imgRaw.r;
  const bits = imgRaw.q;
  if (!isIntegerInRange(cols, 8, MAX_GRID) || !isIntegerInRange(rows, 8, MAX_GRID)) {
    throw new Error('download link recipe image size is not valid.');
  }
  if (!isIntegerInRange(bits, 0, 6)) throw new Error('download link recipe image colors are not valid.');
  if ((imgRaw.k !== 0 && imgRaw.k !== 1) || typeof imgRaw.d !== 'string') {
    throw new Error('download link recipe image is not valid.');
  }
  let payload: Buffer;
  try {
    payload = decompress(imgRaw.d);
  } catch {
    throw new Error('download link recipe image could not be read.');
  }
  const image = decodeImageGrid(payload, cols, rows, imgRaw.k === 1, bits);
  return { meta, image };
}

