import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, rng, tint,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, capsuleGeo, octaGeo, dodecaGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

/* ------------------------------------------------------------------ */
/* Chibi adventurer: wizard, knight, elf or explorer                   */
/* ------------------------------------------------------------------ */
export const buildCharacter: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const kind: 'wizard' | 'knight' | 'elf' | 'adventurer' =
    /wizard|mage|sorcer|witch|sage|warlock|magic/.test(p) ? 'wizard'
      : /knight|paladin|warrior|fighter|guardian/.test(p) ? 'knight'
        : /elf|ranger|princess|queen|prince|king|archer/.test(p) ? 'elf' : 'adventurer';

  const [outfitColor, capeColor, accentColor] = spec.colors;
  const r = rng(spec.seed);
  const outfit = M(outfitColor, spec, { rough: 0.56, metal: 0.06 });
  const outfitDark = M(tint(outfitColor, -0.14), spec, { rough: 0.62 });
  const cape = M(capeColor, spec, { rough: 0.64 });
  const gold = M('#f2c45a', spec, { rough: 0.28, metal: 0.8 });
  const steel = M('#cfd8e2', spec, { rough: 0.24, metal: 0.86, env: 1.3 });
  const skin = mat('#f2c19c', { rough: 0.62 });
  const hairColor = kind === 'wizard' ? '#ebe7df' : kind === 'knight' ? '#6b4a30' : '#5a3524';
  const hair = M(hairColor, spec, { rough: 0.7 });
  const leather = mat('#3d2a22', { rough: 0.7 });
  const pants = M(tint(capeColor, -0.06), spec, { rough: 0.66 });
  const dark = mat('#25202b', { rough: 0.3 });
  const white = mat('#fffaf0', { rough: 0.3 });
  const pink = mat('#ff9bae', { rough: 0.55 });
  const glow = M(accentColor, spec, { rough: 0.2, emit: accentColor, emitI: 1.9 });
  const grass = mat('#5c9551', { rough: 0.88 });
  const stone = mat('#3a3e49', { rough: 0.9, flat: true });
  const cream = mat('#f1e2c4', { rough: 0.74 });

  // Display plinth
  put(g, cylGeo(0.86, 0.96, 0.16, 42), mat('#2d303a', { rough: 0.76, metal: 0.22 }), [0, 0.08, 0]);
  put(g, cylGeo(0.8, 0.86, 0.08, 42), grass, [0, 0.2, 0]);
  put(g, torusGeo(0.845, 0.03, 8, 48), gold, [0, 0.205, 0], [Math.PI / 2, 0, 0]);
  put(g, dodecaGeo(0.14, 0), stone, [0.7, 0.27, 0.36], [0.2, 0.5, 0], [1.2, 0.7, 1]);
  put(g, dodecaGeo(0.1, 0), stone, [-0.72, 0.25, -0.24], [0.5, 0.2, 0], [1.2, 0.7, 1]);

  // Boots and legs
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.32, 0.3, 0.5, 0.1), leather, [sgn * 0.24, 0.41, 0.06]);
    put(g, rboxGeo(0.34, 0.12, 0.24, 0.06), M(tint('#3d2a22', 0.06), spec, { rough: 0.68 }), [sgn * 0.24, 0.34, 0.26]);
    put(g, torusGeo(0.17, 0.03, 6, 18), gold, [sgn * 0.24, 0.52, 0.04], [0.12, 0, 0], [1, 1, 1.25]);
    put(g, capsuleGeo(0.14, 0.22, 6, 12), pants, [sgn * 0.24, 0.69, 0]);
  }

  // Tunic skirt and torso
  put(g, cylGeo(0.35, 0.54, 0.64, 26), outfit, [0, 0.94, 0], [0, 0, 0], [1, 1, 0.8]);
  put(g, torusGeo(0.51, 0.045, 8, 34), gold, [0, 0.65, 0], [Math.PI / 2, 0, 0], [1, 1, 0.8]);
  put(g, rboxGeo(0.78, 0.68, 0.5, 0.16), outfit, [0, 1.31, 0]);
  // Belt and buckle
  put(g, rboxGeo(0.83, 0.115, 0.55, 0.05), leather, [0, 1.06, 0]);
  put(g, rboxGeo(0.19, 0.16, 0.06, 0.035), gold, [0, 1.06, 0.28]);
  put(g, octaGeo(0.055, 0), glow, [0, 1.06, 0.318], [0, 0, 0], [1, 1.25, 0.4]);
  // Chest emblem and seams
  put(g, octaGeo(0.085, 0), gold, [0, 1.43, 0.26], [0, 0, 0], [1, 1.25, 0.35]);
  put(g, rboxGeo(0.48, 0.035, 0.04, 0.015), outfitDark, [0, 1.2, 0.25]);
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.045, 12, 8), gold, [sgn * 0.3, 1.58, 0.19]);
    put(g, torusGeo(0.06, 0.02, 6, 16), gold, [sgn * 0.44, 1.58, 0]);
  }

  // Cape
  const cShape = new THREE.Shape();
  cShape.moveTo(-0.42, 0);
  cShape.lineTo(0.42, 0);
  cShape.quadraticCurveTo(0.66, -0.5, 0.73, -1.03);
  cShape.quadraticCurveTo(0.35, -1.14, 0, -1.04);
  cShape.quadraticCurveTo(-0.35, -1.14, -0.73, -1.03);
  cShape.quadraticCurveTo(-0.66, -0.5, -0.42, 0);
  cShape.closePath();
  const capeGeo = new THREE.ExtrudeGeometry(cShape, {
    depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 10,
  });
  capeGeo.translate(0, 0, -0.025);
  put(g, capeGeo, cape, [0, 1.63, -0.33], [0.14, 0, 0]);
  put(g, capeGeo, M(tint(capeColor, -0.08), spec, { rough: 0.66 }), [0, 1.63, -0.39], [0.14, 0, 0], [0.82, 0.94, 0.8]);

  // Arms
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.22, 20, 14), outfitDark, [sgn * 0.5, 1.56, 0]);
    const arm = new THREE.Group();
    arm.position.set(sgn * 0.53, 1.52, 0);
    if (sgn === 1) {
      if (kind === 'wizard') arm.rotation.set(0.05, 0, 0.62);
      else arm.rotation.set(-0.08, 0, 2.18);
    } else {
      arm.rotation.set(0.08, 0, -0.36);
    }
    put(arm, capsuleGeo(0.115, 0.22, 8, 12), outfit, [0, -0.19, 0]);
    put(arm, torusGeo(0.13, 0.036, 8, 22), gold, [0, -0.07, 0], [Math.PI / 2, 0, 0]);
    const fore = new THREE.Group();
    fore.position.set(0, -0.4, 0);
    if (sgn === 1 && kind !== 'wizard') fore.rotation.z = -0.65;
    if (sgn === -1) fore.rotation.z = 0.3;
    put(fore, capsuleGeo(0.12, 0.16, 8, 12), outfitDark, [0, -0.12, 0]);
    put(fore, torusGeo(0.125, 0.035, 8, 22), gold, [0, -0.24, 0], [Math.PI / 2, 0, 0]);
    put(fore, sphereGeo(0.13, 18, 14), skin, [0, -0.33, 0]);
    arm.add(fore);
    g.add(arm);
  }

  // Neck and head
  put(g, cylGeo(0.125, 0.14, 0.18, 16), skin, [0, 1.73, 0]);
  put(g, torusGeo(0.18, 0.05, 8, 24), cape, [0, 1.7, 0], [Math.PI / 2, 0, 0]);
  const head = new THREE.Group();
  head.position.set(0, 2.1, 0.02);
  g.add(head);

  put(head, sphereGeo(0.52, 32, 24), skin, [0, 0, 0], [0, 0, 0], [1, 0.98, 0.95]);
  for (const sgn of [-1, 1]) {
    put(head, sphereGeo(0.105, 16, 12), skin, [sgn * 0.5, 0, 0.0], [0, 0, 0], [0.65, 1.15, 0.8]);
    // Blush
    put(head, sphereGeo(0.095, 14, 10), pink, [sgn * 0.33, -0.1, 0.4], [0, sgn * 0.45, 0], [1.05, 0.6, 0.32]);
    // Eyes
    put(head, sphereGeo(0.098, 20, 14), dark, [sgn * 0.2, 0.04, 0.455], [0, 0, 0], [1, 1.12, 0.75]);
    put(head, sphereGeo(0.034, 10, 8), white, [sgn * 0.2 + 0.03, 0.085, 0.525]);
    put(head, sphereGeo(0.018, 8, 8), white, [sgn * 0.2 - 0.028, 0.005, 0.527]);
    // Brows
    put(head, rboxGeo(0.16, 0.042, 0.055, 0.02), hair, [sgn * 0.2, 0.225, 0.445], [0.1, 0, sgn * -0.1]);
  }
  // Smile
  put(head, torusGeo(0.085, 0.018, 6, 18, Math.PI), dark, [0, -0.115, 0.478], [0, 0, Math.PI]);
  // Nose
  put(head, sphereGeo(0.045, 12, 10), skin, [0, -0.015, 0.5], [0, 0, 0], [1, 0.9, 1]);

  // Hair
  put(head, sphereGeo(0.55, 28, 20), hair, [0, 0.11, -0.08], [0, 0, 0], [1.03, 0.95, 1.0]);
  const fringe: [number, number, number, number][] = [
    [-0.27, 0.32, 0.37, 0.17], [-0.04, 0.37, 0.4, 0.19], [0.2, 0.34, 0.39, 0.17], [0.38, 0.23, 0.3, 0.13],
  ];
  fringe.forEach(([x, y, z, rad]) => put(head, sphereGeo(rad, 18, 14), hair, [x, y, z], [0, 0, 0], [1.08, 0.78, 0.8]));
  for (const sgn of [-1, 1]) {
    put(head, sphereGeo(0.15, 16, 12), hair, [sgn * 0.47, -0.08, 0.12], [0, 0, 0], [0.62, 1.5, 0.85]);
  }

  if (kind === 'wizard') {
    // Pointed hat
    put(head, cylGeo(0.73, 0.75, 0.07, 36), outfitDark, [0, 0.5, -0.02], [0.02, 0, 0.06]);
    put(head, coneGeo(0.52, 1.08, 32), outfit, [0.1, 1.05, -0.05], [-0.1, 0, -0.2]);
    put(head, torusGeo(0.48, 0.06, 12, 36), gold, [0.036, 0.6, -0.02], [0.02, 0, -0.12]);
    const starPos: [number, number, number, number][] = [
      [0.02, 0.92, 0.29, 0.075], [0.34, 1.22, 0.13, 0.06], [-0.18, 1.36, 0.05, 0.055], [0.18, 1.02, 0.22, 0.045],
    ];
    starPos.forEach(([x, y, z, rad], i) => {
      put(head, octaGeo(rad, 0), i === 0 ? glow : gold, [x, y, z], [0, 0.2, i * 0.3], [1, 1.3, 0.35]);
    });
    put(head, sphereGeo(0.07, 14, 10), gold, [0.36, 1.55, -0.05]);
    // Beard and moustache
    put(head, coneGeo(0.27, 0.62, 20), hair, [0, -0.4, 0.33], [Math.PI, 0, 0], [1, 1, 0.55]);
    for (const sgn of [-1, 1]) {
      put(head, sphereGeo(0.17, 18, 12), hair, [sgn * 0.14, -0.24, 0.43], [0, 0, sgn * 0.25], [1.1, 0.6, 0.65]);
      put(head, rboxGeo(0.19, 0.055, 0.06, 0.025), hair, [sgn * 0.2, 0.235, 0.45], [0.1, 0, sgn * -0.18]);
    }
  } else if (kind === 'knight') {
    // Open-face helmet with crest
    put(head, sphereGeo(0.57, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.54), steel, [0, 0.13, -0.02], [0, 0, 0], [1.04, 0.98, 1.03]);
    put(head, torusGeo(0.55, 0.045, 10, 36), gold, [0, 0.14, -0.02], [Math.PI / 2, 0, 0], [1.04, 0.86, 0.99]);
    put(head, rboxGeo(0.075, 0.36, 0.08, 0.035), steel, [0, 0.0, 0.51]);
    for (const sgn of [-1, 1]) {
      put(head, rboxGeo(0.15, 0.3, 0.34, 0.07), steel, [sgn * 0.45, -0.1, 0.06], [0, 0, sgn * -0.08]);
      put(head, sphereGeo(0.05, 10, 8), gold, [sgn * 0.47, 0.1, 0.36]);
    }
    const crestPos: [number, number, number, number][] = [
      [0, 0.8, -0.04, 0.34], [0, 0.66, -0.32, 0.28], [0, 0.42, -0.5, 0.22],
    ];
    crestPos.forEach(([x, y, z, h]) => put(head, coneGeo(0.11, h, 12), cape, [x, y, z], [-0.35, 0, 0]));
    // Sword on back
    const sword = new THREE.Group();
    sword.position.set(-0.32, 1.38, -0.43);
    sword.rotation.set(0.1, 0, 0.55);
    put(sword, rboxGeo(0.1, 1.15, 0.04, 0.02), steel, [0, 0.56, 0]);
    put(sword, coneGeo(0.07, 0.24, 4), steel, [0, 1.25, 0], [0, Math.PI / 4, 0], [1, 1, 0.4]);
    put(sword, rboxGeo(0.4, 0.085, 0.11, 0.035), gold, [0, -0.06, 0]);
    put(sword, cylGeo(0.045, 0.05, 0.32, 12), leather, [0, -0.26, 0]);
    put(sword, sphereGeo(0.075, 14, 10), gold, [0, -0.46, 0]);
    g.add(sword);
  } else {
    // Circlet / crown
    put(head, torusGeo(0.505, 0.042, 10, 38), gold, [0, 0.31, -0.01], [0.18, 0, 0], [1.02, 0.96, 0.96]);
    const jewel = kind === 'elf' ? glow : cape;
    put(head, octaGeo(0.075, 0), jewel, [0, 0.345, 0.475], [0, 0, 0], [1, 1.35, 0.5]);
    for (const sgn of [-1, 1]) {
      put(head, coneGeo(0.05, 0.17, 4), gold, [sgn * 0.25, 0.42, 0.395], [0, 0, sgn * -0.25]);
      if (kind === 'elf') {
        put(head, coneGeo(0.13, 0.36, 14), skin, [sgn * 0.56, 0.08, 0.0], [0, 0, sgn * -1.2]);
        put(head, coneGeo(0.075, 0.25, 12), pink, [sgn * 0.57, 0.07, 0.05], [0, 0, sgn * -1.2]);
      }
    }
  }

  // Staff for the wizard
  if (kind === 'wizard') {
    const staff = new THREE.Group();
    staff.position.set(0.86, 1.36, 0.14);
    staff.rotation.set(0.04, 0, 0.05);
    put(staff, cylGeo(0.045, 0.06, 2.35, 14), mat('#6d4a31', { rough: 0.72 }), [0, 0, 0]);
    put(staff, sphereGeo(0.08, 16, 12), gold, [0, -1.18, 0]);
    put(staff, torusGeo(0.17, 0.048, 10, 28), gold, [0.35, 1.2, 0], [0, 0.2, 0]);
    put(staff, torusGeo(0.085, 0.03, 8, 22), gold, [0, 1.2, 0], [0, 0.2, 0]);
    put(staff, octaGeo(0.14, 0), glow, [0, 1.22, 0.01], [0, 0.3, 0], [1, 1.45, 1]);
    put(staff, torusGeo(0.13, 0.032, 8, 24), gold, [0.34, 1.1, 0]);
    g.add(staff);
  }

  // Garden details on the plinth
  const flower = (x: number, z: number, color: string, h = 0.2) => {
    const stem = put(g, cylGeo(0.012, 0.016, h, 6), grass, [x, 0.24 + h / 2, z]);
    stem.castShadow = false;
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      put(g, sphereGeo(0.045, 8, 6), M(color, spec, { rough: 0.5 }), [x + Math.cos(ang) * 0.055, 0.24 + h, z + Math.sin(ang) * 0.055]);
    }
    put(g, sphereGeo(0.035, 8, 6), M('#ffd35c', spec, { rough: 0.4 }), [x, 0.245 + h, z]);
  };
  flower(-0.62, 0.42, '#ffe27a', 0.22);
  flower(-0.74, -0.06, '#ff9fb5', 0.2);
  flower(0.64, -0.48, '#fff6e6', 0.24);
  flower(0.78, 0.04, '#ff9fb5', 0.18);
  flower(-0.3, 0.72, '#ffe27a', 0.17);
  flower(0.4, 0.68, '#a8d8ff', 0.18);

  const tinyMush = (x: number, z: number, s: number, col: string) => {
    put(g, cylGeo(0.035, 0.055, 0.2, 10), cream, [x, 0.24 + 0.1 * s, z], [0, 0, 0], s);
    put(g, sphereGeo(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), M(col, spec, { rough: 0.5 }),
      [x, 0.24 + 0.19 * s, z], [0, 0, 0], [s, s * 0.72, s]);
    put(g, cylGeo(0.105, 0.105, 0.03, 14), cream, [x, 0.24 + 0.193 * s, z], [0, 0, 0], s);
  };
  tinyMush(-0.5, 0.58, 0.8, '#ff7b6b');
  tinyMush(0.5, 0.58, 0.7, '#ffb84d');
  tinyMush(-0.62, -0.4, 0.65, '#ffd166');
  tinyMush(0.64, -0.18, 0.6, '#ff7b6b');

  for (let i = 0; i < 8; i++) {
    const ang = r() * Math.PI * 2;
    const rad = 0.5 + r() * 0.28;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    if (Math.abs(fx) < 0.38 && fz > 0.2) continue;
    const tuft = put(g, coneGeo(0.055, 0.16, 6), grass, [fx, 0.33, fz], [0.25 * Math.sin(ang), 0, 0.25 * Math.cos(ang)]);
    tuft.castShadow = false;
  }
  g.userData.spinParts = [];
  return g;
};

export const characterBuilders: Record<string, Builder> = {
  character: buildCharacter,
};
