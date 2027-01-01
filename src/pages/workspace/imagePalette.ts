import type { ImageModelData } from '../../types';
import { buildImageModel, gridSizeFor, makeImagePalette } from '../../three/imageGrid';
import { segmentSubject, SUBJECT_MASK_SIZE } from './subjectCutout';

export type ImageViewKind = 'front' | 'side' | 'back';

export interface ImageInput {
  dataUrl: string;
  name: string;
  size: number;
  width: number;
  height: number;
  colors: [string, string, string];
  model: ImageModelData;
  /** Crisp 720 px copy kept in memory so re-analysis never reads the lossy preview data URL. */
  source?: HTMLCanvasElement;
  /** Learned subject cut-out (320 x 320 alpha) from the on-device model, when available. */
  subjectMask?: Uint8Array;
}

export interface ImageInputs {
  front: ImageInput | null;
  side: ImageInput | null;
  back: ImageInput | null;
  /** True when all views come from one shared turnaround frame (sprite sheet). */
  aligned?: boolean;
}

/** Frame order inside the 8-view sprite turnaround sheet (Front, Left, Back, Right). */
const TURNAROUND_COLS = 8;
const TURNAROUND_FRAME: Record<ImageViewKind, number> = { front: 0, side: 6, back: 4 };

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

/** Box-filter the square subject mask onto the cols x rows analysis grid. */
function resizeSubjectMask(mask: Uint8Array, cols: number, rows: number): Uint8Array {
  const side = SUBJECT_MASK_SIZE;
  if (mask.length !== side * side) return new Uint8Array(0);
  const out = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor((r * side) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((r + 1) * side) / rows));
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor((c * side) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((c + 1) * side) / cols));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        const row = y * side;
        for (let x = x0; x < x1; x++) {
          sum += mask[row + x];
          count += 1;
        }
      }
      out[r * cols + c] = count ? Math.round(sum / count) : 0;
    }
  }
  return out;
}

function analyzeImage(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxGrid = IMAGE_GRID_MAX,
  removeBackground = true,
  subjectMask?: Uint8Array | null,
): ImageModelData {
  const { cols, rows } = gridSizeFor(width, height, maxGrid);
  const work = document.createElement('canvas');
  work.width = cols;
  work.height = rows;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Your browser could not process images.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, cols, rows);
  const px = ctx.getImageData(0, 0, cols, rows).data;
  const gridMask = subjectMask ? resizeSubjectMask(subjectMask, cols, rows) : undefined;
  return buildImageModel(px, cols, rows, removeBackground, gridMask);
}

export function imageTitleFromName(name: string, turnaround = false): string {
  const clean = name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const suffix = turnaround ? '3D' : 'Relief';
  if (!clean) return `Image ${suffix}`;
  const titled = clean.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  return new RegExp(`${suffix}$`, 'i').test(titled) ? titled : `${titled} ${suffix}`;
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

  // Find the main subject with the on-device cut-out model. Null when the model is
  // not available (for example offline); the colour-based mask is used then.
  const subjectMask = await segmentSubject(canvas);

  const sample = document.createElement('canvas');
  sample.width = 56;
  sample.height = 56;
  const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
  if (!sampleCtx) throw new Error('Your browser could not process images.');
  let colors: [string, string, string];
  let model: ImageModelData;
  try {
    sampleCtx.drawImage(canvas, 0, 0, 56, 56);
    colors = makeImagePalette(sampleCtx.getImageData(0, 0, 56, 56).data);
    model = analyzeImage(canvas, img.width, img.height, options.maxGrid, options.removeBackground ?? true, subjectMask);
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
    source: canvas,
    subjectMask: subjectMask ?? undefined,
  };
}

function canvasFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('This image could not be processed. Try a PNG, JPG or WebP file.'));
        return;
      }
      resolve(new File([blob], name, { type: 'image/png' }));
    }, 'image/png');
  });
}

/**
 * Read the 8-view sprite turnaround sheet and split it into front, side and back views.
 * Front is frame 0, side is frame 6 (facing right) and back is frame 4. Returns null when
 * the image is not a wide single-row turnaround strip.
 */
export async function readTurnaroundSheet(
  file: File,
  options: { maxGrid?: number; removeBackground?: boolean } = {},
): Promise<ImageInputs | null> {
  if (file.size === 0) throw new Error('That image file is empty.');
  if (file.size > MAX_FILE_BYTES) throw new Error('That image is larger than 20 MB.');
  if (!isLikelyImage(file)) throw new Error('Please choose an image file (PNG, JPG, WebP, GIF or HEIC).');
  const { img } = await decodeUpload(file);
  if (!img.width || !img.height) throw new Error('This image has no visible size.');
  const aspect = img.width / img.height;
  if (aspect < 5.5 || aspect > 10.5) return null;
  const cellW = Math.floor(img.width / TURNAROUND_COLS);
  const cellH = img.height;
  if (cellW < 8) return null;

  const base = file.name.replace(/\.[^.]+$/, '')
    .replace(/[-_ ]?(turnaround|sheet)$/i, '')
    .replace(/[-_]+/g, '-').replace(/^-+|-+$/g, '') || 'sprite';
  const result: ImageInputs = { front: null, side: null, back: null, aligned: true };
  for (const view of ['front', 'side', 'back'] as const) {
    const canvas = document.createElement('canvas');
    canvas.width = cellW;
    canvas.height = cellH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Your browser could not process images.');
    ctx.drawImage(img, TURNAROUND_FRAME[view] * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
    // Drop the soft ground shadow so only the sprite becomes a silhouette.
    const frame = ctx.getImageData(0, 0, cellW, cellH);
    const data = frame.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      }
    }
    ctx.putImageData(frame, 0, 0);
    const sliceName = view === 'front' ? `${base}.png` : `${base}-${view}.png`;
    const slice = await canvasFile(canvas, sliceName);
    result[view] = await readImageFile(slice, options);
  }
  return result;
}

/**
 * Re-run the mask and depth grid after an option change or at a larger grid for the
 * build. Uses the crisp decoded copy: the preview data URL is lossy (WebP/JPEG) and
 * its compression noise softens edges, which made the mask eat white or pale parts.
 */
export async function reanalyzeImage(
  input: ImageInput,
  options: { maxGrid?: number; removeBackground?: boolean } = {},
): Promise<ImageModelData> {
  const source = input.source ?? await loadImage(input.dataUrl);
  return analyzeImage(source, input.width, input.height, options.maxGrid, options.removeBackground ?? true, input.subjectMask);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
