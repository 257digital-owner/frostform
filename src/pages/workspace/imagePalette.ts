import { Color } from 'three';

export interface ImageInput {
  dataUrl: string;
  name: string;
  size: number;
  width: number;
  height: number;
  colors: [string, string, string];
}

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const IMAGE_EXTENSION = /\.(png|jpe?g|jfif|webp|gif|bmp|avif|svg|heic|heif)$/i;
const HEIC_EXTENSION = /\.(heic|heif)$/i;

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

export async function readImageFile(file: File): Promise<ImageInput> {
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
  try {
    sampleCtx.drawImage(canvas, 0, 0, 56, 56);
    colors = makePalette(sampleCtx.getImageData(0, 0, 56, 56).data);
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
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
