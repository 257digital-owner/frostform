import { Color } from 'three';
import type { ImageModelData } from '../../types';

export interface ImageInput {
  dataUrl: string;
  name: string;
  size: number;
  width: number;
  height: number;
  colors: [string, string, string];
  model: ImageModelData;
}

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const IMAGE_EXTENSION = /\.(png|jpe?g|jfif|webp|gif|bmp|avif|svg|heic|heif)$/i;
const HEIC_EXTENSION = /\.(heic|heif)$/i;
const IMAGE_GRID_MAX = 128;

const EXTENSION_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  heic: 'image/heic',
  heif: 'image/heif',
};

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

/** Some drops and renamed files arrive with an empty MIME type, so check the extension too. */
export function isLikelyImage(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  if (type && type !== 'application/octet-stream') return false;
  return IMAGE_EXTENSION.test(file.name);
}

function mimeTypeOf(file: File): string {
  const type = (file.type || '').toLowerCase();
  if (type.startsWith('image/')) return type;
  return EXTENSION_TYPES[extensionOf(file.name)] ?? '';
}

function isHeicFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  return type === 'image/heic' || type === 'image/heif'
    || type === 'image/heic-sequence' || type === 'image/heif-sequence'
    || HEIC_EXTENSION.test(file.name);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode failed'));
    img.src = src;
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('This file could not be read.'));
    reader.readAsDataURL(blob);
  });
}

async function convertHeic(file: File): Promise<Blob> {
  try {
    // Loaded on demand so the HEIC decoder never weighs down normal page loads.
    const { default: heic2any } = await import('heic2any');
    const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob) throw new Error('empty conversion');
    return blob;
  } catch {
    throw new Error('HEIC photos could not be converted in this browser. On iPhone, set Camera → Formats → Most Compatible, or export the photo as JPG.');
  }
}

async function decodeUpload(file: File): Promise<{ img: HTMLImageElement; originalDataUrl: string; outputType: string }> {
  const mime = mimeTypeOf(file);
  const originalUrl = await readBlobAsDataUrl(file);
  try {
    const img = await loadImage(originalUrl);
    return { img, originalDataUrl: originalUrl, outputType: mime };
  } catch {
    if (!isHeicFile(file)) {
      throw new Error('This image could not be decoded. Try a PNG, JPG, WebP or HEIC file.');
    }
  }

  const converted = await convertHeic(file);
  const convertedUrl = await readBlobAsDataUrl(converted);
  try {
    const img = await loadImage(convertedUrl);
    return { img, originalDataUrl: convertedUrl, outputType: 'image/jpeg' };
  } catch {
    throw new Error('This photo could not be read after conversion. Try exporting it as JPG.');
  }
}

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

function distance(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function toHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function tune(hex: string, minS: number, minL: number, maxL: number): string {
  const c = new Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, Math.max(hsl.s, minS)), Math.min(maxL, Math.max(minL, hsl.l)));
  return `#${c.getHexString()}`;
}

function makePalette(pixels: Uint8ClampedArray): [string, string, string] {
  const buckets = new Map<number, Bucket>();
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 120) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum > 0.95 || lum < 0.055) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  const candidates = Array.from(buckets.values())
    .sort((x, y) => y.count - x.count)
    .slice(0, 18)
    .map((b) => [b.r / b.count, b.g / b.count, b.b / b.count] as [number, number, number]);

  if (candidates.length === 0) return ['#27c8bf', '#0e6873', '#ffd36b'];

  const primaryRaw = candidates[0];
  const primary = tune(toHex(primaryRaw), 0.52, 0.46, 0.66);

  let secondaryRaw = candidates.find((c) => distance(c, primaryRaw) > 70);
  let secondary: string;
  if (secondaryRaw) {
    secondary = tune(toHex(secondaryRaw), 0.38, 0.26, 0.46);
  } else {
    const c = new Color(primary);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL((hsl.h + 0.06) % 1, Math.min(1, hsl.s * 0.9), Math.min(0.36, hsl.l * 0.52));
    secondary = `#${c.getHexString()}`;
  }

  // Prefer a bright, distinct bucket for the glow / accent colour.
  let accentRaw: [number, number, number] | undefined;
  let bestScore = -1;
  for (const c of candidates) {
    const dist = distance(c, primaryRaw);
    if (dist < 55) continue;
    const color = new Color(c[0] / 255, c[1] / 255, c[2] / 255);
    const hsl = { h: 0, s: 0, l: 0 };
    color.getHSL(hsl);
    const score = hsl.s * 0.6 + hsl.l * 0.5 + Math.min(1, dist / 280) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      accentRaw = c;
    }
  }
  let accent: string;
  if (accentRaw) {
    accent = tune(toHex(accentRaw), 0.62, 0.56, 0.72);
  } else {
    const c = new Color(primary);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL((hsl.h + 0.5) % 1, 0.82, 0.64);
    accent = `#${c.getHexString()}`;
  }

  return [primary, secondary, accent];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Turn the image into a grid that drives the solid 3D relief model.
 * Each cell stores its color and a depth value (0 = no geometry).
 * Transparent images keep their alpha silhouette; flat-color backgrounds are removed.
 */
function analyzeImage(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxGrid = IMAGE_GRID_MAX,
  removeBackground = true,
): ImageModelData {
  const grid = Math.min(256, Math.max(24, Math.round(maxGrid)));
  const aspect = width / Math.max(1, height);
  let cols: number;
  let rows: number;
  if (aspect >= 1) {
    cols = grid;
    rows = Math.max(8, Math.round(grid / aspect));
  } else {
    rows = grid;
    cols = Math.max(8, Math.round(grid * aspect));
  }

  const work = document.createElement('canvas');
  work.width = cols;
  work.height = rows;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Your browser could not process images.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, cols, rows);
  const px = ctx.getImageData(0, 0, cols, rows).data;
  const total = cols * rows;

  let transparent = 0;
  for (let i = 0; i < total; i++) {
    if (px[i * 4 + 3] < 240) transparent += 1;
  }
  const hasAlpha = transparent > total * 0.02;

  const mask = new Uint8Array(total);
  let cutout = false;

  if (!removeBackground) {
    // Keep the whole rectangle so the image frame, margins and aspect stay intact.
    mask.fill(1);
  } else if (hasAlpha) {
    cutout = true;
    for (let i = 0; i < total; i++) mask[i] = px[i * 4 + 3] >= 110 ? 1 : 0;
  } else {
    // Flood-fill the background from the border, stepping through smoothly changing colors.
    // This handles flat white backdrops, soft gradients and studio renders alike.
    const reached = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const seed = (i: number) => {
      if (reached[i]) return;
      reached[i] = 1;
      queue[tail++] = i;
    };
    // Adaptive tolerance from the border colors: flat backdrops stay tight, noisy or
    // gradient backdrops get more room so the whole background is removed.
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let borderCount = 0;
    const sampleStep = Math.max(1, Math.round(Math.max(cols, rows) / 48));
    const walkBorder = (visitPixel: (o: number) => void) => {
      for (let r = 0; r < rows; r += sampleStep) {
        for (let c = 0; c < cols; c += sampleStep) {
          if (r !== 0 && c !== 0 && r !== rows - 1 && c !== cols - 1) continue;
          visitPixel((r * cols + c) * 4);
        }
      }
    };
    walkBorder((o) => {
      sumR += px[o];
      sumG += px[o + 1];
      sumB += px[o + 2];
      borderCount += 1;
    });
    const meanR = borderCount ? sumR / borderCount : 0;
    const meanG = borderCount ? sumG / borderCount : 0;
    const meanB = borderCount ? sumB / borderCount : 0;
    let spread = 0;
    walkBorder((o) => {
      spread += Math.hypot(px[o] - meanR, px[o + 1] - meanG, px[o + 2] - meanB);
    });
    if (borderCount) spread /= borderCount;
    const TOLERANCE = Math.max(20, Math.min(52, 18 + spread * 1.5));
    const borderNearWhite = meanR + meanG + meanB > 690;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) seed(r * cols + c);
      }
    }
    while (head < tail) {
      const i = queue[head++];
      const r = Math.floor(i / cols);
      const c = i - r * cols;
      const o = i * 4;
      const pr = px[o];
      const pg = px[o + 1];
      const pb = px[o + 2];
      const visit = (j: number) => {
        if (reached[j]) return;
        const q = j * 4;
        const qr = px[q];
        const qg = px[q + 1];
        const qb = px[q + 2];
        const dist = Math.hypot(qr - pr, qg - pg, qb - pb);
        // Pale backdrops can drift darker in a soft shadow; the white rule only
        // applies to pale, neutral pixels so dark subjects are never eaten.
        const whiteEdge = borderNearWhite
          && qr + qg + qb > 630
          && Math.abs(qr - qg) < 26 && Math.abs(qg - qb) < 26;
        if (dist <= TOLERANCE || whiteEdge) seed(j);
      };
      if (c > 0) visit(i - 1);
      if (c < cols - 1) visit(i + 1);
      if (r > 0) visit(i - cols);
      if (r < rows - 1) visit(i + cols);
    }

    // Keep solid foreground islands and drop sparkles or stray pixels.
    const visited = new Uint8Array(total);
    const island = new Int32Array(total);
    const keep = new Uint8Array(total);
    const minIsland = Math.max(8, Math.round(total * 0.012));
    let kept = 0;
    for (let start = 0; start < total; start++) {
      if (reached[start] || visited[start]) continue;
      let h = 0;
      let t = 0;
      island[t++] = start;
      visited[start] = 1;
      while (h < t) {
        const i = island[h++];
        const r = Math.floor(i / cols);
        const c = i - r * cols;
        const tryAdd = (j: number) => {
          if (!reached[j] && !visited[j]) {
            visited[j] = 1;
            island[t++] = j;
          }
        };
        if (c > 0) tryAdd(i - 1);
        if (c < cols - 1) tryAdd(i + 1);
        if (r > 0) tryAdd(i - cols);
        if (r < rows - 1) tryAdd(i + cols);
      }
      if (t >= minIsland) {
        for (let k = 0; k < t; k++) keep[island[k]] = 1;
        kept += t;
      }
    }
    const fgRatio = kept / total;
    if (fgRatio > 0.06 && fgRatio < 0.9) {
      cutout = true;
      mask.set(keep);
    } else {
      mask.fill(1);
    }
  }

  let count = 0;
  for (let i = 0; i < total; i++) count += mask[i];
  if (count === 0) {
    mask.fill(1);
    cutout = false;
  }

  // Depth from brightness, saturation and local edge strength, then a light blur so
  // photos become smooth reliefs with crisp ridges instead of flat brightness bumps.
  const lums = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    lums[i] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
  }
  const heights = new Float32Array(total);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!mask[i]) continue;
      const o = i * 4;
      const rr = px[o] / 255;
      const gg = px[o + 1] / 255;
      const bb = px[o + 2] / 255;
      const max = Math.max(rr, gg, bb);
      const min = Math.min(rr, gg, bb);
      const sat = max > 0.001 ? (max - min) / max : 0;
      const at = (cr: number, cc: number): number => {
        if (cr < 0 || cc < 0 || cr >= rows || cc >= cols) return lums[i];
        const j = cr * cols + cc;
        return mask[j] ? lums[j] : lums[i];
      };
      const gx = (at(r - 1, c + 1) + 2 * at(r, c + 1) + at(r + 1, c + 1))
        - (at(r - 1, c - 1) + 2 * at(r, c - 1) + at(r + 1, c - 1));
      const gy = (at(r + 1, c - 1) + 2 * at(r + 1, c) + at(r + 1, c + 1))
        - (at(r - 1, c - 1) + 2 * at(r - 1, c) + at(r - 1, c + 1));
      const edge = Math.min(1, Math.hypot(gx, gy) / 2.2);
      heights[i] = 0.12 + 0.5 * lums[i] + 0.2 * sat + 0.24 * edge;
    }
  }
  const blurred = new Float32Array(total);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!mask[i]) continue;
      let sum = 0;
      let weight = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
          const j = rr * cols + cc;
          if (!mask[j]) continue;
          const w = dr === 0 && dc === 0 ? 2 : 1;
          sum += heights[j] * w;
          weight += w;
        }
      }
      blurred[i] = weight ? sum / weight : heights[i];
    }
  }

  const bytes = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    if (!mask[i]) continue;
    const o = i * 4;
    bytes[o] = px[o];
    bytes[o + 1] = px[o + 1];
    bytes[o + 2] = px[o + 2];
    bytes[o + 3] = Math.max(1, Math.min(255, Math.round(blurred[i] * 255)));
  }

  return { cols, rows, cutout, cells: bytesToBase64(bytes) };
}

export function imageTitleFromName(name: string): string {
  const clean = name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Image Relief';
  const titled = clean.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  return /relief$/i.test(titled) ? titled : `${titled} Relief`;
}

export async function readImageFile(
  file: File,
  options: { maxGrid?: number; removeBackground?: boolean } = {},
): Promise<ImageInput> {
  if (file.size === 0) {
    throw new Error('That image file is empty.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That image is larger than 20 MB.');
  }
  if (!isLikelyImage(file)) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, GIF or HEIC).');
  }

  const { img, originalDataUrl, outputType } = await decodeUpload(file);
  if (!img.width || !img.height) {
    throw new Error('This image has no visible size.');
  }

  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not process images.');
  ctx.drawImage(img, 0, 0, w, h);

  let dataUrl: string;
  try {
    if (outputType === 'image/png' && Math.max(img.width, img.height) <= 900 && file.size < 450 * 1024) {
      dataUrl = originalDataUrl;
    } else if (outputType === 'image/webp') {
      const webp = canvas.toDataURL('image/webp', 0.86);
      dataUrl = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
    } else if (outputType === 'image/jpeg') {
      dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    } else {
      // Keep transparency for PNG, GIF, AVIF, BMP and SVG references.
      dataUrl = canvas.toDataURL('image/png');
    }
  } catch {
    throw new Error('This image could not be processed. Try a PNG, JPG or WebP file.');
  }

  const sample = document.createElement('canvas');
  sample.width = 56;
  sample.height = 56;
  const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
  if (!sampleCtx) throw new Error('Your browser could not process images.');
  let colors: [string, string, string];
  let model: ImageModelData;
  try {
    sampleCtx.drawImage(canvas, 0, 0, 56, 56);
    colors = makePalette(sampleCtx.getImageData(0, 0, 56, 56).data);
    model = analyzeImage(canvas, img.width, img.height, options.maxGrid, options.removeBackground ?? true);
  } catch {
    throw new Error('This image could not be processed. Try a PNG, JPG or WebP file.');
  }

  return {
    dataUrl,
    name: file.name,
    size: file.size,
    width: img.width,
    height: img.height,
    colors,
    model,
  };
}

/** Re-run the mask and depth grid from the stored preview image after an option change. */
export async function reanalyzeImage(
  input: ImageInput,
  options: { maxGrid?: number; removeBackground?: boolean } = {},
): Promise<ImageModelData> {
  const img = await loadImage(input.dataUrl);
  return analyzeImage(img, img.width || input.width, img.height || input.height, options.maxGrid, options.removeBackground ?? true);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
