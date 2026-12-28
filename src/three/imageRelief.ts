import * as THREE from 'three';
import type { ModelSpec } from '../types';
import { M, put, cylGeo, torusGeo, rboxGeo } from './core';
import { buildImageVolume } from './imageVolume';

type Builder = (spec: ModelSpec) => THREE.Group;
type P = [number, number, number];

/** Longest side of the image model in scene units. CAD export scales this to 100 mm. */
const GRID_MAX_SIDE = 2.4;

function decodeCells(cells: string): Uint8Array {
  try {
    const binary = atob(cells);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return new Uint8Array();
  }
}

/** Fallback plaque for an image model that lost its pixel grid. */
function fallbackPlaque(spec: ModelSpec): THREE.Group {
  const g = new THREE.Group();
  const body = M(spec.colors[0], spec, { rough: 0.55, metal: 0.1 });
  put(g, rboxGeo(1.6, 1.3, 0.22, 0.09), body, [0, 1.0, 0]);
  put(g, torusGeo(0.36, 0.08, 12, 32), M(spec.colors[2], spec, { rough: 0.34, metal: 0.35 }), [0, 1.0, 0.12]);
  put(g, cylGeo(0.85, 0.9, 0.22, 40), M(spec.colors[1], spec, { rough: 0.45, metal: 0.25 }), [0, 0.11, 0]);
  return g;
}

/**
 * Builds a solid 3D relief directly from the uploaded image.
 * The image is cropped to its subject and lifted into one closed mesh: a flat back at z = 0,
 * thick side walls and a rounded inflated front with image-driven detail. The outline is cut
 * from a smoothed coverage field so diagonal edges stay smooth instead of stair-stepped.
 * CAD export lays the model flat so the image fills the full 100 mm print size.
 */
export const buildImageRelief: Builder = (spec) => {
  const data = spec.imageModel;
  if (!data) return fallbackPlaque(spec);

  // Front, side and back views fuse into a true 3D volume instead of a single-view relief.
  if (data.views?.side) {
    const volume = buildImageVolume(spec, data);
    if (volume) return volume;
  }

  const { cols, rows, cutout } = data;
  const bytes = decodeCells(data.cells);
  const total = cols * rows;
  if (!cols || !rows || bytes.length < total * 4) return fallbackPlaque(spec);

  // Mask, depth signal (0..1) and the bounding box of the visible subject.
  const mask = new Uint8Array(total);
  const signal = new Float32Array(total);
  let minC = cols;
  let maxC = -1;
  let minR = rows;
  let maxR = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const depth = bytes[i * 4 + 3];
      if (depth === 0) continue;
      mask[i] = 1;
      signal[i] = depth / 255;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
  }
  if (maxC < 0) return fallbackPlaque(spec);

  // Work in a grid cropped to the subject so the image fills the full print size.
  const cw = maxC - minC + 1;
  const ch = maxR - minR + 1;
  const cellCount = cw * ch;
  const spanCells = Math.max(cw, ch);
  const span = GRID_MAX_SIDE;
  const u = span / spanCells;

  const sourceIndex = (c: number, r: number) => (r + minR) * cols + (c + minC);
  const filled = (c: number, r: number): boolean => {
    if (c < 0 || r < 0 || c >= cw || r >= ch) return false;
    return mask[sourceIndex(c, r)] === 1;
  };

  // Relief look: sculpted builds a deep dome with surface detail; flat keeps a thin
  // plaque with a small raised picture so the silhouette stays clean for keychains.
  const style = spec.relief?.style ?? 'sculpted';
  const depthInput = spec.relief?.depth ?? 1;
  const depth = Number.isFinite(depthInput) ? Math.min(2.2, Math.max(0.35, depthInput)) : 1;
  const flat = style === 'flat';
  const base = (flat ? 0.06 : 0.08) * span;
  const volume = (flat ? 0.05 : (cutout ? 0.24 : 0.2)) * span * (flat ? 1 : depth);
  const detailAmp = (flat ? 0.028 : 0.075) * span * (flat ? 1 : depth);
  const shoulder = Math.max(3, (flat ? 0.09 : 0.22) * spanCells);

  // Base + detail height per cell.
  const cellHeight = new Float32Array(cellCount);
  for (let r = 0; r < ch; r++) {
    for (let c = 0; c < cw; c++) {
      if (!filled(c, r)) continue;
      cellHeight[r * cw + c] = base + detailAmp * signal[sourceIndex(c, r)];
    }
  }

  // Cell colors in linear space (lifted a little so ACES tone mapping keeps them vivid).
  const cellCols = new Float32Array(cellCount * 3);
  const tmp = new THREE.Color();
  for (let r = 0; r < ch; r++) {
    for (let c = 0; c < cw; c++) {
      if (!filled(c, r)) continue;
      const src = sourceIndex(c, r);
      tmp.setRGB(bytes[src * 4] / 255, bytes[src * 4 + 1] / 255, bytes[src * 4 + 2] / 255, THREE.SRGBColorSpace);
      const li = (r * cw + c) * 3;
      cellCols[li] = tmp.r * 1.06;
      cellCols[li + 1] = tmp.g * 1.06;
      cellCols[li + 2] = tmp.b * 1.06;
    }
  }

  // Node grid: node (pc, pr) sits at the center of image cell (pc - 1, pr - 1), padded by one empty ring.
  const pw = cw + 2;
  const ph = ch + 2;
  const nodeCount = pw * ph;
  const coverage = new Float32Array(nodeCount);
  const nodeCell = new Int32Array(nodeCount).fill(-1);
  const rawHeight = new Float32Array(nodeCount).fill(base);
  for (let pr = 1; pr < ph - 1; pr++) {
    for (let pc = 1; pc < pw - 1; pc++) {
      const c = pc - 1;
      const r = pr - 1;
      if (!filled(c, r)) continue;
      const i = pr * pw + pc;
      coverage[i] = 1;
      nodeCell[i] = r * cw + c;
      rawHeight[i] = cellHeight[r * cw + c];
    }
  }

  // Separable 3x3 binomial blur ([1 2 1] / 4). Used to smooth the coverage outline and detail.
  const blurPass = (src: Float32Array): Float32Array => {
    const tmpH = new Float32Array(nodeCount);
    const dst = new Float32Array(nodeCount);
    for (let pr = 0; pr < ph; pr++) {
      for (let pc = 0; pc < pw; pc++) {
        const l = src[pr * pw + Math.max(0, pc - 1)];
        const m = src[pr * pw + pc];
        const r = src[pr * pw + Math.min(pw - 1, pc + 1)];
        tmpH[pr * pw + pc] = (l + 2 * m + r) * 0.25;
      }
    }
    for (let pr = 0; pr < ph; pr++) {
      const up = Math.max(0, pr - 1);
      const down = Math.min(ph - 1, pr + 1);
      for (let pc = 0; pc < pw; pc++) {
        dst[pr * pw + pc] = (tmpH[up * pw + pc] + 2 * tmpH[pr * pw + pc] + tmpH[down * pw + pc]) * 0.25;
      }
    }
    return dst;
  };
  const blurredCov = blurPass(blurPass(blurPass(coverage)));
  // Keep a floor under thin lines and stems so light blur never erases them.
  const cov = new Float32Array(nodeCount);
  for (let i = 0; i < nodeCount; i++) cov[i] = Math.max(blurredCov[i], coverage[i] * 0.72);
  const detailHeight = blurPass(blurPass(rawHeight));

  // Distance from the smooth 0.5 coverage contour, measured on a 4x upsample so the inflated
  // dome follows the smooth outline instead of cell-sized steps.
  const SUB = 4;
  const uw = (pw - 1) * SUB + 1;
  const uh = (ph - 1) * SUB + 1;
  const upCount = uw * uh;
  const upDist = new Float32Array(upCount);
  for (let uy = 0; uy < uh; uy++) {
    const gy = uy / SUB;
    const y0 = Math.min(ph - 2, Math.floor(gy));
    const fy = gy - y0;
    for (let ux = 0; ux < uw; ux++) {
      const gx = ux / SUB;
      const x0 = Math.min(pw - 2, Math.floor(gx));
      const fx = gx - x0;
      const i = y0 * pw + x0;
      const v00 = cov[i];
      const v10 = cov[i + 1];
      const v01 = cov[i + pw];
      const v11 = cov[i + pw + 1];
      const v = (v00 + (v10 - v00) * fx) * (1 - fy) + (v01 + (v11 - v01) * fx) * fy;
      upDist[uy * uw + ux] = v >= 0.5 ? 1e6 : 0;
    }
  }
  const UDIAG = 1.41421356;
  for (let y = 0; y < uh; y++) {
    for (let x = 0; x < uw; x++) {
      const i = y * uw + x;
      if (upDist[i] === 0) continue;
      let d = upDist[i];
      if (x > 0) d = Math.min(d, upDist[i - 1] + 1);
      if (y > 0) d = Math.min(d, upDist[i - uw] + 1);
      if (y > 0 && x > 0) d = Math.min(d, upDist[i - uw - 1] + UDIAG);
      if (y > 0 && x < uw - 1) d = Math.min(d, upDist[i - uw + 1] + UDIAG);
      upDist[i] = d;
    }
  }
  for (let y = uh - 1; y >= 0; y--) {
    for (let x = uw - 1; x >= 0; x--) {
      const i = y * uw + x;
      if (upDist[i] === 0) continue;
      let d = upDist[i];
      if (x < uw - 1) d = Math.min(d, upDist[i + 1] + 1);
      if (y < uh - 1) d = Math.min(d, upDist[i + uw] + 1);
      if (y < uh - 1 && x < uw - 1) d = Math.min(d, upDist[i + uw + 1] + UDIAG);
      if (y < uh - 1 && x > 0) d = Math.min(d, upDist[i + uw - 1] + UDIAG);
      upDist[i] = d;
    }
  }

  // Final node height = smoothed detail + smoothstep shoulder from the contour distance.
  const nodeHeight = new Float32Array(nodeCount);
  for (let pr = 0; pr < ph; pr++) {
    for (let pc = 0; pc < pw; pc++) {
      const i = pr * pw + pc;
      const dCells = upDist[(pr * SUB) * uw + pc * SUB] / SUB;
      const t = Math.min(1, Math.max(0, dCells / shoulder));
      const bulge = t * t * (3 - 2 * t);
      nodeHeight[i] = detailHeight[i] + bulge * volume;
    }
  }

  // Smooth normals from the node-height gradient (clamped so slopes stay printable).
  const nodeNormal = new Float32Array(nodeCount * 3);
  const slope = (v: number) => Math.max(-1.6, Math.min(1.6, v));
  for (let pr = 0; pr < ph; pr++) {
    for (let pc = 0; pc < pw; pc++) {
      const l = Math.max(0, pc - 1);
      const r = Math.min(pw - 1, pc + 1);
      const up = Math.max(0, pr - 1);
      const down = Math.min(ph - 1, pr + 1);
      const dhdx = slope((nodeHeight[pr * pw + r] - nodeHeight[pr * pw + l]) / (Math.max(1, r - l) * u));
      const dhdy = slope((nodeHeight[up * pw + pc] - nodeHeight[down * pw + pc]) / (Math.max(1, down - up) * u));
      const len = Math.hypot(dhdx, dhdy, 1);
      const o = (pr * pw + pc) * 3;
      nodeNormal[o] = -dhdx / len;
      nodeNormal[o + 1] = -dhdy / len;
      nodeNormal[o + 2] = 1 / len;
    }
  }

  // Nearest filled cell for every node, so cut cells near the outline still get the right color.
  const nearest = new Int32Array(nodeCount).fill(-1);
  {
    const nq = new Int32Array(nodeCount);
    let nh = 0;
    let nt = 0;
    for (let i = 0; i < nodeCount; i++) {
      if (nodeCell[i] >= 0) {
        nearest[i] = nodeCell[i];
        nq[nt++] = i;
      }
    }
    while (nh < nt) {
      const i = nq[nh++];
      const pr = Math.floor(i / pw);
      const pc = i - pr * pw;
      const spread = (j: number) => {
        if (nearest[j] !== -1) return;
        nearest[j] = nearest[i];
        nq[nt++] = j;
      };
      if (pc > 0) spread(i - 1);
      if (pc < pw - 1) spread(i + 1);
      if (pr > 0) spread(i - pw);
      if (pr < ph - 1) spread(i + pw);
    }
  }

  // Node colors (linear); the front surface blends them, so color edges look anti-aliased.
  const nodeCol = new Float32Array(nodeCount * 3);
  for (let i = 0; i < nodeCount; i++) {
    const cell = nearest[i];
    if (cell < 0) continue;
    nodeCol[i * 3] = cellCols[cell * 3];
    nodeCol[i * 3 + 1] = cellCols[cell * 3 + 1];
    nodeCol[i * 3 + 2] = cellCols[cell * 3 + 2];
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const nodeX = (pc: number) => (pc - cw / 2 - 0.5) * u;
  const nodeY = (pr: number) => (ch / 2 - pr + 0.5) * u;
  const nodePos = (pc: number, pr: number): P => [nodeX(pc), nodeY(pr), nodeHeight[pr * pw + pc]];
  const nodeNorm = (pc: number, pr: number): P => {
    const o = (pr * pw + pc) * 3;
    return [nodeNormal[o], nodeNormal[o + 1], nodeNormal[o + 2]];
  };
  const nodeColor = (pc: number, pr: number): P => {
    const o = (pr * pw + pc) * 3;
    return [nodeCol[o], nodeCol[o + 1], nodeCol[o + 2]];
  };
  const pushVertex = (p: P, n: P, c: P, shade: number) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0] * shade, c[1] * shade, c[2] * shade);
  };
  const shadeColor = (cell: number, shade: number): P => [
    cellCols[cell * 3] * shade,
    cellCols[cell * 3 + 1] * shade,
    cellCols[cell * 3 + 2] * shade,
  ];
  const BACK_N: P = [0, 0, -1];

  /** Vertical wall between two bottom points and their top heights, facing "outward". */
  const pushWall = (col: P, aB: P, bB: P, aT: P, bT: P, outward: P) => {
    const emit = (p0: P, p1: P, p2: P) => {
      const ux = p1[0] - p0[0];
      const uy = p1[1] - p0[1];
      const uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0];
      const vy = p2[1] - p0[1];
      const vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      let q1 = p1;
      let q2 = p2;
      if (nx * outward[0] + ny * outward[1] + nz * outward[2] < 0) {
        q1 = p2;
        q2 = p1;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const n: P = [nx, ny, nz];
      pushVertex(p0, n, col, 1);
      pushVertex(q1, n, col, 1);
      pushVertex(q2, n, col, 1);
    };
    emit(aB, bB, bT);
    emit(aB, bT, aT);
  };

  // Point on a grid edge where the coverage field crosses 0.5. Cached per edge so two
  // neighbouring cells use the exact same point and the mesh stays closed.
  interface Point { p: P; n: P; c: P; cross: boolean }
  const hCache = new Map<number, Point>();
  const vCache = new Map<number, Point>();
  const lerpP = (a: P, b: P, t: number): P => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const unit = (v: P): P => {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  };
  const crossH = (pc: number, pr: number): Point => {
    const key = pr * pw + pc;
    const hit = hCache.get(key);
    if (hit) return hit;
    const a = pr * pw + pc;
    const b = a + 1;
    const t = (0.5 - cov[a]) / (cov[b] - cov[a]);
    const point: Point = {
      p: [nodeX(pc) + t * u, nodeY(pr), nodeHeight[a] + (nodeHeight[b] - nodeHeight[a]) * t],
      n: unit(lerpP(nodeNorm(pc, pr), nodeNorm(pc + 1, pr), t)),
      c: lerpP(nodeColor(pc, pr), nodeColor(pc + 1, pr), t),
      cross: true,
    };
    hCache.set(key, point);
    return point;
  };
  const crossV = (pc: number, pr: number): Point => {
    const key = pr * pw + pc;
    const hit = vCache.get(key);
    if (hit) return hit;
    const a = pr * pw + pc;
    const b = a + pw;
    const t = (0.5 - cov[a]) / (cov[b] - cov[a]);
    const point: Point = {
      p: [nodeX(pc), nodeY(pr) - t * u, nodeHeight[a] + (nodeHeight[b] - nodeHeight[a]) * t],
      n: unit(lerpP(nodeNorm(pc, pr), nodeNorm(pc, pr + 1), t)),
      c: lerpP(nodeColor(pc, pr), nodeColor(pc, pr + 1), t),
      cross: true,
    };
    vCache.set(key, point);
    return point;
  };

  const INSIDE = 0.5;
  // Marching squares over the coverage field. Each square is cut into a polygon; the front
  // and back get fans and consecutive contour crossings become the side walls.
  for (let pr = 0; pr < ph - 1; pr++) {
    for (let pc = 0; pc < pw - 1; pc++) {
      const cpc = [pc, pc + 1, pc + 1, pc];
      const cpr = [pr, pr, pr + 1, pr + 1];
      const vals = [
        cov[pr * pw + pc],
        cov[pr * pw + pc + 1],
        cov[(pr + 1) * pw + pc + 1],
        cov[(pr + 1) * pw + pc],
      ];
      const flags = [vals[0] >= INSIDE, vals[1] >= INSIDE, vals[2] >= INSIDE, vals[3] >= INSIDE];
      if (!flags[0] && !flags[1] && !flags[2] && !flags[3]) continue;

      // Solid color for walls and the back comes from the most covered corner.
      let best = -1;
      let bestVal = -1;
      for (let k = 0; k < 4; k++) {
        if (flags[k] && vals[k] > bestVal) {
          bestVal = vals[k];
          best = k;
        }
      }
      const colorCell = nearest[cpr[best] * pw + cpc[best]];
      if (colorCell < 0) continue;

      const poly: Point[] = [];
      for (let k = 0; k < 4; k++) {
        if (flags[k]) {
          const c = cpc[k];
          const r = cpr[k];
          poly.push({ p: nodePos(c, r), n: nodeNorm(c, r), c: nodeColor(c, r), cross: false });
        }
        if (flags[k] !== flags[(k + 1) % 4]) {
          if (k === 0) poly.push(crossH(pc, pr));
          else if (k === 1) poly.push(crossV(pc + 1, pr));
          else if (k === 2) poly.push(crossH(pc, pr + 1));
          else poly.push(crossV(pc, pr));
        }
      }
      const n = poly.length;
      if (n < 3) continue;

      // Front fan (+Z). The polygon walk is clockwise in world space, so fan in reverse.
      for (let i = 1; i < n - 1; i++) {
        pushVertex(poly[0].p, poly[0].n, poly[0].c, 1);
        pushVertex(poly[i + 1].p, poly[i + 1].n, poly[i + 1].c, 1);
        pushVertex(poly[i].p, poly[i].n, poly[i].c, 1);
      }

      // Flat back fan at z = 0 (-Z), so the model sits on the print bed.
      const backCol = shadeColor(colorCell, 0.4);
      for (let i = 1; i < n - 1; i++) {
        pushVertex([poly[0].p[0], poly[0].p[1], 0], BACK_N, backCol, 1);
        pushVertex([poly[i].p[0], poly[i].p[1], 0], BACK_N, backCol, 1);
        pushVertex([poly[i + 1].p[0], poly[i + 1].p[1], 0], BACK_N, backCol, 1);
      }

      // Walls close the contour: consecutive crossings in the polygon form a side segment.
      const wallCol = shadeColor(colorCell, 0.62);
      for (let i = 0; i < n; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        if (!a.cross || !b.cross) continue;
        const dx = b.p[0] - a.p[0];
        const dy = b.p[1] - a.p[1];
        const len = Math.hypot(dx, dy);
        if (len < 1e-6) continue;
        pushWall(
          wallCol,
          [a.p[0], a.p[1], 0],
          [b.p[0], b.p[1], 0],
          a.p,
          b.p,
          [-dy / len, dx / len, 0],
        );
      }
    }
  }

  if (positions.length === 0) return fallbackPlaque(spec);

  const g = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const reliefMat = M('#ffffff', spec, { rough: 0.58, metal: 0.04 });
  reliefMat.vertexColors = true;
  reliefMat.needsUpdate = true;
  const relief = new THREE.Mesh(geo, reliefMat);
  relief.name = 'Image relief';
  relief.castShadow = true;
  // Receive shadows off: the shadow map is too coarse for the steep dome and would band it.
  relief.receiveShadow = false;
  g.add(relief);
  return g;
};
