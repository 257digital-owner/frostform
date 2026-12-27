import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, bone, rng, tint, isDark,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, octaGeo, dodecaGeo, icoGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

/** Curved cloth sail that bulges toward +Z. */
function sailGeo(w: number, h: number, bulge: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 8, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (w / 2);
    const ny = pos.getY(i) / (h / 2);
    pos.setZ(i, Math.cos(nx * Math.PI * 0.5) * bulge * (1 - 0.18 * ny * ny));
  }
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/* Sailing ship                                                        */
/* ------------------------------------------------------------------ */
export const buildShip: Builder = (spec) => {
  const g = new THREE.Group();
  const [sailColor, hullColor, accent] = spec.colors;
  const r = rng(spec.seed);
  const sail = M(sailColor, spec, { rough: 0.72, double: true });
  const sailShade = M(tint(sailColor, -0.1), spec, { rough: 0.76, double: true });
  const hull = M(hullColor, spec, { rough: 0.58, metal: 0.08 });
  const hullDark = M(tint(hullColor, -0.16), spec, { rough: 0.66, metal: 0.06 });
  const deck = M(isDark(hullColor) ? tint(hullColor, 0.32) : tint(hullColor, 0.18), spec, { rough: 0.74 });
  const trim = M(accent, spec, { rough: 0.3, metal: 0.62 });
  const glow = M(accent, spec, { rough: 0.22, emit: accent, emitI: 1.8 });
  const mast = mat('#6f4a2d', { rough: 0.74 });
  const rope = mat('#c9b385', { rough: 0.84 });
  const water = M('#2d9cc4', spec, { rough: 0.16, metal: 0.12, emit: '#0c5a78', emitI: 0.3 });
  const foam = M('#e9f7fb', spec, { rough: 0.6 });

  // Water base
  put(g, cylGeo(1.14, 1.24, 0.22, 44), M('#1d5f7d', spec, { rough: 0.34, metal: 0.25 }), [0, 0.11, 0]);
  put(g, cylGeo(1.06, 1.12, 0.1, 44), water, [0, 0.245, 0]);
  put(g, torusGeo(1.08, 0.035, 8, 52), foam, [0, 0.3, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + 0.25;
    const rad = 0.8 + r() * 0.18;
    put(g, sphereGeo(0.13 + r() * 0.05, 12, 8), i % 3 === 0 ? foam : water,
      [Math.cos(ang) * rad, 0.3, Math.sin(ang) * rad], [0, r() * 3, 0], [1.5, 0.4, 0.9]);
  }

  // Hull: side profile in (z, y), extruded across the beam
  const hs = new THREE.Shape();
  hs.moveTo(-1.02, 0.98);
  hs.quadraticCurveTo(-0.72, 0.34, 0, 0.32);
  hs.quadraticCurveTo(0.74, 0.34, 1.06, 0.92);
  hs.lineTo(1.03, 1.06);
  hs.quadraticCurveTo(0.55, 0.74, 0, 0.74);
  hs.quadraticCurveTo(-0.56, 0.74, -1.06, 1.08);
  hs.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hs, {
    depth: 0.5, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 2, curveSegments: 10,
  });
  hullGeo.translate(0, 0, -0.25);
  hullGeo.rotateY(-Math.PI / 2);
  put(g, hullGeo, hull, [0, 0.14, 0]);
  put(g, rboxGeo(0.42, 0.06, 1.5, 0.03), deck, [0, 0.9, 0.03]);
  // Stern castle
  put(g, rboxGeo(0.5, 0.28, 0.42, 0.07), hullDark, [0, 1.02, -0.68]);
  put(g, rboxGeo(0.54, 0.07, 0.48, 0.04), trim, [0, 1.21, -0.68]);
  put(g, rboxGeo(0.34, 0.15, 0.05, 0.03), deck, [0, 1.05, -0.45]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.03, 0.13, 0.2, 0.015), glow, [sgn * 0.252, 1.05, -0.68]);
    put(g, rboxGeo(0.035, 0.085, 1.18, 0.02), trim, [sgn * 0.275, 0.83, 0.02]);
    for (const z of [-0.4, -0.14, 0.14, 0.42]) {
      put(g, sphereGeo(0.048, 10, 8), glow, [sgn * 0.272, 0.68, z], [0, 0, 0], [0.45, 1, 1]);
    }
  }
  // Stern lantern
  put(g, cylGeo(0.03, 0.042, 0.2, 8), mast, [0, 1.35, -0.84]);
  put(g, sphereGeo(0.075, 14, 10), glow, [0, 1.5, -0.84]);

  // Bowsprit and stern pole
  bone(g, [0, 0.98, 0.94], [0, 1.32, 1.44], 0.045, mast, 8);
  put(g, sphereGeo(0.06, 12, 8), trim, [0, 1.32, 1.44]);
  bone(g, [0, 1.2, -0.86], [0, 1.56, -0.98], 0.026, mast, 8);

  const addYard = (z: number, y: number, half: number) => {
    bone(g, [-half, y, z], [half, y, z], 0.032, mast, 8);
    for (const sgn of [-1, 1]) put(g, sphereGeo(0.05, 10, 8), trim, [sgn * half, y, z]);
  };
  const addSail = (z: number, topY: number, w: number, h: number, cloth: THREE.Material, crest = false) => {
    const cy = topY - h * 0.5 - 0.03;
    put(g, sailGeo(w, h, 0.17), cloth, [0, cy, z + 0.06], [-0.05, 0, 0]);
    const stripe = cloth === sail ? sailShade : sail;
    put(g, sailGeo(w * 0.9, 0.08, 0.185), stripe, [0, topY - h * 0.36, z + 0.065], [-0.05, 0, 0]);
    put(g, sailGeo(w * 0.9, 0.08, 0.185), stripe, [0, topY - h * 0.72, z + 0.065], [-0.05, 0, 0]);
    if (crest) put(g, octaGeo(Math.min(w, h) * 0.16, 0), glow, [0, cy, z + 0.245], [0, 0, 0], [1, 1.3, 0.4]);
  };

  // Main mast
  bone(g, [0, 0.86, 0.02], [0, 2.62, 0.02], 0.062, mast, 12);
  bone(g, [0, 2.62, 0.02], [0, 3.14, 0.02], 0.038, mast, 10);
  put(g, sphereGeo(0.075, 14, 10), trim, [0, 3.19, 0.02]);
  put(g, cylGeo(0.16, 0.11, 0.11, 16, true), hullDark, [0, 2.34, 0.02]);
  put(g, torusGeo(0.16, 0.025, 8, 26), trim, [0, 2.39, 0.02], [Math.PI / 2, 0, 0]);
  addYard(0.02, 2.06, 0.56);
  addSail(0.02, 2.02, 1.02, 0.74, sail, true);
  addYard(0.02, 2.86, 0.4);
  addSail(0.02, 2.83, 0.72, 0.48, sailShade);
  // Main pennant
  put(g, rboxGeo(0.3, 0.14, 0.025, 0.02), trim, [0.17, 3.05, 0.02], [0, 0.1, 0.12]);

  // Fore mast
  bone(g, [0, 0.84, 0.56], [0, 2.24, 0.56], 0.05, mast, 12);
  bone(g, [0, 2.24, 0.56], [0, 2.62, 0.56], 0.034, mast, 10);
  put(g, sphereGeo(0.06, 12, 8), trim, [0, 2.66, 0.56]);
  addYard(0.56, 1.72, 0.44);
  addSail(0.56, 1.69, 0.8, 0.6, sail);
  addYard(0.56, 2.36, 0.32);
  addSail(0.56, 2.34, 0.56, 0.38, sailShade);

  // Mizzen mast
  bone(g, [0, 1.2, -0.5], [0, 2.12, -0.5], 0.04, mast, 10);
  put(g, sphereGeo(0.055, 12, 8), trim, [0, 2.16, -0.5]);
  addYard(-0.5, 1.72, 0.34);
  addSail(-0.5, 1.7, 0.62, 0.46, sail);

  // Rigging
  const rig = (a: [number, number, number], b: [number, number, number]) => bone(g, a, b, 0.012, rope, 5);
  rig([0, 2.58, 0.02], [0, 1.3, 1.42]);
  rig([0, 2.58, 0.02], [0, 1.5, -0.96]);
  rig([0, 2.2, 0.56], [0, 1.3, 1.42]);
  for (const sgn of [-1, 1]) {
    rig([0, 2.1, 0.02], [sgn * 0.24, 0.95, -0.06]);
    rig([0, 1.78, 0.56], [sgn * 0.23, 0.94, 0.5]);
  }

  // Deck cargo
  const barrel = (x: number, z: number, s: number) => {
    put(g, cylGeo(0.085 * s, 0.095 * s, 0.2 * s, 12), mast, [x, 0.93 + 0.1 * s, z]);
    put(g, torusGeo(0.09 * s, 0.018 * s, 6, 16), trim, [x, 0.93 + 0.16 * s, z], [Math.PI / 2, 0, 0]);
    put(g, torusGeo(0.09 * s, 0.018 * s, 6, 16), trim, [x, 0.93 + 0.05 * s, z], [Math.PI / 2, 0, 0]);
  };
  barrel(-0.09, 0.26, 1);
  barrel(0.08, 0.36, 0.82);
  put(g, rboxGeo(0.18, 0.16, 0.18, 0.03), deck, [-0.06, 1.0, -0.16], [0, 0.3, 0]);
  put(g, rboxGeo(0.18, 0.03, 0.18, 0.015), trim, [-0.06, 1.08, -0.16], [0, 0.3, 0]);

  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Stylized tree (oak, pine, willow, palm, bonsai)                     */
/* ------------------------------------------------------------------ */
export const buildTree: Builder = (spec) => {
  const g = new THREE.Group();
  const [leafColor, trunkColor, accent] = spec.colors;
  const p = spec.prompt.toLowerCase();
  const r = rng(spec.seed);
  const kind: 'oak' | 'pine' | 'willow' | 'palm' | 'bonsai' =
    /pine|spruce|fir|conifer|christmas/.test(p) ? 'pine'
      : /willow/.test(p) ? 'willow'
        : /palm/.test(p) ? 'palm'
          : /bonsai/.test(p) ? 'bonsai' : 'oak';

  const leaf = M(leafColor, spec, { rough: 0.72 });
  const leafDark = M(tint(leafColor, -0.13), spec, { rough: 0.78 });
  const leafLight = M(tint(leafColor, 0.12), spec, { rough: 0.68 });
  const bark = M(trunkColor, spec, { rough: 0.84 });
  const barkDark = M(tint(trunkColor, -0.15), spec, { rough: 0.88 });
  const accentMat = M(accent, spec, { rough: 0.36, metal: 0.25 });
  const glow = M(accent, spec, { rough: 0.24, emit: accent, emitI: 1.6 });
  const gold = M('#f2c45a', spec, { rough: 0.28, metal: 0.8 });
  const grass = M(kind === 'palm' ? '#8fb865' : '#5d9550', spec, { rough: 0.88 });
  const soil = M(kind === 'palm' ? '#e6cf9a' : '#6d9a54', spec, { rough: 0.9 });
  const rock = mat('#3d424d', { rough: 0.9, flat: true });
  const rock2 = mat('#59606d', { rough: 0.9, flat: true });
  const cream = mat('#f3e6c8', { rough: 0.76 });
  const potMat = M('#3a4a68', spec, { rough: 0.4, metal: 0.15 });

  let baseY = 0.44;

  if (kind === 'bonsai') {
    put(g, cylGeo(0.62, 0.76, 0.36, 36), potMat, [0, 0.18, 0]);
    put(g, torusGeo(0.63, 0.05, 10, 40), potMat, [0, 0.37, 0], [Math.PI / 2, 0, 0]);
    put(g, torusGeo(0.7, 0.035, 8, 40), accentMat, [0, 0.08, 0], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.56, 0.56, 0.05, 36), soil, [0, 0.37, 0]);
    put(g, dodecaGeo(0.2, 0), rock2, [0.34, 0.43, 0.2], [0.3, 0.8, 0], [1.3, 0.6, 1]);
    put(g, dodecaGeo(0.13, 0), rock, [-0.36, 0.42, -0.12], [0.2, 0.4, 0], [1.2, 0.6, 1]);
    baseY = 0.4;
  } else {
    put(g, dodecaGeo(0.96, 0), rock, [0, 0.22, 0], [0.1, 0.4, 0], [1.24, 0.46, 1.06]);
    put(g, coneGeo(0.44, 0.5, 7), rock2, [0.3, -0.01, 0.24], [0.1, 0.4, Math.PI]);
    put(g, coneGeo(0.3, 0.42, 6), rock2, [-0.38, 0.02, -0.28], [0.1, 0.8, Math.PI]);
    put(g, cylGeo(0.93, 1.0, 0.14, 40), soil, [0, 0.38, 0]);
    put(g, torusGeo(0.95, 0.04, 8, 44), grass, [0, 0.43, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + r() * 0.3;
      const rad = 0.78 + r() * 0.16;
      put(g, dodecaGeo(0.08 + r() * 0.05, 0), i % 2 ? rock : rock2,
        [Math.cos(ang) * rad, 0.43, Math.sin(ang) * rad], [r(), r() * 3, 0], [1.2, 0.65, 1]);
    }
    baseY = 0.44;
  }

  const flower = (x: number, z: number, color: string, s = 1) => {
    put(g, coneGeo(0.018 * s, 0.24 * s, 6), grass, [x, baseY + 0.12 * s, z]);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      put(g, sphereGeo(0.05 * s, 8, 6), M(color, spec, { rough: 0.5 }),
        [x + Math.cos(a) * 0.06 * s, baseY + 0.25 * s, z + Math.sin(a) * 0.06 * s]);
    }
    put(g, sphereGeo(0.035 * s, 8, 6), gold, [x, baseY + 0.26 * s, z]);
  };
  const mush = (x: number, z: number, s: number, cap: THREE.Material) => {
    put(g, cylGeo(0.04 * s, 0.055 * s, 0.2 * s, 10), cream, [x, baseY + 0.1 * s, z]);
    put(g, sphereGeo(0.13 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), cap,
      [x, baseY + 0.2 * s, z], [0, 0, 0], [1, 0.74, 1]);
  };
  const scatter = (rx: number, rz: number, count: number): [number, number][] => {
    const spots: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + r() * 0.6;
      const rad = 0.62 + r() * 0.26;
      spots.push([Math.cos(ang) * rx * rad, Math.sin(ang) * rz * rad]);
    }
    return spots;
  };

  if (kind === 'bonsai') {
    // Twisted miniature trunk with cloud-like canopy pads
    const pts: [number, number, number][] = [
      [0, baseY, 0], [-0.1, baseY + 0.36, 0.02], [0.16, baseY + 0.68, -0.02], [0.02, baseY + 0.98, 0.04], [-0.2, baseY + 1.2, 0],
    ];
    const radii = [0.13, 0.105, 0.085, 0.065, 0.042];
    for (let i = 0; i < pts.length - 1; i++) {
      bone(g, pts[i], pts[i + 1], radii[i], i % 2 ? bark : barkDark, 10);
      put(g, sphereGeo(radii[i] * 1.08, 12, 9), bark, pts[i + 1]);
    }
    const pads: [number, number, number, number][] = [
      [-0.38, baseY + 1.16, 0.06, 0.4], [0.3, baseY + 1.24, -0.04, 0.36], [0.0, baseY + 1.42, 0.02, 0.42], [-0.14, baseY + 0.96, -0.3, 0.28],
    ];
    pads.forEach(([x, y, z, rad], i) => {
      bone(g, pts[pts.length - 1], [x, y - rad * 0.2, z], 0.04, bark, 8);
      put(g, icoGeo(rad, 1), i % 2 ? leaf : leafDark, [x, y, z], [0, r() * 2, 0], [1.25, 0.5, 1.15]);
      put(g, icoGeo(rad * 0.72, 1), leafLight, [x + 0.08, y + rad * 0.16, z + 0.06], [0, r() * 2, 0], [1.15, 0.44, 1.05]);
    });
    scatter(0.46, 0.46, 4).forEach(([x, z], i) => {
      put(g, sphereGeo(0.12, 14, 10), grass, [x * 0.6, baseY + 0.05, z * 0.6], [0, 0, 0], [1.3, 0.4, 1.1]);
      if (i % 2 === 0) flower(x * 0.62, z * 0.62, '#ffe27a', 0.7);
    });
  } else if (kind === 'pine') {
    // Straight trunk and stacked tiers of needles
    bone(g, [0, baseY, 0], [0, baseY + 1.1, 0], 0.2, bark, 12);
    bone(g, [0, baseY + 1.1, 0], [0, baseY + 2.5, 0], 0.13, barkDark, 10);
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1);
      const y = baseY + 0.82 + i * 0.43;
      const rad = 0.86 - k * 0.56;
      const h = 0.86 - k * 0.28;
      put(g, coneGeo(rad, h, 16), i % 2 ? leaf : leafDark, [Math.sin(i * 1.7) * 0.03, y + h * 0.4, Math.cos(i * 1.3) * 0.03], [0, i * 0.4, 0]);
      put(g, coneGeo(rad * 0.66, h * 0.82, 14), leafLight, [0.05, y + h * 0.52, 0.05], [0, -i * 0.3, 0]);
    }
    const topY = baseY + 0.82 + (tiers - 1) * 0.43 + 0.62;
    if (/christmas|xmas|holiday|festive/.test(p)) {
      put(g, octaGeo(0.16, 0), glow, [0, topY + 0.06, 0], [0, 0.4, 0], [1, 1.35, 0.6]);
      for (let i = 0; i < 14; i++) {
        const y = baseY + 0.95 + r() * 1.95;
        const tierF = (y - (baseY + 0.82)) / 2.0;
        const rad = (0.8 - tierF * 0.52) * (0.78 + r() * 0.2);
        const ang = r() * Math.PI * 2;
        put(g, sphereGeo(0.07, 12, 9), i % 2 ? gold : glow, [Math.cos(ang) * rad, y, Math.sin(ang) * rad]);
      }
    } else {
      put(g, sphereGeo(0.06, 10, 8), gold, [0, topY + 0.04, 0]);
    }
    scatter(0.86, 0.86, 6).forEach(([x, z], i) => {
      if (i % 3 === 0) mush(x, z, 0.75, i % 2 ? leafDark : leaf);
      else put(g, coneGeo(0.06, 0.2, 6), grass, [x, baseY + 0.1, z], [0.2, 0, 0.2]);
    });
    flower(-0.66, 0.34, '#ffe27a', 0.9);
    flower(0.56, -0.42, accent, 0.85);
  } else if (kind === 'palm') {
    // Curved trunk and drooping fronds
    const segs = 5;
    let px = 0; let py = baseY; let pz = 0;
    const lean = 0.1 + r() * 0.06;
    for (let i = 0; i < segs; i++) {
      const nx = px + lean * (i + 1) * 0.55;
      const ny = py + 0.44;
      const nz = pz + Math.sin(i * 1.2) * 0.04;
      bone(g, [px, py, pz], [nx, ny, nz], 0.15 - i * 0.017, i % 2 ? bark : barkDark, 10);
      put(g, sphereGeo(0.165 - i * 0.017, 12, 9), bark, [nx, ny, nz]);
      px = nx; py = ny; pz = nz;
    }
    const crownY = py + 0.04;
    put(g, sphereGeo(0.2, 14, 10), leafDark, [px, crownY, pz], [0, 0, 0], [1, 0.72, 1]);
    for (let i = 0; i < 8; i++) {
      const frond = new THREE.Group();
      frond.position.set(px, crownY + 0.04, pz);
      frond.rotation.y = (i / 8) * Math.PI * 2 + r() * 0.25;
      frond.rotation.x = 0.42 + r() * 0.22;
      put(frond, octaGeo(0.19, 0), i % 2 ? leaf : leafLight, [0, 0.04, 0.48], [0, 0, 0], [1.05, 0.26, 3.1]);
      put(frond, octaGeo(0.15, 0), leafDark, [0, -0.12, 0.86], [0, 0, 0], [0.95, 0.22, 2.3]);
      g.add(frond);
    }
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      put(g, sphereGeo(0.115, 14, 10), M(tint(trunkColor, -0.08), spec, { rough: 0.7 }),
        [px + Math.cos(ang) * 0.2, crownY - 0.16, pz + Math.sin(ang) * 0.2]);
    }
    scatter(0.8, 0.8, 5).forEach(([x, z], i) => {
      if (i % 2 === 0) put(g, coneGeo(0.08, 0.24, 6), grass, [x, baseY + 0.12, z], [0.25, 0, 0.2]);
      else put(g, sphereGeo(0.1, 10, 8), rock2, [x, baseY + 0.04, z], [0, r(), 0], [1.3, 0.6, 1]);
    });
  } else {
    // Oak / blossom / willow: rooted trunk, spreading boughs and a full crown
    const base = baseY;
    bone(g, [0, base, 0], [0.04, base + 0.56, 0.02], 0.22, bark, 12);
    put(g, sphereGeo(0.21, 14, 10), bark, [0.04, base + 0.56, 0.02]);
    bone(g, [0.04, base + 0.56, 0.02], [-0.04, base + 1.02, -0.02], 0.155, barkDark, 12);
    put(g, sphereGeo(0.15, 14, 10), bark, [-0.04, base + 1.02, -0.02]);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + r() * 0.3 + 0.2;
      bone(g, [0, base + 0.1, 0],
        [Math.cos(ang) * (0.42 + r() * 0.16), base + 0.02, Math.sin(ang) * (0.42 + r() * 0.16)],
        0.075 + r() * 0.025, i % 2 ? bark : barkDark, 8);
    }
    const crownY = base + 1.5;
    const spread = kind === 'willow' ? 0.82 : 0.92;
    const blobs: [number, number, number, number][] = [];
    const blobCount = kind === 'willow' ? 7 : 9;
    for (let i = 0; i < blobCount; i++) {
      const ang = (i / blobCount) * Math.PI * 2 + r() * 0.5;
      const rad = i === 0 ? 0 : (0.34 + r() * 0.36) * spread;
      const y = crownY + (i === 0 ? 0.32 : r() * 0.62);
      blobs.push([Math.cos(ang) * rad, y, Math.sin(ang) * rad, i === 0 ? 0.62 : 0.42 + r() * 0.16]);
    }
    const branches = Math.min(5, blobs.length);
    for (let i = 1; i <= branches; i++) {
      const b = blobs[i];
      bone(g, [-0.04, base + 1.0, -0.02], [b[0] * 0.8, b[1] - 0.1, b[2] * 0.8], 0.07, bark, 8);
    }
    blobs.forEach(([x, y, z, rad], i) => {
      put(g, icoGeo(rad, 1), i % 3 === 0 ? leafLight : i % 3 === 1 ? leaf : leafDark, [x, y, z], [r(), r() * 3, 0], [1, 0.86, 1]);
    });
    // Blossoms, fruit or glowing lanterns in the canopy
    const fruitCount = kind === 'willow' ? 8 : 14;
    for (let i = 0; i < fruitCount; i++) {
      const b = blobs[Math.floor(r() * blobs.length)];
      const ang = r() * Math.PI * 2;
      const elev = -0.5 + r() * 0.9;
      const rr = b[3] * 0.94;
      put(g, sphereGeo(0.052 + r() * 0.04, 10, 8), i % 3 === 0 ? glow : i % 3 === 1 ? accentMat : gold,
        [b[0] + Math.cos(ang) * Math.cos(elev) * rr, b[1] + Math.sin(elev) * rr, b[2] + Math.sin(ang) * Math.cos(elev) * rr]);
    }
    if (kind === 'willow') {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + r() * 0.25;
        const rad = 0.66 + r() * 0.28;
        const startY = crownY + 0.1 + r() * 0.34;
        const len = 0.62 + r() * 0.55;
        const beads = 4;
        for (let k = 0; k < beads; k++) {
          const kf = k / (beads - 1);
          put(g, octaGeo(0.085 - kf * 0.03 + r() * 0.015, 0), k % 2 ? leaf : leafLight,
            [Math.cos(ang) * (rad + kf * 0.08), startY - kf * len, Math.sin(ang) * (rad + kf * 0.08)],
            [0, r() * 3, kf * 0.4], [0.8, 1.7, 0.55]);
        }
      }
    }
    scatter(0.86, 0.86, 5).forEach(([x, z], i) => {
      if (i % 2 === 0) flower(x, z, i % 4 === 0 ? accent : '#ffe27a', 0.95);
      else mush(x, z, 0.8, i % 3 === 0 ? leafDark : M(tint(accent, -0.05), spec, { rough: 0.5 }));
    });
    for (let i = 0; i < 6; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 0.6 + r() * 0.26;
      put(g, icoGeo(0.11 + r() * 0.05, 0), i % 2 ? leaf : leafDark,
        [Math.cos(ang) * rad, base + 0.1, Math.sin(ang) * rad], [0, r() * 3, 0], [1.2, 0.7, 1]);
    }
  }

  // Drifting leaves and fireflies around the tree
  const orbit = new THREE.Group();
  const leafOrbitMat = M(tint(leafColor, 0.14), spec, { rough: 0.6, double: true });
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + r() * 0.5;
    const rad = 1.02 + r() * 0.3;
    const size = 0.055 + r() * 0.045;
    put(orbit, i % 3 === 0 ? sphereGeo(size * 0.75, 8, 7) : octaGeo(size, 0), i % 3 === 0 ? glow : leafOrbitMat,
      [Math.cos(ang) * rad, 0.65 + r() * 2.15, Math.sin(ang) * rad],
      [r() * 3, r() * 3, r() * 3], i % 3 === 0 ? 1 : [0.7, 1.4, 0.28]);
  }
  g.add(orbit);
  g.userData.spinParts = [{ object: orbit, axis: 'y', speed: 0.22 }];
  return g;
};

export const sceneryBuilders: Record<string, Builder> = {
  ship: buildShip,
  tree: buildTree,
};
