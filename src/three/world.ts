import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, bone, rng, tint, isDark,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, octaGeo, dodecaGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

/* ------------------------------------------------------------------ */
/* Rune blade                                                          */
/* ------------------------------------------------------------------ */
export const buildBlade: Builder = (spec) => {
  const g = new THREE.Group();
  const [steelColor, darkColor, glowColor] = spec.colors;
  const r = rng(spec.seed);
  const steel = M(steelColor, spec, { rough: 0.22, metal: 0.9, env: 1.3 });
  const steelLight = M(tint(steelColor, 0.12), spec, { rough: 0.15, metal: 0.95, env: 1.4 });
  const grip = M(darkColor, spec, { rough: 0.62, metal: 0.15 });
  const rune = M(glowColor, spec, { emit: glowColor, emitI: 2.0, rough: 0.2 });
  const gold = M('#f2bf5a', spec, { rough: 0.26, metal: 0.82 });
  const rock = mat('#3a3f4a', { rough: 0.9, flat: true });
  const rock2 = mat('#4e5460', { rough: 0.9, flat: true });
  const moss = mat('#5d8f4a', { rough: 0.9, flat: true });

  // Mossy stone plinth
  put(g, dodecaGeo(0.74, 0), rock, [0, 0.3, 0], [0.1, 0.5, 0], [1.3, 0.5, 1.02]);
  put(g, dodecaGeo(0.44, 0), rock2, [-0.66, 0.2, 0.36], [0.2, 0.8, 0], [1, 0.5, 0.9]);
  put(g, dodecaGeo(0.36, 0), rock2, [0.68, 0.17, 0.28], [0.4, 0.2, 0], [1, 0.46, 1]);
  put(g, dodecaGeo(0.3, 0), rock, [0.2, 0.16, -0.62], [0.3, 0.9, 0], [1, 0.5, 1]);
  ([
    [-0.35, 0.53, 0.27, 0.31], [0.36, 0.52, -0.16, 0.29], [0.06, 0.52, 0.54, 0.23],
    [0.54, 0.44, 0.42, 0.2], [-0.6, 0.4, -0.12, 0.18],
  ] as [number, number, number, number][]).forEach(([x, y, z, rad]) => {
    put(g, sphereGeo(rad, 14, 10), moss, [x, y, z], [0, r(), 0], [1.1, 0.24, 1]);
  });
  for (let i = 0; i < 6; i++) {
    const ang = r() * Math.PI * 2;
    put(g, coneGeo(0.05, 0.22, 6), mat('#7fb15d', { rough: 0.9 }), [Math.cos(ang) * 0.55, 0.64, Math.sin(ang) * 0.5 + 0.2],
      [0.25 * Math.sin(ang), 0, 0.25 * Math.cos(ang)]);
  }

  // Sword
  const sword = new THREE.Group();
  sword.position.set(-0.08, 0.34, 0.04);
  sword.rotation.set(0.05, 0.2, -0.23);
  g.add(sword);

  // Pommel
  put(sword, octaGeo(0.15, 0), gold, [0, -0.02, 0], [0, 0.4, 0], [1, 1.15, 1]);
  put(sword, sphereGeo(0.075, 14, 10), rune, [0, -0.02, 0.105], [0, 0, 0], [1, 1.15, 0.55]);
  // Grip
  put(sword, cylGeo(0.082, 0.095, 0.55, 18), grip, [0, 0.34, 0]);
  [0.12, 0.25, 0.38, 0.51].forEach((y) => {
    put(sword, torusGeo(0.1, 0.024, 8, 24), gold, [0, y, 0], [Math.PI / 2, 0, 0]);
  });
  // Guard
  put(sword, rboxGeo(0.96, 0.13, 0.22, 0.06), gold, [0, 0.66, 0]);
  for (const sgn of [-1, 1]) {
    put(sword, sphereGeo(0.11, 16, 12), gold, [sgn * 0.5, 0.66, 0]);
    put(sword, coneGeo(0.065, 0.28, 10), gold, [sgn * 0.58, 0.77, 0], [0, 0, sgn * -0.75]);
    put(sword, sphereGeo(0.05, 10, 8), rune, [sgn * 0.34, 0.648, 0.125]);
  }
  put(sword, octaGeo(0.125, 0), rune, [0, 0.66, 0.14], [0, 0, 0], [1, 1.25, 0.55]);
  put(sword, torusGeo(0.15, 0.028, 8, 24), gold, [0, 0.66, 0.125]);

  // Blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.125, 0);
  bladeShape.lineTo(-0.18, 0.22);
  bladeShape.lineTo(-0.17, 0.95);
  bladeShape.lineTo(-0.13, 1.55);
  bladeShape.lineTo(0, 2.02);
  bladeShape.lineTo(0.13, 1.55);
  bladeShape.lineTo(0.17, 0.95);
  bladeShape.lineTo(0.18, 0.22);
  bladeShape.lineTo(0.125, 0);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.072, bevelEnabled: true, bevelSize: 0.026, bevelThickness: 0.026, bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.036);
  put(sword, bladeGeo, steel, [0, 0.71, 0]);
  // Light edge inlays
  put(sword, rboxGeo(0.032, 1.2, 0.022, 0.012), steelLight, [0, 1.55, 0.062]);
  put(sword, coneGeo(0.06, 0.38, 4), steelLight, [0, 2.58, 0], [0, Math.PI / 4, 0], [0.8, 1, 0.28]);
  // Glowing runes on both faces
  for (const zs of [-1, 1]) {
    const z = zs * 0.062;
    put(sword, rboxGeo(0.04, 0.2, 0.022, 0.01), rune, [0, 0.96, z]);
    put(sword, octaGeo(0.06, 0), rune, [0, 1.18, z], [0, 0, 0], [1, 1.4, 0.25]);
    put(sword, rboxGeo(0.13, 0.035, 0.022, 0.012), rune, [0, 1.4, z], [0, 0, 0.5]);
    put(sword, rboxGeo(0.035, 0.16, 0.022, 0.01), rune, [0.025, 1.58, z]);
    put(sword, octaGeo(0.055, 0), rune, [0, 1.8, z], [0, 0, 0], [1, 1.5, 0.25]);
    put(sword, rboxGeo(0.036, 0.14, 0.022, 0.01), rune, [0, 1.98, z]);
    put(sword, rboxGeo(0.3, 0.045, 0.04, 0.02), gold, [0, 0.79, zs * 0.07]);
  }

  // Hovering rune shards
  const shards = new THREE.Group();
  const shardDefs: [number, number, number, number][] = [
    [0.78, 1.0, 0.5, 0.085], [-0.8, 1.45, 0.35, 0.07], [0.64, 2.15, -0.35, 0.095],
    [-0.7, 2.55, -0.22, 0.06], [0.15, 2.95, 0.4, 0.075], [-0.45, 0.72, -0.62, 0.06],
  ];
  shardDefs.forEach(([x, y, z, rad], i) => {
    put(shards, octaGeo(rad, 0), rune, [x, y, z], [r(), r() * 3, i * 0.6], [1, 1.6, 1]);
  });
  g.add(shards);
  g.userData.spinParts = [{ object: shards, axis: 'y', speed: 0.26 }];
  return g;
};

/* ------------------------------------------------------------------ */
/* Crystal relic                                                       */
/* ------------------------------------------------------------------ */
export const buildRelic: Builder = (spec) => {
  const g = new THREE.Group();
  const [p, , a] = spec.colors;
  const r = rng(spec.seed);
  const crystal = M(p, spec, { rough: 0.12, metal: 0.22, emit: p, emitI: 0.32, flat: true, opacity: 0.93, env: 1.4 });
  const crystalLight = M(tint(p, 0.14), spec, { rough: 0.1, metal: 0.2, emit: p, emitI: 0.55, flat: true, opacity: 0.92, env: 1.5 });
  const gold = M(a, spec, { rough: 0.24, metal: 0.84 });
  const core = M(a, spec, { rough: 0.2, metal: 0.1, emit: a, emitI: 2.3 });
  const rune = M(a, spec, { emit: a, emitI: 1.7, rough: 0.25 });
  const stone = mat('#2b2f3b', { rough: 0.82, metal: 0.2, flat: true });
  const stone2 = mat('#3d4250', { rough: 0.86, metal: 0.15, flat: true });

  // Stepped octagonal pedestal
  put(g, cylGeo(0.78, 0.94, 0.24, 8), stone, [0, 0.12, 0], [0, Math.PI / 8, 0]);
  put(g, cylGeo(0.55, 0.69, 0.22, 8), stone2, [0, 0.35, 0], [0, Math.PI / 8, 0]);
  put(g, torusGeo(0.62, 0.036, 10, 44), gold, [0, 0.465, 0], [Math.PI / 2, 0, 0]);
  put(g, torusGeo(0.844, 0.022, 8, 44), M(tint(p, 0.16), spec, { rough: 0.25, metal: 0.4, emit: p, emitI: 0.6 }), [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    put(g, rboxGeo(0.05, 0.085, 0.035, 0.012), i % 3 === 0 ? gold : rune,
      [Math.sin(ang) * 0.815, 0.125, Math.cos(ang) * 0.815], [0, ang, 0]);
  }
  ([
    [-0.74, 0.14, 0.52, 0.26], [0.8, 0.12, 0.38, 0.22], [-0.42, 0.14, -0.7, 0.2], [0.56, 0.1, -0.62, 0.17],
  ] as [number, number, number, number][]).forEach(([x, y, z, rad], i) => {
    put(g, dodecaGeo(rad, 0), i % 2 ? stone2 : stone, [x, y, z], [i, i * 1.4, 0], [1.2, 0.65, 1]);
  });

  // Small crystal cluster around the pedestal
  const clusterDefs: [number, number, number, number][] = [
    [-0.46, 0.72, 0.28, 0.15], [0.5, 0.68, 0.2, 0.13], [0.12, 0.74, -0.5, 0.16],
    [-0.2, 0.64, 0.56, 0.11], [0.46, 0.62, -0.4, 0.1],
  ];
  clusterDefs.forEach(([x, y, z, rad], i) => {
    put(g, octaGeo(rad, 0), i % 2 ? crystalLight : crystal, [x, y, z],
      [(r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.6], [1, 2.3 + (i % 2) * 0.5, 1]);
  });

  // Main levitating crystal
  put(g, octaGeo(0.6, 0), crystal, [0, 1.72, 0], [0, 0.3, 0], [1, 1.45, 1]);
  put(g, octaGeo(0.43, 0), crystalLight, [0.0, 1.36, 0.0], [0, -0.5, 0], [0.72, 1.18, 0.72]);
  put(g, octaGeo(0.3, 0), core, [0, 1.7, 0], [0, 0.6, 0], [0.66, 1.56, 0.66]);
  for (const sgn of [-1, 1]) {
    put(g, octaGeo(0.18, 0), crystalLight, [sgn * 0.4, 1.36, 0.08], [0.2, 0.5, sgn * 0.55], [1, 1.9, 1]);
  }

  // Hovering shards
  const shards = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const rad = 0.86 + r() * 0.26;
    put(shards, octaGeo(0.065 + r() * 0.05, 0), i % 2 ? core : crystalLight,
      [Math.cos(ang) * rad, 0.9 + i * 0.28 + r() * 0.2, Math.sin(ang) * rad], [r(), r() * 3, r()], [1, 1.45, 1]);
  }
  g.add(shards);

  // Two precessing golden rings
  const ring1 = new THREE.Group();
  ring1.position.y = 1.68;
  put(ring1, torusGeo(0.96, 0.032, 10, 68), gold, [0, 0, 0], [1.16, 0, 0.22]);
  [0, 1, 2, 3].forEach((i) => {
    const ang = (i / 4) * Math.PI * 2 + 0.3;
    const parent = new THREE.Group();
    parent.rotation.set(1.16, 0, 0.22);
    put(parent, octaGeo(0.085, 0), i % 2 ? rune : gold, [Math.cos(ang) * 0.96, Math.sin(ang) * 0.96, 0]);
    ring1.add(parent);
  });
  g.add(ring1);

  const ring2 = new THREE.Group();
  ring2.position.y = 1.68;
  put(ring2, torusGeo(1.08, 0.022, 8, 68), M(tint(p, 0.18), spec, { rough: 0.2, metal: 0.65 }), [0, 0, 0], [-0.96, 0, 0.72]);
  g.add(ring2);

  g.userData.spinParts = [
    { object: ring1, axis: 'y', speed: 0.34 },
    { object: ring2, axis: 'y', speed: -0.24 },
    { object: shards, axis: 'y', speed: -0.2 },
  ];
  return g;
};

/* ------------------------------------------------------------------ */
/* Mushroom cottage                                                    */
/* ------------------------------------------------------------------ */
export const buildMushroom: Builder = (spec) => {
  const g = new THREE.Group();
  const [capColor, second, accent] = spec.colors;
  const r = rng(spec.seed);
  const capM = M(capColor, spec, { rough: 0.44, metal: 0.06 });
  const capDark = M(tint(capColor, -0.1), spec, { rough: 0.5 });
  const stalkColor = isDark(second) ? tint(second, 0.42) : second;
  const stalk = M(stalkColor, spec, { rough: 0.72 });
  const cream = mat('#f6ead0', { rough: 0.76 });
  const spots = mat('#fffaf0', { rough: 0.55 });
  const gold = M(accent, spec, { rough: 0.3, metal: 0.7 });
  const glow = M('#ffd86b', spec, { emit: '#ffb42e', emitI: 1.55, rough: 0.25 });
  const wood = mat('#8a5a36', { rough: 0.76 });
  const woodDark = mat('#5c3a25', { rough: 0.82 });
  const stone = mat('#3b3f49', { rough: 0.9, flat: true });
  const stoneLight = mat('#aca696', { rough: 0.92, flat: true });
  const grass = mat('#5d9550', { rough: 0.88 });
  const leaf = mat('#3f8052', { rough: 0.86, flat: true });
  const leaf2 = mat('#4f9760', { rough: 0.86, flat: true });
  const smokeMat = mat('#dedad2', { rough: 0.96, opacity: 0.82, depthWrite: false });

  // Grassy island
  put(g, cylGeo(1.08, 1.17, 0.2, 44), stone, [0, 0.1, 0]);
  put(g, cylGeo(1.0, 1.07, 0.1, 44), grass, [0, 0.235, 0]);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + r() * 0.25;
    const rad = 1.0 + (r() - 0.5) * 0.06;
    put(g, dodecaGeo(0.09 + r() * 0.07, 0), i % 3 === 0 ? stoneLight : stone,
      [Math.cos(ang) * rad, 0.16, Math.sin(ang) * rad], [r(), r() * 3, 0], [1.25, 0.75, 1]);
  }
  // Stepping stones
  ([ [0, 0.31, 0.74, 0.3, 0.2], [0.12, 0.31, 0.9, 0.26, 0.18], [0.04, 0.31, 1.02, 0.2, 0.13] ] as [number, number, number, number, number][]).forEach(([x, y, z, w, d]) => {
    put(g, rboxGeo(w, 0.055, d, 0.06), stoneLight, [x, y, z], [0, r() * 0.4, 0]);
  });

  // Stalk walls
  put(g, cylGeo(0.4, 0.56, 1.05, 30), stalk, [0, 0.82, 0]);
  put(g, torusGeo(0.52, 0.075, 12, 38), cream, [0, 1.17, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
  // Porch stoop
  put(g, rboxGeo(0.46, 0.1, 0.24, 0.06), stoneLight, [0, 0.33, 0.56]);

  // Door
  put(g, rboxGeo(0.36, 0.54, 0.1, 0.08), wood, [0, 0.74, 0.51]);
  put(g, sphereGeo(0.18, 20, 14), wood, [0, 0.98, 0.51], [0, 0, 0], [1, 1, 0.55]);
  for (const x of [-0.09, 0.09]) put(g, rboxGeo(0.018, 0.5, 0.03, 0.01), woodDark, [x, 0.73, 0.565]);
  put(g, torusGeo(0.075, 0.026, 8, 22), gold, [0, 0.92, 0.585]);
  put(g, sphereGeo(0.06, 14, 10), glow, [0, 0.92, 0.58], [0, 0, 0], [1, 1, 0.35]);
  put(g, sphereGeo(0.036, 12, 8), gold, [0.115, 0.72, 0.6]);
  put(g, rboxGeo(0.48, 0.075, 0.28, 0.05), capDark, [0, 1.12, 0.53], [-0.15, 0, 0]);

  // Round stalk windows
  for (const sgn of [-1, 1]) {
    const ang = sgn * 0.74;
    const wg = new THREE.Group();
    wg.position.set(Math.sin(ang) * 0.475, 0.9, Math.cos(ang) * 0.475);
    wg.rotation.y = ang;
    put(wg, torusGeo(0.14, 0.04, 10, 26), wood, [0, 0, 0]);
    put(wg, sphereGeo(0.122, 18, 14), glow, [0, 0, 0], [0, 0, 0], [1, 1, 0.3]);
    put(wg, rboxGeo(0.032, 0.26, 0.035, 0.012), wood, [0, 0, 0.04]);
    put(wg, rboxGeo(0.26, 0.032, 0.035, 0.012), wood, [0, 0, 0.04]);
    g.add(wg);
  }

  // Cap and underside
  put(g, cylGeo(0.84, 0.9, 0.16, 36), cream, [0, 1.4, 0]);
  put(g, sphereGeo(0.99, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.56), capM, [0, 1.44, 0], [0, 0, 0], [1, 0.6, 1]);
  put(g, torusGeo(0.88, 0.06, 12, 44), cream, [0, 1.43, 0], [Math.PI / 2, 0, 0]);
  put(g, torusGeo(0.93, 0.038, 10, 44), capDark, [0, 1.37, 0], [Math.PI / 2, 0, 0]);
  // Cap spots
  const spotDefs: [number, number, number][] = [
    [0.44, 0.35, 0.16], [0.6, 1.45, 0.125], [0.72, 2.62, 0.14], [0.9, 0.85, 0.115],
    [1.0, 2.08, 0.13], [1.08, 3.4, 0.1], [0.38, 3.85, 0.105], [1.12, 4.65, 0.11],
    [0.84, 5.25, 0.12], [0.56, 4.3, 0.095],
  ];
  spotDefs.forEach(([theta, phi, size]) => {
    const rad = 0.99;
    const x = rad * Math.sin(theta) * Math.cos(phi);
    const z = rad * Math.sin(theta) * Math.sin(phi);
    const y = 1.44 + rad * Math.cos(theta) * 0.6;
    put(g, sphereGeo(size, 18, 12), spots, [x, y, z], [0, 0, -phi], [1, 0.34, 1]);
  });
  // Extra tiny spots
  for (let i = 0; i < 9; i++) {
    const theta = 0.3 + r() * 0.75;
    const phi = r() * Math.PI * 2;
    const x = 0.99 * Math.sin(theta) * Math.cos(phi);
    const z = 0.99 * Math.sin(theta) * Math.sin(phi);
    const y = 1.44 + 0.99 * Math.cos(theta) * 0.6;
    put(g, sphereGeo(0.04 + r() * 0.03, 12, 8), spots, [x, y, z], [0, 0, -phi], [1, 0.34, 1]);
  }

  // Crooked chimney and smoke
  const chimney = new THREE.Group();
  chimney.position.set(0.4, 1.96, -0.1);
  chimney.rotation.z = -0.2;
  put(chimney, cylGeo(0.095, 0.13, 0.46, 18), stoneLight, [0, 0, 0]);
  put(chimney, torusGeo(0.105, 0.035, 8, 22), wood, [0, 0.23, 0], [Math.PI / 2, 0, 0]);
  put(chimney, cylGeo(0.12, 0.12, 0.07, 18), woodDark, [0, 0.245, 0]);
  g.add(chimney);
  ([ [0.5, 2.42, -0.1, 0.1], [0.63, 2.66, -0.08, 0.135], [0.8, 2.9, -0.05, 0.165], [1.0, 3.02, -0.02, 0.12] ] as [number, number, number, number][]).forEach(([x, y, z, rad]) => {
    put(g, sphereGeo(rad, 16, 12), smokeMat, [x, y, z], [0, 0, 0], [1.15, 0.85, 1]);
  });

  // Tiny trees
  const tree = (x: number, z: number, h: number) => {
    put(g, cylGeo(0.05, 0.075, 0.3, 10), wood, [x, 0.44, z]);
    put(g, coneGeo(0.25, h, 12), leaf, [x, 0.54 + h * 0.3, z]);
    put(g, coneGeo(0.19, h * 0.76, 12), leaf2, [x, 0.54 + h * 0.62, z]);
  };
  tree(-0.7, -0.1, 0.78);
  tree(0.7, -0.28, 0.66);
  tree(-0.34, -0.58, 0.58);

  // Little garden mushrooms
  const miniMush = (x: number, z: number, size: number, capMat: THREE.Material) => {
    put(g, cylGeo(0.04, 0.065, 0.22, 10), cream, [x, 0.29 + 0.11 * size, z], [0, 0, 0], size);
    put(g, sphereGeo(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat, [x, 0.29 + 0.21 * size, z], [0, 0, 0], [size, size * 0.72, size]);
    put(g, cylGeo(0.115, 0.115, 0.03, 16), cream, [x, 0.29 + 0.215 * size, z], [0, 0, 0], size);
  };
  const miniCapColors = [spec.colors[0], '#ffa04a', '#ffd166', '#ff7e8f'];
  const miniPos: [number, number, number][] = [
    [-0.58, 0.56, 0.9], [0.62, 0.56, 0.95], [-0.78, 0.42, 0.75], [0.3, 0.68, 0.7],
    [-0.25, -0.74, 0.8], [0.52, -0.66, 0.6], [0.82, 0.12, 0.7], [-0.84, -0.3, 0.65],
  ];
  miniPos.forEach(([x, z, size], i) => miniMush(x, z + 0.16, size, M(miniCapColors[i % miniCapColors.length], spec, { rough: 0.5 })));

  // Lanterns and flowers
  for (const sx of [-1, 1]) {
    const px = sx * 0.32;
    const pz = 0.9;
    put(g, cylGeo(0.022, 0.03, 0.34, 8), woodDark, [px, 0.45, pz]);
    put(g, sphereGeo(0.075, 14, 10), glow, [px, 0.65, pz]);
    put(g, coneGeo(0.075, 0.09, 10), woodDark, [px, 0.73, pz]);
    put(g, torusGeo(0.08, 0.018, 6, 16), gold, [px, 0.7, pz], [Math.PI / 2, 0, 0]);
  }
  for (let i = 0; i < 10; i++) {
    const ang = r() * Math.PI * 2;
    const rad = 0.62 + r() * 0.3;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad - 0.1;
    if (Math.abs(fx) < 0.22 && fz > 0.35) continue;
    const flute = put(g, cylGeo(0.01, 0.014, 0.2, 6), leaf2, [fx, 0.39, fz]);
    flute.castShadow = false;
    put(g, sphereGeo(0.055, 10, 8), M(i % 3 === 0 ? '#ffe27a' : i % 3 === 1 ? '#ff9fb5' : '#fff6e6', spec, { rough: 0.5 }), [fx, 0.5, fz]);
    put(g, sphereGeo(0.028, 8, 6), M('#ffd35c', spec, { rough: 0.4 }), [fx, 0.535, fz]);
  }

  // Rotating fireflies
  const flies = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + r();
    const rad = 0.85 + r() * 0.35;
    put(flies, sphereGeo(0.032, 8, 8), M('#ffe27a', spec, { emit: '#ffd15c', emitI: 2.4, rough: 0.2 }),
      [Math.cos(ang) * rad, 0.6 + r() * 1.9, Math.sin(ang) * rad]);
  }
  g.add(flies);
  g.userData.spinParts = [{ object: flies, axis: 'y', speed: 0.16 }];
  return g;
};

/* ------------------------------------------------------------------ */
/* Crooked wizard tower                                                */
/* ------------------------------------------------------------------ */
export const buildTower: Builder = (spec) => {
  const g = new THREE.Group();
  const [wallColor, roofColor, accent] = spec.colors;
  const r = rng(spec.seed);
  const wall = M(wallColor, spec, { rough: 0.74, metal: 0.04 });
  const wallDark = M(tint(wallColor, -0.14), spec, { rough: 0.8, metal: 0.04 });
  const woodDark = M(tint(wallColor, -0.3), spec, { rough: 0.82 });
  const roof = M(roofColor, spec, { rough: 0.46, metal: 0.12 });
  const roofDark = M(tint(roofColor, -0.12), spec, { rough: 0.5, metal: 0.12 });
  const roofLight = M(tint(roofColor, 0.1), spec, { rough: 0.44, metal: 0.1 });
  const gold = M(accent, spec, { rough: 0.28, metal: 0.78 });
  const glow = M('#ffd36a', spec, { emit: '#ffb42e', emitI: 1.55, rough: 0.25 });
  const glowPink = M(accent, spec, { emit: accent, emitI: 1.8, rough: 0.22 });
  const stone = mat('#474b57', { rough: 0.9, flat: true });
  const stone2 = mat('#59606d', { rough: 0.9, flat: true });
  const grass = mat('#5a9150', { rough: 0.88 });
  const wood = mat('#855b3e', { rough: 0.76 });

  // Floating island
  put(g, dodecaGeo(1.0, 1), stone, [0, 0.28, 0], [0.1, 0.3, 0], [1.24, 0.5, 1.06]);
  put(g, coneGeo(0.62, 0.76, 7), stone, [0, -0.14, -0.04], [0.05, 0.3, Math.PI]);
  put(g, coneGeo(0.28, 0.5, 6), stone2, [-0.45, -0.04, 0.26], [0.1, 0.2, Math.PI]);
  put(g, coneGeo(0.25, 0.46, 6), stone2, [0.48, -0.08, -0.2], [0.1, 0.5, Math.PI]);
  put(g, sphereGeo(0.95, 26, 14), grass, [0, 0.48, 0], [0, 0, 0], [1.06, 0.22, 1.0]);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + r() * 0.3;
    const rad = 0.94 + r() * 0.12;
    put(g, dodecaGeo(0.08 + r() * 0.06, 0), i % 2 ? stone : stone2,
      [Math.cos(ang) * rad, 0.4 + (r() - 0.5) * 0.04, Math.sin(ang) * rad], [r(), r() * 3, 0], [1.2, 0.7, 1]);
  }

  // Main tower lower section
  put(g, cylGeo(0.5, 0.64, 1.08, 26), wall, [0, 1.04, 0]);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.2;
    const y = 0.62 + (i % 2) * 0.35 + (i % 3) * 0.08;
    const rad = 0.62 - (y - 0.5) * 0.13;
    put(g, rboxGeo(0.17, 0.2, 0.07, 0.035), i % 3 === 0 ? stone2 : wallDark,
      [Math.sin(ang) * rad, y, Math.cos(ang) * rad], [0, ang, 0]);
  }
  // Door
  put(g, rboxGeo(0.3, 0.48, 0.08, 0.07), wood, [0, 0.84, 0.585]);
  put(g, sphereGeo(0.15, 18, 14), wood, [0, 1.06, 0.585], [0, 0, 0], [1, 1, 0.55]);
  put(g, rboxGeo(0.02, 0.46, 0.03, 0.01), woodDark, [0, 0.83, 0.63]);
  for (const x of [-0.075, 0.075]) {
    put(g, torusGeo(0.032, 0.013, 6, 14), gold, [x, 1.08, 0.63]);
  }
  put(g, sphereGeo(0.035, 12, 8), gold, [0.1, 0.85, 0.635]);

  // Balcony and railing
  put(g, cylGeo(0.72, 0.7, 0.12, 30), wallDark, [0, 1.65, 0]);
  put(g, torusGeo(0.66, 0.032, 8, 44), gold, [0, 1.87, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.15;
    put(g, cylGeo(0.024, 0.028, 0.25, 6), gold, [Math.sin(ang) * 0.66, 1.77, Math.cos(ang) * 0.66]);
  }
  // Lanterns on railing posts
  for (const ang of [0.75, 2.4, 4.2, 5.5]) {
    put(g, sphereGeo(0.055, 12, 8), glow, [Math.sin(ang) * 0.66, 1.96, Math.cos(ang) * 0.66]);
  }

  // Upper tower and windows
  put(g, cylGeo(0.3, 0.4, 0.82, 26), wall, [0, 2.15, 0]);
  put(g, torusGeo(0.4, 0.045, 10, 34), wallDark, [0, 2.55, 0], [Math.PI / 2, 0, 0]);

  const addWindow = (x: number, y: number, z: number, ang: number, s = 1) => {
    const w = new THREE.Group();
    w.position.set(x, y, z);
    w.rotation.y = ang;
    w.scale.setScalar(s);
    put(w, rboxGeo(0.27, 0.38, 0.08, 0.07), woodDark, [0, 0, 0]);
    put(w, rboxGeo(0.19, 0.3, 0.05, 0.05), glow, [0, 0, 0.035]);
    put(w, rboxGeo(0.03, 0.31, 0.04, 0.012), woodDark, [0, 0, 0.062]);
    put(w, rboxGeo(0.2, 0.03, 0.04, 0.012), woodDark, [0, 0, 0.062]);
    g.add(w);
  };
  addWindow(0, 2.16, 0.335, 0, 0.86);
  for (const sgn of [-1, 1]) {
    const ang = sgn * 1.15;
    addWindow(Math.sin(ang) * 0.53, 1.3, Math.cos(ang) * 0.53, ang, 0.82);
    const ang2 = sgn * 2.25;
    addWindow(Math.sin(ang2) * 0.5, 2.18, Math.cos(ang2) * 0.5, ang2, 0.72);
  }

  // Side turret
  put(g, cylGeo(0.2, 0.27, 0.92, 20), wall, [0.58, 1.02, 0.12]);
  put(g, torusGeo(0.24, 0.035, 8, 24), wallDark, [0.58, 1.48, 0.12], [Math.PI / 2, 0, 0]);
  put(g, coneGeo(0.34, 0.56, 20), roof, [0.58, 1.76, 0.12], [0, 0.3, -0.07]);
  put(g, sphereGeo(0.055, 12, 8), gold, [0.58, 2.07, 0.12]);
  addWindow(0.58, 1.22, 0.365, 0, 0.6);

  // Roof, finial and flag
  put(g, cylGeo(0.44, 0.54, 0.16, 30), roofDark, [0, 2.59, 0]);
  put(g, coneGeo(0.56, 1.02, 30), roof, [0, 3.16, 0], [0, 0, 0.065]);
  for (let i = 0; i < 3; i++) {
    const y = 2.86 + i * 0.26;
    const rad = 0.44 - i * 0.1;
    put(g, torusGeo(rad, 0.022, 6, 30), gold, [-0.02 + i * 0.02, y, 0], [Math.PI / 2, 0, 0.065]);
  }
  put(g, sphereGeo(0.095, 18, 12), gold, [0.055, 3.69, 0]);
  put(g, torusGeo(0.11, 0.025, 8, 24), gold, [0.055, 3.69, 0], [0.3, 0.4, 0]);
  bone(g, [0.055, 3.69, 0], [0.055, 4.24, 0.04], 0.028, gold, 8);
  const flag = new THREE.Shape();
  flag.moveTo(0, 0);
  flag.quadraticCurveTo(0.26, 0.08, 0.52, 0.02);
  flag.quadraticCurveTo(0.42, -0.12, 0.52, -0.28);
  flag.quadraticCurveTo(0.25, -0.2, 0, -0.25);
  flag.closePath();
  const flagGeo = new THREE.ExtrudeGeometry(flag, { depth: 0.035, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  put(g, flagGeo, roofLight, [0.075, 4.08, 0.04], [0, 0.15, 0]);
  put(g, octaGeo(0.075, 0), glowPink, [0.055, 4.3, 0.04], [0, 0, 0], [1, 1.35, 1]);

  // Ivy and mushrooms on the walls
  for (let i = 0; i < 9; i++) {
    const y = 0.62 + r() * 1.1;
    const ang = -1.4 + r() * 0.55;
    put(g, sphereGeo(0.08 + r() * 0.05, 10, 8), mat(i % 2 ? '#4f8b52' : '#67a35e', { rough: 0.88 }),
      [Math.sin(ang) * (0.66 - (y - 0.5) * 0.1), y, Math.cos(ang) * (0.66 - (y - 0.5) * 0.1)], [0, 0, 0], [1, 0.8, 0.5]);
  }
  const cream = mat('#f1e1c2', { rough: 0.74 });
  const miniSpots: [number, number, number, string][] = [
    [-0.74, 0.56, 0.45, '#ff7b6b'], [0.7, 0.62, 0.46, '#ffb84d'], [-0.55, 0.68, 0.6, '#ff8ea8'],
    [0.3, 0.62, 0.76, '#ffd166'], [0.8, 0.48, 0.0, '#ff7b6b'], [-0.3, 0.56, -0.78, '#ffd166'],
  ];
  miniSpots.forEach(([x, y, z, col], i) => {
    const s = 0.65 + (i % 3) * 0.16;
    put(g, cylGeo(0.035, 0.06, 0.2, 8), cream, [x, y + 0.09 * s, z], [0, 0, 0], s);
    put(g, sphereGeo(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), M(col, spec, { rough: 0.5 }),
      [x, y + 0.18 * s, z], [0, 0, 0], [s, s * 0.72, s]);
  });
  // Small bushes
  for (let i = 0; i < 7; i++) {
    const ang = r() * Math.PI * 2;
    const rad = 0.72 + r() * 0.2;
    put(g, sphereGeo(0.1 + r() * 0.06, 12, 8), mat(i % 2 ? '#4f8b52' : '#67a35e', { rough: 0.88 }),
      [Math.cos(ang) * rad, 0.58, Math.sin(ang) * rad], [0, 0, 0], [1.2, 0.72, 1.1]);
  }

  // Orbiting little islands
  const orbit = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.6;
    const rad = 1.3 + (i % 2) * 0.14;
    const ox = Math.cos(ang) * rad;
    const oz = Math.sin(ang) * rad;
    const oy = 0.75 + i * 0.56;
    put(orbit, dodecaGeo(0.16, 0), stone2, [ox, oy, oz], [i, i * 1.3, 0], [1.2, 0.5, 1]);
    put(orbit, sphereGeo(0.16, 12, 8), grass, [ox, oy + 0.055, oz], [0, 0, 0], [1.15, 0.28, 0.95]);
    if (i % 2 === 0) put(orbit, sphereGeo(0.045, 10, 8), glow, [ox, oy + 0.21, oz]);
  }
  g.add(orbit);
  g.userData.spinParts = [{ object: orbit, axis: 'y', speed: 0.14 }];
  return g;
};

export const worldBuilders: Record<string, Builder> = {
  blade: buildBlade,
  relic: buildRelic,
  mushroom: buildMushroom,
  tower: buildTower,
};
