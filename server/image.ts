import sharp, { type Metadata } from 'sharp';
import type { ImageModelData } from '../src/types';
import { buildImageModel, gridSizeFor, makeImagePalette } from '../src/three/imageGrid';

/**
 * Headless image analysis for the REST API and MCP tools.
 * Sharp decodes and resizes the image; the shared grid module applies the same
 * mask, depth and palette rules as the browser studio.
 */

export interface ParsedImage {
  buffer: Buffer;
  base64: string;
  mimeType?: string;
}

export interface AnalyzedImage {
  model: ImageModelData;
  colors: [string, string, string];
  dataUrl: string;
  width: number;
  height: number;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_INPUT_PIXELS = 40_000_000;

const MIME_BY_FORMAT: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  tiff: 'image/tiff',
  heif: 'image/heif',
};

export function parseImageInput(raw: unknown): ParsedImage | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw !== 'string') {
    throw new Error('image must be a data URL string (data:image/png;base64,...) or a base64 string.');
  }
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    throw new Error('image must be inline data: a data URL or base64 string, not a web URL.');
  }
  let mimeType: string | undefined;
  let base64 = trimmed;
  const match = /^data:([^;,]+)?((?:;[^,]*)*),(.*)$/s.exec(trimmed);
  if (match) {
    mimeType = (match[1] || '').toLowerCase();
    if (mimeType && !mimeType.startsWith('image/')) {
      throw new Error('image must be an image type, for example image/png.');
    }
    if (!/;base64/i.test(match[2] || '')) {
      throw new Error('image data URL must be base64 encoded, for example data:image/png;base64,...');
    }
    base64 = match[3].trim();
  }
  base64 = base64.replace(/\s+/g, '');
  if (!base64 || !/^[A-Za-z0-9+/]+=*$/.test(base64)) {
    throw new Error('image is not valid base64.');
  }
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) throw new Error('image is empty.');
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('image is larger than 10 MB.');
  return { buffer, base64, mimeType };
}

export async function analyzeImage(
  image: ParsedImage,
  options: { detail: 'high' | 'medium' | 'low'; removeBackground: boolean },
): Promise<AnalyzedImage> {
  const maxGrid = options.detail === 'high' ? 160 : options.detail === 'medium' ? 128 : 96;
  let meta: Metadata;
  try {
    meta = await sharp(image.buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new Error('image could not be decoded. Use PNG, JPG, WebP, GIF or AVIF.');
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) throw new Error('image has no visible size.');

  const { cols, rows } = gridSizeFor(width, height, maxGrid);
  const pipeline = () => sharp(image.buffer, { limitInputPixels: MAX_INPUT_PIXELS, animated: false }).rotate().ensureAlpha();
  let gridData: Buffer;
  let sampleData: Buffer;
  try {
    gridData = await pipeline().resize(cols, rows, { fit: 'fill' }).raw().toBuffer();
    sampleData = await pipeline().resize(56, 56, { fit: 'fill' }).raw().toBuffer();
  } catch {
    throw new Error('image could not be processed. Try a PNG or JPG file.');
  }
  if (gridData.length < cols * rows * 4) {
    throw new Error('image could not be processed. Try a PNG or JPG file.');
  }

  const model = buildImageModel(new Uint8Array(gridData), cols, rows, options.removeBackground);
  const colors = makeImagePalette(new Uint8Array(sampleData));
  const mimeType = MIME_BY_FORMAT[meta.format ?? ''] ?? image.mimeType ?? 'image/png';
  return {
    model,
    colors,
    dataUrl: `data:${mimeType};base64,${image.base64}`,
    width,
    height,
  };
}
