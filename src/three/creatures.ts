import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, bone, rng, tint, isDark,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, capsuleGeo, octaGeo, icoGeo, dodecaGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

/* ------------------------------------------------------------------ */
/* Dragon                                                              */
/* ------------------------------------------------------------------ */
export const buildDragon: Builder = (spec) => {
  const g = new THREE.Group();
  const [p, s, a] = spec.colors;
  const r = rng(spec.seed);
  const prim = M(p, spec, { rough: 0.4, metal: 0.14 });
  const deep = M(s, spec, { rough: 0.48, metal: 0.12 });
  const gold = M(a, spec, { rough: 0.26, metal: 0.78 });
  const belly = M('#f3dfb1', spec, { rough: 0.62 });
  const dark = mat('#221f2b', { rough: 0.42 });
  const white = mat('#fffaf0', { rough: 0.28 });
  const wingMat = M(tint(p, 0.08), spec, { rough: 0.52, double: true, flat: true });
  const rockMat = mat('#3a3d47', { rough: 0.9, flat: true });
  const rockMat2 = mat('#4b4f5b', { rough: 0.9, flat: true });

  // Rocky display base
  put(g, dodecaGeo(0.95, 0), rockMat, [0, 0.28, 0.02], [0, 0.3, 0], [1.2, 0.34, 1.02]);
  put(g, dodecaGeo(0.46, 0), rockMat2, [-0.8, 0.16, 0.36], [0.2, 0.8, 0], [1, 0.46, 0.9]);
  put(g, dodecaGeo(0.36, 0), rockMat, [0.84, 0.13, 0.3], [0.5, 0.2, 0], [1, 0.45, 1]);
  for (let i = 0; i < 5; i++) {
    put(g, rboxGeo(0.28, 0.05, 0.12, 0.03), mat('#5b7b4d', { rough: 0.85 }),
      [-0.5 + r() * 1.0, 0.45, 0.55 + r() * 0.22], [0.2, r() * 3, 0]);
  }

  // Body and chest
  put(g, sphereGeo(0.66, 28, 20), prim, [0, 1.08, 0], [-0.12, 0, 0], [1, 0.9, 1.28]);
  put(g, sphereGeo(0.49, 24, 16), belly, [0, 0.98, 0.42], [-0.1, 0, 0], [1, 1.02, 0.62]);

  // Legs
  const legs: [number, number, number][] = [
    [-0.4, 0.82, 0.4], [0.4, 0.82, 0.4], [-0.45, 0.8, -0.32], [0.45, 0.8, -0.32],
  ];
  legs.forEach(([x, y, z], i) => {
    const front = i < 2;
    put(g, capsuleGeo(0.19, 0.32, 8, 14), prim, [x, y - 0.08, z], [0.14, 0, front ? x * -0.25 : x * 0.2]);
    put(g, sphereGeo(0.25, 18, 12), front ? prim : deep, [x + Math.sign(x) * -0.02, 0.56, z + 0.13], [0, 0, 0], [0.95, 0.62, 1.25]);
    for (let k = -1; k <= 1; k++) {
      put(g, coneGeo(0.052, 0.19, 8), gold, [x + k * 0.1, 0.54, z + 0.38], [Math.PI / 2, 0, 0]);
    }
  });

  // Neck
  const neck: [number, number, number, number][] = [
    [0, 1.36, 0.46, 0.46], [0.02, 1.66, 0.62, 0.41], [0, 1.94, 0.7, 0.38], [0, 2.17, 0.76, 0.37],
  ];
  neck.forEach(([x, y, z, rad]) => put(g, sphereGeo(rad, 20, 14), prim, [x, y, z]));
  put(g, sphereGeo(0.2, 16, 12), belly, [0, 1.68, 0.94], [0.24, 0, 0], [1, 1.65, 0.52]);

  // Back spikes
  [0.5, 0.15, -0.2, -0.55, -0.86].forEach((z, i) => {
    put(g, coneGeo(0.115 - i * 0.008, 0.3, 8), gold, [0, 1.65 - i * 0.055, z], [-0.5, 0, 0]);
  });

  // Tail
  const tail: [number, number, number][] = [
    [0, 1.02, -0.72], [0.22, 0.88, -1.06], [0.5, 0.83, -1.3], [0.8, 0.92, -1.38],
    [1.04, 1.1, -1.27], [1.18, 1.34, -1.04],
  ];
  tail.forEach(([x, y, z], i) => {
    put(g, sphereGeo(0.3 * (1 - (i / tail.length) * 0.78) + 0.035, 16, 12), prim, [x, y, z]);
  });
  put(g, coneGeo(0.19, 0.5, 10), gold, [1.22, 1.62, -0.91], [-1.05, 0.25, -0.4]);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 2.28, 0.84);
  head.rotation.set(-0.06, 0, 0);
  put(head, sphereGeo(0.41, 26, 18), prim, [0, 0, 0], [0, 0, 0], [1.05, 0.86, 1.02]);
  put(head, sphereGeo(0.3, 22, 16), prim, [0, -0.08, 0.36], [0, 0, 0], [1, 0.68, 1.18]);
  put(head, sphereGeo(0.24, 18, 12), belly, [0, -0.18, 0.43], [0, 0, 0], [1, 0.45, 0.95]);
  for (const sgn of [-1, 1]) {
    put(head, sphereGeo(0.13, 18, 12), white, [sgn * 0.23, 0.11, 0.31]);
    put(head, sphereGeo(0.072, 14, 10), dark, [sgn * 0.245, 0.11, 0.415]);
    put(head, sphereGeo(0.028, 8, 8), white, [sgn * 0.27, 0.145, 0.475]);
    put(head, rboxGeo(0.24, 0.055, 0.12, 0.025), deep, [sgn * 0.22, 0.26, 0.33], [0, 0, sgn * -0.3]);
    put(head, sphereGeo(0.036, 8, 8), dark, [sgn * 0.12, -0.04, 0.57]);
    // Horns
    put(head, coneGeo(0.088, 0.6, 10), gold, [sgn * 0.24, 0.37, -0.14], [-0.68, 0, sgn * -0.28]);
    put(head, coneGeo(0.056, 0.34, 8), gold, [sgn * 0.35, 0.2, -0.04], [-0.38, 0, sgn * -0.68]);
    // Cheek spikes
    put(head, coneGeo(0.06, 0.28, 8), gold, [sgn * 0.41, -0.02, -0.04], [0, 0, sgn * -1.15]);
  }
  [-0.16, -0.055, 0.055, 0.16].forEach((x) => {
    put(head, coneGeo(0.03, 0.11, 6), white, [x, -0.215, 0.51], [Math.PI, 0, 0]);
  });
  g.add(head);

  // Wings
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.quadraticCurveTo(0.44, 0.34, 1.0, 1.16);
  wing.quadraticCurveTo(1.14, 1.36, 1.34, 1.66);
  wing.quadraticCurveTo(1.03, 1.56, 0.9, 1.22);
  wing.quadraticCurveTo(0.93, 1.44, 0.86, 1.64);
  wing.quadraticCurveTo(0.7, 1.36, 0.58, 1.12);
  wing.quadraticCurveTo(0.57, 1.34, 0.48, 1.48);
  wing.quadraticCurveTo(0.38, 1.15, 0.27, 0.86);
  wing.quadraticCurveTo(0.27, 1.0, 0.16, 1.08);
  wing.quadraticCurveTo(0.1, 0.7, 0, 0.34);
  wing.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wing, {
    depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 10,
  });
  for (const sgn of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sgn * 0.26, 1.46, -0.28);
    w.rotation.set(0.12, sgn * 0.38, sgn * 0.08);
    w.scale.x = sgn;
    put(w, wingGeo, wingMat);
    put(w, sphereGeo(0.13, 14, 10), prim, [0, 0.02, 0.03]);
    bone(w, [0.02, 0.04, 0.09], [1.0, 1.16, 0.09], 0.036, gold, 8);
    bone(w, [1.0, 1.16, 0.09], [1.33, 1.65, 0.09], 0.028, gold, 8);
    bone(w, [0.44, 0.6, 0.09], [0.86, 1.62, 0.09], 0.022, gold, 8);
    g.add(w);
  }

  // Floating embers
  const embers = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const em = put(embers, octaGeo(0.06 + r() * 0.04, 0), M(a, spec, { emit: a, emitI: 1.8, rough: 0.2 }),
      [(r() - 0.5) * 2.7, 0.9 + r() * 2.0, (r() - 0.5) * 2.0]);
    em.userData.bobPhase = r() * Math.PI * 2;
  }
  g.add(embers);
  g.userData.spinParts = [{ object: embers, axis: 'y', speed: 0.22 }];
  return g;
};

/* ------------------------------------------------------------------ */
/* Forest golem                                                        */
/* ------------------------------------------------------------------ */
export const buildGolem: Builder = (spec) => {
  const g = new THREE.Group();
  const [rockColor, mossColor, glowColor] = spec.colors;
  const r = rng(spec.seed);
  const rock = M(rockColor, spec, { rough: 0.88, flat: true });
  const rockDark = M(tint(rockColor, -0.12), spec, { rough: 0.9, flat: true });
  const moss = M(mossColor, spec, { rough: 0.92, flat: true });
  const mossLight = M(tint(mossColor, 0.1), spec, { rough: 0.9, flat: true });
  const glow = M(glowColor, spec, { emit: glowColor, emitI: 1.7, rough: 0.25 });
  const cream = mat('#f1e2c4', { rough: 0.7 });

  // Island base
  put(g, dodecaGeo(1.0, 1), rockDark, [0, 0.26, 0], [0.15, 0.3, 0], [1.22, 0.36, 1.05]);
  put(g, dodecaGeo(0.62, 0), rock, [-0.62, 0.26, 0.36], [0.4, 0.8, 0], [1, 0.32, 0.85]);
  put(g, dodecaGeo(0.52, 0), rock, [0.64, 0.24, 0.32], [0.1, 1.3, 0], [1, 0.3, 0.9]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.4;
    put(g, sphereGeo(0.24 + r() * 0.1, 12, 8), i % 2 ? moss : mossLight,
      [Math.cos(a) * 0.8, 0.42, Math.sin(a) * 0.72], [0, 0, 0], [1.0, 0.28, 0.85]);
  }

  // Legs and feet
  for (const sgn of [-1, 1]) {
    put(g, dodecaGeo(0.3, 0), rockDark, [sgn * 0.34, 0.68, 0], [0.4, sgn * 0.6, 0], [0.95, 1.05, 0.95]);
    put(g, dodecaGeo(0.35, 0), rock, [sgn * 0.36, 0.42, 0.14], [0.2, sgn * 0.3, 0], [1.05, 0.62, 1.25]);
    put(g, dodecaGeo(0.2, 0), moss, [sgn * 0.36, 0.52, 0.12], [0.3, 0, 0], [1.1, 0.35, 1.1]);
  }

  // Torso, chest moss and core
  put(g, icoGeo(0.78, 2), rock, [0, 1.28, 0], [0.1, 0.35, 0.05], [1.02, 1.08, 0.84]);
  put(g, icoGeo(0.5, 1), moss, [0, 1.7, 0.16], [0.2, 0.2, 0], [1.15, 0.62, 0.72]);
  put(g, octaGeo(0.2, 0), M(tint(glowColor, 0.08), spec, { emit: glowColor, emitI: 2.2, rough: 0.15 }),
    [0, 1.34, 0.62], [0, 0.4, 0], [1, 1.22, 0.55]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.38, 0.1, 0.1, 0.04), rockDark, [sgn * 0.26, 1.57, 0.6], [0.2, 0, sgn * 0.22]);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0.02, 2.08, 0.14);
  put(head, dodecaGeo(0.4, 0), rock, [0, 0, 0], [0.15, 0.5, 0], [1.05, 0.9, 0.95]);
  put(head, sphereGeo(0.3, 12, 8), moss, [0.02, 0.26, -0.04], [0.15, 0, 0], [1.1, 0.42, 1.05]);
  for (const sgn of [-1, 1]) {
    put(head, rboxGeo(0.13, 0.085, 0.06, 0.03), glow, [sgn * 0.15, 0.03, 0.34], [0, sgn * 0.2, 0]);
    put(head, rboxGeo(0.24, 0.075, 0.13, 0.03), rockDark, [sgn * 0.16, 0.15, 0.32], [0.1, 0, sgn * -0.28]);
  }
  put(head, dodecaGeo(0.085, 0), rockDark, [0, -0.12, 0.37], [0.3, 0.2, 0], [1, 0.75, 0.8]);
  put(head, rboxGeo(0.22, 0.035, 0.05, 0.02), mat('#1e2922', { rough: 0.85 }), [0, -0.24, 0.33]);
  g.add(head);

  // Shoulders, arms and hands
  for (const sgn of [-1, 1]) {
    put(g, dodecaGeo(0.38, 0), rock, [sgn * 0.72, 1.7, 0], [0.3, sgn * 0.5, 0], [1.05, 0.92, 1]);
    put(g, dodecaGeo(0.26, 0), moss, [sgn * 0.7, 1.98, -0.02], [0.3, 0, 0], [1.25, 0.42, 1.05]);
    put(g, dodecaGeo(0.28, 0), rockDark, [sgn * 0.98, 1.3, 0.04], [0.2, 0, sgn * 0.2], [0.92, 1.2, 0.95]);
    put(g, dodecaGeo(0.27, 0), rock, [sgn * 1.04, 0.9, 0.16], [0.6, sgn * 0.4, 0], [0.95, 1.05, 0.95]);
    put(g, dodecaGeo(0.33, 0), rockDark, [sgn * 1.03, 0.56, 0.28], [0.3, sgn * 0.3, 0], [1.08, 0.74, 1.12]);
    // Mossy wrist patch
    put(g, sphereGeo(0.2, 10, 8), mossLight, [sgn * 1.0, 1.03, 0.24], [0.3, 0, 0], [1.1, 0.28, 0.9]);
  }

  // Mushrooms and flowers
  const mushroom = (x: number, y: number, z: number, scale: number, capColor: string) => {
    const m = new THREE.Group();
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    put(m, cylGeo(0.05, 0.075, 0.28, 10), cream, [0, 0.14, 0]);
    put(m, sphereGeo(0.18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), M(capColor, spec, { rough: 0.5 }), [0, 0.25, 0], [0, 0, 0], [1, 0.72, 1]);
    put(m, cylGeo(0.145, 0.145, 0.035, 16), cream, [0, 0.27, 0]);
    return m;
  };
  const caps = [spec.colors[0], glowColor, spec.colors[1], '#ff8e7a'];
  const spots: [number, number, number][] = [
    [0.66, 2.2, -0.02], [-0.74, 2.18, 0.08], [-0.84, 0.48, 0.36], [0.88, 0.44, -0.2],
    [0.08, 2.55, -0.12], [-0.5, 0.44, -0.55], [0.3, 0.46, 0.78],
  ];
  spots.forEach(([x, y, z], i) => {
    const m = mushroom(x, y, z, 0.8 + r() * 0.55, caps[i % caps.length]);
    m.rotation.z = (r() - 0.5) * 0.35;
    g.add(m);
  });
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2;
    const rad = 0.55 + r() * 0.38;
    const fx = Math.cos(a) * rad;
    const fz = Math.sin(a) * rad + 0.1;
    const stem = put(g, cylGeo(0.012, 0.016, 0.2, 6), mossLight, [fx, 0.45 + 0.1, fz]);
    stem.castShadow = false;
    put(g, sphereGeo(0.055, 8, 6), M(i % 2 ? '#ffe27a' : '#ff9fb5', spec, { rough: 0.5 }), [fx, 0.59 + 0.1, fz]);
  }

  // Small ferns
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    put(g, coneGeo(0.09, 0.32, 6), mossLight, [Math.cos(a) * 0.75, 0.56, Math.sin(a) * 0.7], [0.35 * Math.sin(a), 0, 0.35 * Math.cos(a)]);
  }
  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Cute collectible critter                                            */
/* ------------------------------------------------------------------ */
export const buildCritter: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const kind = /bunny|rabbit|hare/.test(p) ? 'bunny'
    : /bear|panda|teddy/.test(p) ? 'bear'
      : /fox/.test(p) ? 'fox'
        : /dog|puppy|retriever|labrador|poodle|husky|corgi|beagle|terrier|bulldog|shepherd/.test(p) ? 'dog'
        : /penguin|bird|owl|chick|duck/.test(p) ? 'bird' : 'cat';
  const furColor = spec.colors[0];
  const bellyColor = isDark(spec.colors[1]) ? '#fff1d7' : spec.colors[1];
  const scarfColor = isDark(spec.colors[2]) || !isDark(spec.colors[1]) ? spec.colors[2] : spec.colors[1];
  const fur = M(furColor, spec, { rough: 0.62 });
  const belly = M(bellyColor, spec, { rough: 0.7 });
  const scarf = M(scarfColor, spec, { rough: 0.58 });
  const dark = mat('#262029', { rough: 0.3 });
  const white = mat('#ffffff', { rough: 0.3 });
  const pink = mat('#ff8eac', { rough: 0.55 });
  const gold = M('#ffd166', spec, { rough: 0.28, metal: 0.6 });

  // Plinth
  put(g, cylGeo(0.82, 0.9, 0.16, 40), mat('#2a2c33', { rough: 0.5, metal: 0.35 }), [0, 0.08, 0]);
  put(g, torusGeo(0.82, 0.035, 10, 48), M(scarfColor, spec, { rough: 0.35, metal: 0.5 }), [0, 0.165, 0], [Math.PI / 2, 0, 0]);

  // Tail
  if (kind === 'bunny' || kind === 'bear') {
    put(g, sphereGeo(0.2, 18, 14), belly, [0, 0.62, -0.62], [0, 0, 0], [1, 1, 0.9]);
  } else if (kind === 'bird') {
    // no big tail
  } else {
    const tailPts: [number, number, number, number][] = [
      [0, 0.55, -0.42, 0.16], [0.3, 0.5, -0.64, 0.15], [0.62, 0.58, -0.66, 0.14],
      [0.86, 0.82, -0.5, 0.13], [0.9, 1.08, -0.28, 0.115], [0.8, 1.28, -0.12, 0.1],
    ];
    tailPts.forEach(([x, y, z, rad], i) => {
      put(g, sphereGeo(rad, 16, 12), i > 3 ? belly : fur, [x, y, z]);
    });
    if (kind === 'fox') put(g, sphereGeo(0.13, 14, 10), white, [0.77, 1.38, -0.08]);
  }

  // Body and belly
  put(g, sphereGeo(0.62, 28, 20), fur, [0, 0.85, 0], [0, 0, 0], [1.0, 0.98, 1.12]);
  put(g, sphereGeo(0.45, 24, 16), belly, [0, 0.8, 0.32], [0, 0, 0], [1.0, 0.95, 0.62]);

  // Paws
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.25, 20, 14), fur, [sgn * 0.33, 0.38, 0.36], [0, 0, 0], [1.0, 0.62, 1.28]);
    put(g, sphereGeo(0.16, 16, 10), belly, [sgn * 0.33, 0.37, 0.57], [0, 0, 0], [1.0, 0.52, 0.75]);
    // Little arms
    put(g, sphereGeo(0.2, 16, 12), fur, [sgn * 0.48, 0.85, 0.26], [0.1, 0, sgn * -0.45], [0.8, 1.15, 0.8]);
  }

  // Scarf around neck
  put(g, torusGeo(0.36, 0.095, 12, 30), scarf, [0, 1.3, 0.08], [Math.PI / 2, 0, 0], [1.12, 0.95, 1]);
  put(g, rboxGeo(0.18, 0.48, 0.09, 0.05), scarf, [0.27, 1.05, 0.48], [0.08, 0, 0.12]);
  put(g, rboxGeo(0.2, 0.09, 0.11, 0.04), M(tint(scarfColor, 0.1), spec, { rough: 0.55 }), [0.26, 0.82, 0.5], [0.08, 0, 0.12]);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.68, 0.12);
  head.rotation.set(-0.04, 0, 0);
  put(head, sphereGeo(0.62, 30, 22), fur, [0, 0, 0], [0, 0, 0], [1.08, 0.94, 0.96]);
  // Cheek fluff
  put(head, sphereGeo(0.24, 16, 12), fur, [-0.5, -0.13, 0.2], [0, 0, 0], [0.8, 0.9, 0.8]);
  put(head, sphereGeo(0.24, 16, 12), fur, [0.5, -0.13, 0.2], [0, 0, 0], [0.8, 0.9, 0.8]);

  // Ears
  if (kind === 'bunny') {
    for (const sgn of [-1, 1]) {
      put(head, capsuleGeo(0.12, 0.52, 8, 14), fur, [sgn * 0.25, 0.76, 0.0], [0.05, 0, sgn * -0.13]);
      put(head, capsuleGeo(0.065, 0.42, 8, 12), pink, [sgn * 0.25, 0.75, 0.07], [0.05, 0, sgn * -0.13]);
    }
  } else if (kind === 'bird') {
    // beak below
  } else if (kind === 'bear') {
    for (const sgn of [-1, 1]) {
      put(head, sphereGeo(0.22, 18, 14), fur, [sgn * 0.44, 0.44, -0.02]);
      put(head, sphereGeo(0.12, 14, 10), belly, [sgn * 0.44, 0.44, 0.15]);
    }
  } else if (kind === 'dog') {
    // Floppy ears hang down the sides of the head
    for (const sgn of [-1, 1]) {
      put(head, sphereGeo(0.24, 18, 14), fur, [sgn * 0.56, 0.18, 0.02], [0.05, 0, sgn * 0.28], [0.55, 1.25, 0.85]);
      put(head, sphereGeo(0.13, 14, 10), pink, [sgn * 0.57, 0.1, 0.14], [0.05, 0, sgn * 0.28], [0.5, 1.1, 0.6]);
    }
  } else {
    for (const sgn of [-1, 1]) {
      put(head, coneGeo(0.24, 0.44, 18), fur, [sgn * 0.38, 0.56, 0.02], [0.05, 0, sgn * -0.25]);
      put(head, coneGeo(0.135, 0.28, 14), pink, [sgn * 0.355, 0.52, 0.115], [0.05, 0, sgn * -0.25]);
    }
  }

  // Face
  if (kind === 'bird') {
    put(head, sphereGeo(0.2, 18, 12), belly, [0, -0.12, 0.5], [0, 0, 0], [1.25, 0.85, 0.7]);
    put(head, coneGeo(0.12, 0.24, 12), gold, [0, -0.08, 0.7], [Math.PI / 2, 0, 0]);
    for (const sgn of [-1, 1]) {
      put(head, sphereGeo(0.105, 16, 12), dark, [sgn * 0.25, 0.1, 0.52]);
      put(head, sphereGeo(0.034, 8, 8), white, [sgn * 0.25 + 0.035, 0.14, 0.6]);
    }
  } else {
    put(head, sphereGeo(0.28, 20, 14), belly, [0, -0.16, 0.46], [0, 0, 0], [1.25, 0.78, 0.72]);
    put(head, sphereGeo(0.075, 14, 10), mat('#3a2530', { rough: 0.3 }), [0, -0.07, 0.7], [0, 0, 0], [1.2, 0.86, 0.85]);
    // Smile
    put(head, torusGeo(0.075, 0.017, 6, 14, Math.PI * 0.75), dark, [-0.055, -0.2, 0.685], [0.1, 0, Math.PI * 0.62]);
    put(head, torusGeo(0.075, 0.017, 6, 14, Math.PI * 0.75), dark, [0.055, -0.2, 0.685], [0.1, 0, Math.PI * 0.02]);
    for (const sgn of [-1, 1]) {
      put(head, sphereGeo(0.108, 18, 14), dark, [sgn * 0.245, 0.1, 0.53], [0, 0, 0], [1, 1.08, 0.8]);
      put(head, sphereGeo(0.036, 8, 8), white, [sgn * 0.245 + 0.035, 0.14, 0.605]);
      put(head, sphereGeo(0.028, 8, 8), white, [sgn * 0.245 - 0.03, 0.07, 0.6]);
      put(head, sphereGeo(0.095, 12, 8), pink, [sgn * 0.42, -0.08, 0.42], [0, sgn * 0.5, 0], [1.1, 0.6, 0.35]);
      // Whiskers
      if (kind === 'cat' || kind === 'fox') {
        for (let k = 0; k < 2; k++) {
          const m = put(head, cylGeo(0.008, 0.008, 0.34, 5), white,
            [sgn * 0.55, -0.13 + k * 0.065, 0.55], [0, sgn * 0.2, Math.PI / 2 + sgn * (-0.12 + k * 0.2)]);
          m.castShadow = false;
        }
      }
    }
  }
  if (kind === 'fox') {
    put(head, coneGeo(0.13, 0.26, 10), white, [-0.42, -0.16, 0.2], [0.2, 0, 1.25]);
    put(head, coneGeo(0.13, 0.26, 10), white, [0.42, -0.16, 0.2], [0.2, 0, -1.25]);
  }
  // Tiny crown charm on the scarf
  const crown = new THREE.Group();
  crown.position.set(0.0, 1.36, 0.48);
  put(crown, torusGeo(0.1, 0.022, 8, 18), gold, [0, 0, 0], [Math.PI / 2, 0, 0]);
  put(crown, octaGeo(0.07, 0), M(scarfColor, spec, { rough: 0.2, metal: 0.4 }), [0, 0.03, 0.1]);
  g.add(crown);
  g.add(head);
  g.userData.spinParts = [];
  return g;
};

export const creatureBuilders: Record<string, Builder> = {
  dragon: buildDragon,
  golem: buildGolem,
  critter: buildCritter,
};
