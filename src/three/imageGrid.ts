import { Color } from 'three';
import type { ImageModelData } from '../types';

/**
 * Shared image-grid analysis for the browser studio and the headless API.
 * The caller decodes and resizes the image to a cols x rows RGBA grid; this module
 * handles the mask (cutout or full frame), the depth grid and the color palette.
 */

type PixelData = Uint8ClampedArray | Uint8Array;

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

export function makeImagePalette(pixels: PixelData): [string, string, string] {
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

/** True when the image data holds side/back views for a fused 3D form. */
export function hasTurnaroundViews(data: ImageModelData | undefined): boolean {
  return Boolean(data?.views?.side);
}

export function gridSizeFor(width: number, height: number, maxGrid = 128): { cols: number; rows: number } {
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
  return { cols, rows };
}

/** Label every 4-connected filled region: labels[i] is its region id, or -1 when empty. */
function filledRegions(source: Uint8Array, cols: number, rows: number): { labels: Int32Array; sizes: number[] } {
  const total = cols * rows;
  const labels = new Int32Array(total).fill(-1);
  const sizes: number[] = [];
  const queue = new Int32Array(total);
  for (let start = 0; start < total; start++) {
    if (!source[start] || labels[start] !== -1) continue;
    const id = sizes.length;
    let h = 0;
    let t = 0;
    queue[t++] = start;
    labels[start] = id;
    while (h < t) {
      const i = queue[h++];
      const r = Math.floor(i / cols);
      const c = i - r * cols;
      const tryAdd = (j: number) => {
        if (source[j] && labels[j] === -1) {
          labels[j] = id;
          queue[t++] = j;
        }
      };
      if (c > 0) tryAdd(i - 1);
      if (c < cols - 1) tryAdd(i + 1);
      if (r > 0) tryAdd(i - cols);
      if (r < rows - 1) tryAdd(i + cols);
    }
    sizes.push(t);
  }
  return { labels, sizes };
}

/** Keep the largest 4-connected filled region and drop stray bits and floating pieces. */
function largestIsland(source: Uint8Array, cols: number, rows: number): { keep: Uint8Array; size: number } {
  const total = cols * rows;
  const { labels, sizes } = filledRegions(source, cols, rows);
  let best = -1;
  let largestSize = 0;
  for (let id = 0; id < sizes.length; id++) {
    if (sizes[id] > largestSize) {
      largestSize = sizes[id];
      best = id;
    }
  }
  const keep = new Uint8Array(total);
  for (let i = 0; i < total; i++) if (labels[i] === best) keep[i] = 1;
  return { keep, size: largestSize };
}

/**
 * Keep every solid part of a learned subject mask: the largest region plus each separate
 * region that is at least 6% of its size. A person with a held item, a set of model pieces
 * or a roof floating above a building stays whole; stray specks and soft halo noise go.
 */
function subjectParts(source: Uint8Array, cols: number, rows: number): { keep: Uint8Array; size: number } {
  const total = cols * rows;
  const { labels, sizes } = filledRegions(source, cols, rows);
  let largestSize = 0;
  for (const s of sizes) if (s > largestSize) largestSize = s;
  const minSize = Math.max(8, largestSize * 0.06);
  const keep = new Uint8Array(total);
  let size = 0;
  for (let i = 0; i < total; i++) {
    const id = labels[i];
    if (id >= 0 && sizes[id] >= minSize) {
      keep[i] = 1;
      size += 1;
    }
  }
  return { keep, size };
}

/**
 * Turn the image grid into data for the solid 3D relief model.
 * Each cell stores its color and a depth value (0 = no geometry).
 * Transparent images keep their alpha silhouette; flat-color backgrounds are removed.
 * `subjectMask` (optional, cols x rows, 0..255) is a learned cut-out of the main
 * subject such as the on-device U-2-Netp mask; it is used before the colour flood.
 */
export function buildImageModel(
  px: PixelData,
  cols: number,
  rows: number,
  removeBackground = true,
  subjectMask?: Uint8Array,
): ImageModelData {
  const total = cols * rows;

  let transparent = 0;
  for (let i = 0; i < total; i++) {
    if (px[i * 4 + 3] < 240) transparent += 1;
  }
  const hasAlpha = transparent > total * 0.02;

  const mask = new Uint8Array(total);
  let cutout = false;

  // A learned subject mask is tried first for opaque photos: it finds the main object
  // even on busy or cluttered backgrounds where colour rules cannot. Every solid part of
  // the cut-out is kept (for example a detached roof, wing or held item), not only the
  // largest piece. Empty masks (no subject found) and near-full masks fall through to the
  // colour-based path.
  let learnedCut = false;
  if (removeBackground && !hasAlpha && subjectMask && subjectMask.length === total) {
    const candidates = new Uint8Array(total);
    for (let i = 0; i < total; i++) candidates[i] = subjectMask[i] >= 110 ? 1 : 0;
    const { keep, size } = subjectParts(candidates, cols, rows);
    const fgRatio = size / total;
    if (fgRatio > 0.03 && fgRatio < 0.92) {
      cutout = true;
      mask.set(keep);
      learnedCut = true;
    }
  }

  if (!removeBackground) {
    // Keep the whole rectangle so the image frame, margins and aspect stay intact.
    mask.fill(1);
  } else if (learnedCut) {
    // The learned mask is already in place.
  } else if (hasAlpha) {
    cutout = true;
    for (let i = 0; i < total; i++) mask[i] = px[i * 4 + 3] >= 110 ? 1 : 0;
  } else {
    // Remove a plain or soft-gradient backdrop by flooding from the border through
    // smoothly changing colours. A sudden colour edge stops the flood, so the subject
    // keeps its white or pale parts whole: the colour step stays small (6), because a
    // wider step lets the flood creep across soft edges into white or cream parts such
    // as snow caps and awning stripes. Busy photos and ragged silhouettes fail the
    // outline checks and keep the full frame, so the relief stays clean.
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
    let near = 0;
    walkBorder((o) => {
      const d = Math.hypot(px[o] - meanR, px[o + 1] - meanG, px[o + 2] - meanB);
      spread += d;
      if (d <= 28) near += 1;
    });
    if (borderCount) {
      spread /= borderCount;
      near /= borderCount;
    }
    // A border with many unrelated colours (a busy scene) is not a backdrop.
    const coherentBorder = borderCount > 0 && spread <= 65 && near >= 0.15;
    if (coherentBorder) {
      const STEP = 6;
      const SEED_TOLERANCE = 30;
      const reached = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;
      const seed = (i: number) => {
        if (reached[i]) return;
        const o = i * 4;
        if (Math.hypot(px[o] - meanR, px[o + 1] - meanG, px[o + 2] - meanB) <= SEED_TOLERANCE) {
          reached[i] = 1;
          queue[tail++] = i;
        }
      };
      for (let c = 0; c < cols; c++) {
        seed(c);
        seed((rows - 1) * cols + c);
      }
      for (let r = 0; r < rows; r++) {
        seed(r * cols);
        seed(r * cols + cols - 1);
      }
      while (head < tail) {
        const i = queue[head++];
        const r = Math.floor(i / cols);
        const c = i - r * cols;
        const o = i * 4;
        const visit = (j: number) => {
          if (reached[j]) return;
          const q = j * 4;
          const d = Math.hypot(px[q] - px[o], px[q + 1] - px[o + 1], px[q + 2] - px[o + 2]);
          if (d <= STEP) {
            reached[j] = 1;
            queue[tail++] = j;
          }
        };
        if (c > 0) visit(i - 1);
        if (c < cols - 1) visit(i + 1);
        if (r > 0) visit(i - cols);
        if (r < rows - 1) visit(i + cols);
      }

      // Keep the largest solid foreground part only: sparkles, stray pixels and
      // detached pieces of the background are dropped, so the relief never shows
      // floating shards next to the subject.
      const candidates = new Uint8Array(total);
      for (let i = 0; i < total; i++) candidates[i] = reached[i] ? 0 : 1;
      const { keep, size: kept } = largestIsland(candidates, cols, rows);
      const fgRatio = kept / total;
      // A clean silhouette has a compact outline and a clear (if sometimes pastel)
      // colour edge against the removed backdrop. Ragged cuts through a busy scene,
      // and floods that leaked into the subject, fail these checks.
      let perimeter = 0;
      let edgeContrast = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (!keep[i]) continue;
          const o = i * 4;
          const edge = (j: number) => {
            if (keep[j]) return;
            perimeter += 1;
            const q = j * 4;
            edgeContrast += Math.hypot(px[q] - px[o], px[q + 1] - px[o + 1], px[q + 2] - px[o + 2]);
          };
          if (c > 0) edge(i - 1);
          if (c < cols - 1) edge(i + 1);
          if (r > 0) edge(i - cols);
          if (r < rows - 1) edge(i + cols);
        }
      }
      const outline = perimeter / Math.sqrt(Math.max(1, kept));
      const contrast = perimeter ? edgeContrast / perimeter : 0;
      // A flood that stalls in a busy photo leaves a large fuzzy halo behind (over 60%
      // of the frame) or a faint edge; both keep the full frame instead.
      if (fgRatio > 0.04 && fgRatio < 0.62 && outline <= 10.5 && contrast >= 22) {
        cutout = true;
        mask.set(keep);
      } else {
        mask.fill(1);
      }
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
