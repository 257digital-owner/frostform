import * as THREE from 'three';
import type { ImageModelData, ImageViewModel, ModelSpec } from '../types';
import { M } from './core';

/**
 * True 3D form from front, side and optional back sprite views.
 * Each view gives a silhouette. A voxel is solid only when every view agrees it is
 * inside the subject (visual hull). A smoothed coverage field is meshed with surface
 * nets so the result is one closed, rounded volume instead of a flat relief.
 * Colors follow the surface normal: front paint on the front, back paint on the back
 * and side paint on the flanks.
 */

const GRID_MAX_SIDE = 2.4;
const ISO = 0.5;
const LIFT = 1.06;

const SRGB_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function decodeCells(cells: string): Uint8Array | null {
  try {
    const binary = atob(cells);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

interface ViewSampler {
  cols: number;
  rows: number;
  minC: number;
  minR: number;
  cw: number;
  ch: number;
  mask: Uint8Array;
  colorCell: Int32Array;
  cells: Uint8Array;
  mirror: boolean;
}

/** Drop tiny detached pieces (sparkles, particles) so only the subject shapes the form. */
// 8-way connectivity keeps thin held items (bows, staffs, arrow fletching) attached
// to the hand or shoulder even when they touch only at a diagonal.
function cleanIslands(mask: Uint8Array, cols: number, rows: number): void {
  const total = cols * rows;
  const label = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total);
  const sizes: number[] = [];
  let filled = 0;
  for (let i = 0; i < total; i++) {
    if (!mask[i] || label[i] !== -1) continue;
    const id = sizes.length;
    let top = 0;
    let size = 0;
    stack[top++] = i;
    label[i] = id;
    while (top > 0) {
      const p = stack[--top];
      size += 1;
      const r = Math.floor(p / cols);
      const c = p - r * cols;
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nc = c + dc;
          if (nc < 0 || nc >= cols) continue;
          const j = nr * cols + nc;
          if (mask[j] && label[j] === -1) {
            label[j] = id;
            stack[top++] = j;
          }
        }
      }
    }
    sizes.push(size);
    filled += size;
  }
  if (sizes.length <= 1) return;
  let largest = 0;
  for (let i = 1; i < sizes.length; i++) {
    if (sizes[i] > sizes[largest]) largest = i;
  }
  // Keep the body and bigger attached parts (shield, base crystals); drop sparkles.
  const minIsland = Math.max(8, Math.round(filled * 0.012));
  for (let i = 0; i < total; i++) {
    if (mask[i] && label[i] !== largest && sizes[label[i]] < minIsland) mask[i] = 0;
  }
}

function makeSampler(view: ImageViewModel | ImageModelData, mirror: boolean, fullFrame: boolean): ViewSampler | null {
  const { cols, rows, cells } = view;
  const bytes = decodeCells(cells);
  const total = cols * rows;
  if (!cols || !rows || !bytes || bytes.length < total * 4) return null;
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (bytes[i * 4 + 3] !== 0) mask[i] = 1;
  }
  cleanIslands(mask, cols, rows);
  let minC = cols;
  let maxC = -1;
  let minR = rows;
  let maxR = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!mask[r * cols + c]) continue;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
  }
  if (maxC < 0) return null;

  // Nearest filled cell for every grid cell, so colors near the outline stay clean.
  const colorCell = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < total; i++) {
    if (mask[i]) {
      colorCell[i] = i;
      queue[tail++] = i;
    }
  }
  while (head < tail) {
    const i = queue[head++];
    const r = Math.floor(i / cols);
    const c = i - r * cols;
    const spread = (j: number) => {
      if (colorCell[j] !== -1) return;
      colorCell[j] = colorCell[i];
      queue[tail++] = j;
    };
    if (c > 0) spread(i - 1);
    if (c < cols - 1) spread(i + 1);
    if (r > 0) spread(i - cols);
    if (r < rows - 1) spread(i + cols);
  }

  return {
    cols,
    rows,
    minC: fullFrame ? 0 : minC,
    minR: fullFrame ? 0 : minR,
    cw: fullFrame ? cols : maxC - minC + 1,
    ch: fullFrame ? rows : maxR - minR + 1,
    mask,
    colorCell,
    cells: bytes,
    mirror,
  };
}

/** Map normalized view coordinates (0..1, bottom-left origin) to a cell index. */
function sampleIndex(view: ViewSampler, xn: number, yn: number): number {
  const u = Math.min(1, Math.max(0, view.mirror ? 1 - xn : xn));
  const v = Math.min(1, Math.max(0, yn));
  const c = Math.min(view.cols - 1, view.minC + Math.floor(u * view.cw));
  const r = Math.min(view.rows - 1, view.minR + Math.floor((1 - v) * view.ch));
  return r * view.cols + c;
}

function sampleFilled(view: ViewSampler, xn: number, yn: number): boolean {
  return view.mask[sampleIndex(view, xn, yn)] === 1;
}

/** 2x2 coverage sample so slanted sprite edges round off instead of stepping by voxels. */
function coverage(view: ViewSampler, xn: number, yn: number, dx: number, dy: number): number {
  let sum = 0;
  for (const oy of [-0.25, 0.25]) {
    for (const ox of [-0.25, 0.25]) {
      if (sampleFilled(view, xn + ox * dx, yn + oy * dy)) sum += 1;
    }
  }
  return sum / 4;
}

function readColor(view: ViewSampler, xn: number, yn: number, out: Float32Array, offset: number): void {
  const u = Math.min(1, Math.max(0, view.mirror ? 1 - xn : xn));
  const v = Math.min(1, Math.max(0, yn));
  const gx = view.minC + u * view.cw - 0.5;
  const gy = view.minR + (1 - v) * view.ch - 0.5;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  let r = 0;
  let g = 0;
  let b = 0;
  // Bilinear blend of the nearest filled cell colors, so sprite lines stay soft on the mesh.
  const corner = (c: number, row: number, w: number) => {
    if (w <= 0) return;
    const cc = Math.min(view.cols - 1, Math.max(0, c));
    const rr = Math.min(view.rows - 1, Math.max(0, row));
    const idx = view.colorCell[rr * view.cols + cc];
    if (idx < 0) return;
    const o = idx * 4;
    r += SRGB_LUT[view.cells[o]] * w;
    g += SRGB_LUT[view.cells[o + 1]] * w;
    b += SRGB_LUT[view.cells[o + 2]] * w;
  };
  corner(x0, y0, (1 - fx) * (1 - fy));
  corner(x0 + 1, y0, fx * (1 - fy));
  corner(x0, y0 + 1, (1 - fx) * fy);
  corner(x0 + 1, y0 + 1, fx * fy);
  out[offset] = r;
  out[offset + 1] = g;
  out[offset + 2] = b;
}

function blurAxis(src: Float32Array, dst: Float32Array, W: number, H: number, D: number, axis: 0 | 1 | 2): void {
  const at = (x: number, y: number, z: number) => (y * D + z) * W + x;
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const xl = axis === 0 ? Math.max(0, x - 1) : x;
        const xr = axis === 0 ? Math.min(W - 1, x + 1) : x;
        const yl = axis === 1 ? Math.max(0, y - 1) : y;
        const yr = axis === 1 ? Math.min(H - 1, y + 1) : y;
        const zl = axis === 2 ? Math.max(0, z - 1) : z;
        const zr = axis === 2 ? Math.min(D - 1, z + 1) : z;
        const l = src[at(xl, yl, zl)];
        const m = src[at(x, y, z)];
        const r = src[at(xr, yr, zr)];
        dst[at(x, y, z)] = (l + 2 * m + r) * 0.25;
      }
    }
  }
}

function smoothField(src: Float32Array, W: number, H: number, D: number): Float32Array {
  const a = new Float32Array(src.length);
  const b = new Float32Array(src.length);
  blurAxis(src, a, W, H, D, 0);
  blurAxis(a, b, W, H, D, 1);
  blurAxis(b, a, W, H, D, 2);
  blurAxis(a, b, W, H, D, 0);
  blurAxis(b, a, W, H, D, 1);
  blurAxis(a, b, W, H, D, 2);
  blurAxis(b, a, W, H, D, 0);
  blurAxis(a, b, W, H, D, 1);
  blurAxis(b, a, W, H, D, 2);
  return a;
}

export function buildImageVolume(spec: ModelSpec, data: ImageModelData): THREE.Group | null {
  const sideView = data.views?.side;
  if (!sideView) return null;
  const fullFrame = data.views?.align === 'full';
  const front = makeSampler(data, false, fullFrame);
  const side = makeSampler(sideView, false, fullFrame);
  const back = data.views?.back ? makeSampler(data.views.back, true, fullFrame) : null;
  if (!front || !side) return null;

  // Voxel grid: height fills NY; width and depth follow each view's aspect. A shared
  // turnaround frame keeps one scale for all views, so relative depth and alignment stay true.
  let NY = spec.detail === 'low' ? 48 : spec.detail === 'medium' ? 60 : 72;
  const aspectX = fullFrame ? front.cols / front.rows : front.cw / front.ch;
  const aspectZ = fullFrame ? side.cols / side.rows : side.cw / side.ch;
  let NX = Math.max(8, Math.round(NY * aspectX));
  let NZ = Math.max(8, Math.round(NY * aspectZ));
  const maxDim = Math.max(NX, NY, NZ);
  if (maxDim > 120) {
    const f = 120 / maxDim;
    NX = Math.max(8, Math.round(NX * f));
    NY = Math.max(40, Math.round(NY * f));
    NZ = Math.max(8, Math.round(NZ * f));
  }
  const u = GRID_MAX_SIDE / Math.max(NX, NY, NZ);

  const total = NX * NY * NZ;
  const occ = new Uint8Array(total);
  const occAt = (x: number, y: number, z: number) => (y * NZ + z) * NX + x;
  let solid = 0;
  for (let y = 0; y < NY; y++) {
    const yn = (y + 0.5) / NY;
    for (let z = 0; z < NZ; z++) {
      const zn = (z + 0.5) / NZ;
      if (coverage(side, zn, yn, 1 / NZ, 1 / NY) < 0.5) continue;
      for (let x = 0; x < NX; x++) {
        const xn = (x + 0.5) / NX;
        if (coverage(front, xn, yn, 1 / NX, 1 / NY) < 0.5) continue;
        if (back && coverage(back, xn, yn, 1 / NX, 1 / NY) < 0.5) continue;
        occ[occAt(x, y, z)] = 1;
        solid += 1;
      }
    }
  }
  if (solid === 0) return null;

  // Padded node field (one empty ring all around so the surface always closes).
  const W = NX + 2;
  const H = NY + 2;
  const D = NZ + 2;
  const nodeAt = (x: number, y: number, z: number) => (y * D + z) * W + x;
  const raw = new Float32Array(W * H * D);
  for (let y = 0; y < NY; y++) {
    for (let z = 0; z < NZ; z++) {
      for (let x = 0; x < NX; x++) {
        if (occ[occAt(x, y, z)]) raw[nodeAt(x + 1, y + 1, z + 1)] = 1;
      }
    }
  }
  const field = smoothField(raw, W, H, D);
  // Keep a floor under thin sprite parts (swords, ears, antennae) so blur never erases them.
  for (let y = 0; y < NY; y++) {
    for (let z = 0; z < NZ; z++) {
      for (let x = 0; x < NX; x++) {
        if (!occ[occAt(x, y, z)]) continue;
        const i = nodeAt(x + 1, y + 1, z + 1);
        if (field[i] < 0.56) field[i] = 0.56;
      }
    }
  }

  // Surface nets: one vertex per sign-changing cell, quads around sign-changing edges.
  const CW = W - 1;
  const CH = H - 1;
  const CD = D - 1;
  const cellVert = new Int32Array(CW * CH * CD).fill(-1);
  const cellAt = (x: number, y: number, z: number) => (y * CD + z) * CW + x;

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cF = new Float32Array(3);
  const cB = new Float32Array(3);
  const cS = new Float32Array(3);

  for (let cy = 0; cy < CH; cy++) {
    for (let cz = 0; cz < CD; cz++) {
      for (let cx = 0; cx < CW; cx++) {
        const v000 = field[nodeAt(cx, cy, cz)];
        const v100 = field[nodeAt(cx + 1, cy, cz)];
        const v010 = field[nodeAt(cx, cy + 1, cz)];
        const v110 = field[nodeAt(cx + 1, cy + 1, cz)];
        const v001 = field[nodeAt(cx, cy, cz + 1)];
        const v101 = field[nodeAt(cx + 1, cy, cz + 1)];
        const v011 = field[nodeAt(cx, cy + 1, cz + 1)];
        const v111 = field[nodeAt(cx + 1, cy + 1, cz + 1)];
        const mask = (v000 >= ISO ? 1 : 0) | (v100 >= ISO ? 2 : 0) | (v010 >= ISO ? 4 : 0)
          | (v110 >= ISO ? 8 : 0) | (v001 >= ISO ? 16 : 0) | (v101 >= ISO ? 32 : 0)
          | (v011 >= ISO ? 64 : 0) | (v111 >= ISO ? 128 : 0);
        if (mask === 0 || mask === 255) continue;

        // Average of the crossings on the cell's 12 edges.
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        const crossing = (a: number, b: number): number => (ISO - a) / (b - a);
        const edge = (a: number, b: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
          if ((a >= ISO) === (b >= ISO)) return;
          const t = crossing(a, b);
          sx += x0 + (x1 - x0) * t;
          sy += y0 + (y1 - y0) * t;
          sz += z0 + (z1 - z0) * t;
          n += 1;
        };
        edge(v000, v100, 0, 0, 0, 1, 0, 0);
        edge(v010, v110, 0, 1, 0, 1, 1, 0);
        edge(v001, v101, 0, 0, 1, 1, 0, 1);
        edge(v011, v111, 0, 1, 1, 1, 1, 1);
        edge(v000, v010, 0, 0, 0, 0, 1, 0);
        edge(v100, v110, 1, 0, 0, 1, 1, 0);
        edge(v001, v011, 0, 0, 1, 0, 1, 1);
        edge(v101, v111, 1, 0, 1, 1, 1, 1);
        edge(v000, v001, 0, 0, 0, 0, 0, 1);
        edge(v010, v011, 0, 1, 0, 0, 1, 1);
        edge(v100, v101, 1, 0, 0, 1, 0, 1);
        edge(v110, v111, 1, 1, 0, 1, 1, 1);
        if (n === 0) continue;
        const lx = sx / n;
        const ly = sy / n;
        const lz = sz / n;

        // Outward normal from the gradient of the field (inside = high value).
        const gx = (1 - ly) * (1 - lz) * (v100 - v000) + ly * (1 - lz) * (v110 - v010)
          + (1 - ly) * lz * (v101 - v001) + ly * lz * (v111 - v011);
        const gy = (1 - lx) * (1 - lz) * (v010 - v000) + lx * (1 - lz) * (v110 - v100)
          + (1 - lx) * lz * (v011 - v001) + lx * lz * (v111 - v101);
        const gz = (1 - lx) * (1 - ly) * (v001 - v000) + lx * (1 - ly) * (v101 - v100)
          + (1 - lx) * ly * (v011 - v010) + lx * ly * (v111 - v110);
        let nx = -gx;
        let ny = -gy;
        let nz = -gz;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-8) {
          nx = 0;
          ny = 1;
          nz = 0;
        } else {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        }

        // Lattice units -> model coordinates (image subject spans 0..NX, 0..NY, 0..NZ).
        const ax = cx + lx - 0.5;
        const ay = cy + ly - 0.5;
        const az = cz + lz - 0.5;
        positions.push((ax - NX / 2) * u, (ay - NY / 2) * u, (az - NZ / 2) * u);
        normals.push(nx, ny, nz);

        const xn = ax / NX;
        const yn = ay / NY;
        const zn = az / NZ;
        readColor(front, xn, yn, cF, 0);
        if (back) readColor(back, xn, yn, cB, 0);
        readColor(side, zn, yn, cS, 0);
        let wF = Math.max(0, nz) + Math.max(0, ny) * 0.5;
        let wB = Math.max(0, -nz) + Math.max(0, -ny) * 0.5;
        if (!back) {
          wF += wB;
          wB = 0;
        }
        const wS = Math.abs(nx);
        const wSum = wF + wB + wS || 1;
        colors.push(
          ((cF[0] * wF + cB[0] * wB + cS[0] * wS) / wSum) * LIFT,
          ((cF[1] * wF + cB[1] * wB + cS[1] * wS) / wSum) * LIFT,
          ((cF[2] * wF + cB[2] * wB + cS[2] * wS) / wSum) * LIFT,
        );

        cellVert[cellAt(cx, cy, cz)] = positions.length / 3 - 1;
      }
    }
  }

  const pushQuad = (a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    indices.push(a, b, c, a, c, d);
  };

  // Quads around every sign-changing lattice edge, wound so normals face outward.
  for (let y = 1; y < H - 1; y++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 0; x < W - 1; x++) {
        const inside0 = field[nodeAt(x, y, z)] >= ISO;
        const inside1 = field[nodeAt(x + 1, y, z)] >= ISO;
        if (inside0 === inside1) continue;
        const a = cellVert[cellAt(x, y - 1, z - 1)];
        const b = cellVert[cellAt(x, y, z - 1)];
        const c = cellVert[cellAt(x, y, z)];
        const d = cellVert[cellAt(x, y - 1, z)];
        if (inside0) pushQuad(a, b, c, d);
        else pushQuad(a, d, c, b);
      }
    }
  }
  for (let y = 0; y < H - 1; y++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const inside0 = field[nodeAt(x, y, z)] >= ISO;
        const inside1 = field[nodeAt(x, y + 1, z)] >= ISO;
        if (inside0 === inside1) continue;
        const a = cellVert[cellAt(x - 1, y, z - 1)];
        const b = cellVert[cellAt(x - 1, y, z)];
        const c = cellVert[cellAt(x, y, z)];
        const d = cellVert[cellAt(x, y, z - 1)];
        if (inside0) pushQuad(a, b, c, d);
        else pushQuad(a, d, c, b);
      }
    }
  }
  for (let y = 1; y < H - 1; y++) {
    for (let z = 0; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const inside0 = field[nodeAt(x, y, z)] >= ISO;
        const inside1 = field[nodeAt(x, y, z + 1)] >= ISO;
        if (inside0 === inside1) continue;
        const a = cellVert[cellAt(x - 1, y - 1, z)];
        const b = cellVert[cellAt(x, y - 1, z)];
        const c = cellVert[cellAt(x, y, z)];
        const d = cellVert[cellAt(x - 1, y, z)];
        if (inside0) pushQuad(a, b, c, d);
        else pushQuad(a, d, c, b);
      }
    }
  }

  if (positions.length === 0 || indices.length === 0) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = M('#ffffff', spec, { rough: 0.58, metal: 0.04 });
  mat.vertexColors = true;
  mat.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Image 3D form';
  mesh.castShadow = true;
  // The shadow map is too coarse for small sprite features and would band the surface.
  mesh.receiveShadow = false;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}
