import * as THREE from 'three';
import type { ModelSpec } from '../types';
import { M, put, cylGeo, torusGeo, rboxGeo, tint, isDark } from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

const GRID_MAX_SIDE = 2.15;
const BASE_H = 0.26;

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
 * Builds a 3D relief directly from the uploaded image.
 * Each foreground pixel cell becomes an extruded block: colored, height-mapped from
 * brightness and saturation, with side walls so the silhouette reads as a solid object.
 */
export const buildImageRelief: Builder = (spec) => {
  const data = spec.imageModel;
  if (!data) return fallbackPlaque(spec);

  const { cols, rows, cutout } = data;
  const bytes = decodeCells(data.cells);
  const total = cols * rows;
  if (!cols || !rows || bytes.length < total * 4) return fallbackPlaque(spec);

  const baseThickness = cutout ? 0.16 : 0.05;
  const reliefAmp = cutout ? 0.2 : 0.24;
  const frontZ = new Float32Array(total);
  let minC = cols;
  let maxC = -1;
  let minR = rows;
  let maxR = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const depth = bytes[i * 4 + 3];
      if (depth === 0) continue;
      frontZ[i] = baseThickness + (depth / 255) * reliefAmp;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
  }
  if (maxC < 0) return fallbackPlaque(spec);

  const u = GRID_MAX_SIDE / Math.max(cols, rows);
  const fw = (maxC - minC + 1) * u;
  const xCenter = (minC + maxC) / 2;
  const cellX = (c: number) => (c - xCenter) * u;
  const cellBottom = (r: number) => BASE_H + (maxR - r) * u;

  // Linear-space cell colors (slightly lifted so ACES tone mapping keeps them vivid).
  const baseCols = new Float32Array(total * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < total; i++) {
    if (bytes[i * 4 + 3] === 0) continue;
    tmp.setRGB(bytes[i * 4] / 255, bytes[i * 4 + 1] / 255, bytes[i * 4 + 2] / 255, THREE.SRGBColorSpace);
    baseCols[i * 3] = tmp.r * 1.06;
    baseCols[i * 3 + 1] = tmp.g * 1.06;
    baseCols[i * 3 + 2] = tmp.b * 1.06;
  }

  const positions: number[] = [];
  const colors: number[] = [];

  type P = [number, number, number];
  const pushTri = (a: P, b: P, c: P, cell: number, shade: number) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const r = baseCols[cell * 3] * shade;
    const g = baseCols[cell * 3 + 1] * shade;
    const bl = baseCols[cell * 3 + 2] * shade;
    colors.push(r, g, bl, r, g, bl, r, g, bl);
  };
  const pushQuad = (p0: P, p1: P, p2: P, p3: P, cell: number, shade: number) => {
    pushTri(p0, p1, p2, cell, shade);
    pushTri(p0, p2, p3, cell, shade);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const zF = frontZ[i];
      if (zF === 0) continue;
      const x0 = cellX(c) - u / 2;
      const x1 = cellX(c) + u / 2;
      const y0 = cellBottom(r);
      const y1 = y0 + u;

      // Front face (+Z)
      pushQuad([x0, y0, zF], [x1, y0, zF], [x1, y1, zF], [x0, y1, zF], i, 1);
      // Back face (-Z)
      pushQuad([x0, y0, 0], [x0, y1, 0], [x1, y1, 0], [x1, y0, 0], i, 0.34);

      // Side walls: drop to the neighbor's front height, or all the way to the back.
      const nbUp = r > 0 ? frontZ[i - cols] : 0;
      if (nbUp < zF - 0.002) {
        pushQuad([x0, y1, nbUp], [x0, y1, zF], [x1, y1, zF], [x1, y1, nbUp], i, 0.56);
      }
      const nbDown = r < rows - 1 ? frontZ[i + cols] : 0;
      if (nbDown < zF - 0.002) {
        pushQuad([x0, y0, nbDown], [x1, y0, nbDown], [x1, y0, zF], [x0, y0, zF], i, 0.5);
      }
      const nbRight = c < cols - 1 ? frontZ[i + 1] : 0;
      if (nbRight < zF - 0.002) {
        pushQuad([x1, y0, nbRight], [x1, y1, nbRight], [x1, y1, zF], [x1, y0, zF], i, 0.56);
      }
      const nbLeft = c > 0 ? frontZ[i - 1] : 0;
      if (nbLeft < zF - 0.002) {
        pushQuad([x0, y0, nbLeft], [x0, y0, zF], [x0, y1, zF], [x0, y1, nbLeft], i, 0.5);
      }
    }
  }

  const g = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const reliefMat = M('#ffffff', spec, { rough: 0.58, metal: 0.04 });
  reliefMat.vertexColors = true;
  reliefMat.needsUpdate = true;
  const relief = new THREE.Mesh(geo, reliefMat);
  relief.name = 'Image relief';
  relief.castShadow = true;
  relief.receiveShadow = true;
  g.add(relief);

  // Display base, colored from the image palette.
  const baseR = Math.max(0.52, Math.min(fw * 0.5 + 0.28, 1.42));
  const baseColor = isDark(spec.colors[1]) ? spec.colors[1] : tint(spec.colors[1], -0.08);
  const baseMat = M(baseColor, spec, { rough: 0.42, metal: 0.34 });
  put(g, cylGeo(baseR, baseR * 1.04, BASE_H, 48), baseMat, [0, BASE_H / 2, 0]);
  put(g, torusGeo(baseR * 0.97, 0.022, 8, 56), M(spec.colors[2], spec, { rough: 0.3, metal: 0.5 }), [0, BASE_H + 0.004, 0], [Math.PI / 2, 0, 0]);
  put(
    g,
    rboxGeo(Math.max(0.34, Math.min(fw * 0.46, 0.9)), 0.05, 0.24, 0.02),
    M(spec.colors[0], spec, { rough: 0.36, metal: 0.3 }),
    [0, BASE_H + 0.02, baseR * 0.7],
  );
  // Small back support so the relief stands firmly on the base.
  put(
    g,
    rboxGeo(Math.max(0.4, Math.min(fw * 0.5, 1.0)), 0.46, 0.14, 0.04),
    M(tint(baseColor, -0.06), spec, { rough: 0.5, metal: 0.2 }),
    [0, BASE_H + 0.2, -0.07],
  );

  return g;
};
