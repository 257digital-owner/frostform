import * as THREE from 'three';
import type { ModelSpec } from '../types';
import {
  M, mat, put, rng, tint, isDark,
  sphereGeo, rboxGeo, cylGeo, coneGeo, torusGeo, capsuleGeo,
} from './core';

type Builder = (spec: ModelSpec) => THREE.Group;

const DARK_BASE = '#2a2c33';

const COLOR_WORDS = /\b(red|crimson|scarlet|green|yellow|golden|gold|orange|purple|violet|pink|blue|black|white|brown|silver|gray|grey|amber|coral|teal|cyan|lime|maroon|indigo|navy|magenta|fuchsia|ivory|pearl|rainbow|chocolate|peach|salmon|rose|blossom)\b/;

function addPlinth(g: THREE.Group, spec: ModelSpec, radius = 0.95): void {
  put(g, cylGeo(radius, radius * 1.06, 0.16, 40), mat(DARK_BASE, { rough: 0.5, metal: 0.35 }), [0, 0.08, 0]);
  put(g, torusGeo(radius, 0.032, 10, 48), M(spec.colors[2], spec, { rough: 0.35, metal: 0.5 }), [0, 0.165, 0], [Math.PI / 2, 0, 0]);
}

/* ------------------------------------------------------------------ */
/* Food: cake, burger, pizza, donut                                    */
/* ------------------------------------------------------------------ */
export const buildFood: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const [primary, secondary, accent] = spec.colors;
  const r = rng(spec.seed);
  const cream = mat('#fff4de', { rough: 0.6 });

  // Serving plate
  put(g, cylGeo(1.18, 1.26, 0.1, 44), mat('#e8ecf1', { rough: 0.32, metal: 0.12 }), [0, 0.05, 0]);
  put(g, cylGeo(1.02, 1.08, 0.035, 44), mat('#f5f8fb', { rough: 0.3 }), [0, 0.115, 0]);

  if (/pizza/.test(p)) {
    const crust = M(tint(primary, 0.14), spec, { rough: 0.72 });
    put(g, cylGeo(1.04, 1.06, 0.16, 40), crust, [0, 0.2, 0]);
    put(g, cylGeo(0.94, 0.94, 0.035, 40), M('#c93a2a', spec, { rough: 0.6 }), [0, 0.295, 0]);
    put(g, cylGeo(0.9, 0.9, 0.03, 40), M(accent, spec, { rough: 0.5 }), [0, 0.325, 0]);
    put(g, cylGeo(0.13, 0.13, 0.035, 16), M('#b8332c', spec, { rough: 0.42 }), [0, 0.36, 0]);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.3;
      put(g, cylGeo(0.13, 0.13, 0.035, 16), M('#b8332c', spec, { rough: 0.42 }), [Math.cos(ang) * 0.6, 0.36, Math.sin(ang) * 0.6]);
    }
    return g;
  }

  if (/\bpie\b|quiche|tart/.test(p)) {
    const crust = M(tint(primary, 0.12), spec, { rough: 0.72 });
    const filling = M(secondary, spec, { rough: 0.5 });
    put(g, cylGeo(0.98, 0.9, 0.22, 36), crust, [0, 0.24, 0]);
    put(g, cylGeo(0.84, 0.84, 0.06, 36), filling, [0, 0.37, 0]);
    for (let i = -2; i <= 2; i++) {
      const off = i * 0.26;
      const half = Math.sqrt(Math.max(0, 0.8 * 0.8 - off * off));
      put(g, rboxGeo(0.07, 0.035, half * 2, 0.015), crust, [off, 0.415, 0], [0, 0.5, 0]);
      put(g, rboxGeo(0.07, 0.035, half * 2, 0.015), crust, [off, 0.415, 0], [0, -0.5, 0]);
    }
    put(g, torusGeo(0.84, 0.075, 12, 40), crust, [0, 0.4, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 1.7 + 0.4;
      put(g, sphereGeo(0.07, 12, 9), crust, [Math.cos(ang) * 0.86, 0.44, Math.sin(ang) * 0.86], [0, 0, 0], [1, 0.6, 1]);
    }
    return g;
  }

  if (/burger|hamburger|cheeseburger|sandwich/.test(p)) {
    const bun = M('#e3a153', spec, { rough: 0.68 });
    put(g, cylGeo(0.84, 0.8, 0.24, 32), bun, [0, 0.33, 0]);
    put(g, cylGeo(0.88, 0.88, 0.2, 32), M('#5c3320', spec, { rough: 0.78 }), [0, 0.55, 0]);
    put(g, rboxGeo(1.62, 0.055, 1.62, 0.03), M(accent, spec, { rough: 0.38, metal: 0.1 }), [0, 0.68, 0], [0, 0.22, 0]);
    put(g, torusGeo(0.74, 0.085, 10, 40), M('#65b84a', spec, { rough: 0.6 }), [0, 0.76, 0], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.72, 0.72, 0.075, 28), M('#e0473c', spec, { rough: 0.42 }), [0, 0.84, 0]);
    put(g, sphereGeo(0.86, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), bun, [0, 0.88, 0], [0, 0, 0], [1, 0.72, 1]);
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.4;
      const rad = 0.2 + (i % 3) * 0.2;
      put(g, sphereGeo(0.035, 10, 8), cream, [Math.cos(ang) * rad, 1.14 + rad * 0.3, Math.sin(ang) * rad], [0, 0, 0], [1.3, 0.55, 0.8]);
    }
    return g;
  }

  if (/donut|doughnut/.test(p)) {
    put(g, torusGeo(0.66, 0.3, 20, 44), M('#e2a45d', spec, { rough: 0.66 }), [0, 0.48, 0], [Math.PI / 2, 0, 0]);
    put(g, torusGeo(0.66, 0.24, 20, 44), M(primary, spec, { rough: 0.42 }), [0, 0.56, 0], [Math.PI / 2, 0, 0], [1.04, 1, 1.04]);
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + r() * 0.3;
      const rad = 0.5 + r() * 0.22;
      const col = i % 3 === 0 ? accent : i % 3 === 1 ? '#ffffff' : '#4ab3e8';
      put(g, rboxGeo(0.12, 0.035, 0.035, 0.015), M(col, spec, { rough: 0.4 }), [Math.cos(ang) * rad, 0.78, Math.sin(ang) * rad], [0, ang * 1.7, 0]);
    }
    return g;
  }

  // Layer cake with candles
  const frosting = M(tint(primary, 0.08), spec, { rough: 0.38 });
  const sponge = M('#f2d9a8', spec, { rough: 0.72 });
  put(g, cylGeo(0.88, 0.9, 0.44, 36), sponge, [0, 0.42, 0]);
  put(g, cylGeo(0.9, 0.9, 0.12, 36), frosting, [0, 0.68, 0]);
  put(g, cylGeo(0.62, 0.64, 0.36, 32), sponge, [0, 0.92, 0]);
  put(g, cylGeo(0.64, 0.64, 0.11, 32), frosting, [0, 1.13, 0]);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    put(g, sphereGeo(0.115, 14, 10), frosting, [Math.cos(ang) * 0.78, 0.72, Math.sin(ang) * 0.78], [0, 0, 0], [1, 0.75, 1]);
  }
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.3;
    const x = Math.cos(ang) * 0.36;
    const z = Math.sin(ang) * 0.36;
    put(g, cylGeo(0.045, 0.045, 0.34, 10), M(i % 2 ? '#ffffff' : secondary, spec, { rough: 0.5 }), [x, 1.33, z]);
    put(g, sphereGeo(0.065, 12, 10), M('#ffcb52', spec, { rough: 0.3, emit: '#ff9a2e', emitI: 1.6 }), [x, 1.56, z], [0, 0, 0], [1, 1.35, 1]);
  }
  put(g, sphereGeo(0.12, 16, 12), M(accent, spec, { rough: 0.32 }), [0, 1.25, 0]);
  return g;
};

/* ------------------------------------------------------------------ */
/* Plants: potted flowers and cactus                                   */
/* ------------------------------------------------------------------ */
export const buildPlant: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const [primary, secondary, accent] = spec.colors;
  const r = rng(spec.seed);
  const potColor = isDark(secondary) ? tint(secondary, 0.16) : tint(secondary, -0.06);
  const pot = M(potColor, spec, { rough: 0.62 });
  const rim = M(tint(potColor, 0.14), spec, { rough: 0.56 });
  put(g, cylGeo(0.52, 0.4, 0.58, 32), pot, [0, 0.42, 0]);
  put(g, cylGeo(0.57, 0.55, 0.13, 32), rim, [0, 0.74, 0]);
  put(g, cylGeo(0.5, 0.5, 0.05, 32), mat('#3b2a20', { rough: 0.92 }), [0, 0.785, 0]);

  if (/cactus|succulent/.test(p)) {
    const body = M(isDark(primary) ? '#4fae6b' : primary, spec, { rough: 0.6 });
    put(g, capsuleGeo(0.3, 0.85, 8, 18), body, [0, 1.45, 0]);
    put(g, capsuleGeo(0.16, 0.36, 6, 14), body, [-0.42, 1.52, 0], [0, 0, 0.85]);
    put(g, capsuleGeo(0.13, 0.28, 6, 14), body, [0.38, 1.3, 0], [0, 0, -0.95]);
    for (let i = 0; i < 9; i++) {
      const y = 1.1 + i * 0.1;
      put(g, sphereGeo(0.03, 8, 6), mat('#f7f1d8', { rough: 0.7 }), [0.3 * Math.sin(i * 1.7), y, 0.3 * Math.cos(i * 1.7)]);
    }
    put(g, sphereGeo(0.12, 14, 10), M(accent, spec, { rough: 0.45 }), [0, 2.02, 0]);
    put(g, torusGeo(0.12, 0.045, 8, 16), M(primary, spec, { rough: 0.5 }), [0, 2.03, 0], [Math.PI / 2, 0, 0]);
    return g;
  }

  const leaf = M('#4fa35b', spec, { rough: 0.65 });
  const leafLight = M('#6cc274', spec, { rough: 0.62 });
  const petal = M(primary, spec, { rough: 0.48 });
  const petalLight = M(tint(primary, 0.1), spec, { rough: 0.46 });
  const center = M(accent, spec, { rough: 0.5 });

  const stem = put(g, cylGeo(0.055, 0.075, 1.15, 12), M('#3f8f4a', spec, { rough: 0.7 }), [0, 1.32, 0]);
  stem.rotation.z = 0.04;
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.27, 16, 10), sgn < 0 ? leaf : leafLight, [sgn * 0.28, 1.12 + (sgn > 0 ? 0.16 : 0), 0.03], [0.2, 0, sgn * -0.65], [1.15, 0.2, 0.5]);
  }
  const tulip = /tulip/.test(p);
  const rose = /rose/.test(p);
  const headY = tulip ? 2.08 : 2.0;
  if (tulip) {
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      put(g, coneGeo(0.2, 0.52, 12), i % 2 ? petal : petalLight, [Math.cos(ang) * 0.13, headY + 0.16, Math.sin(ang) * 0.13], [Math.sin(ang) * 0.28, 0, -Math.cos(ang) * 0.28]);
    }
    put(g, sphereGeo(0.16, 12, 10), center, [0, headY - 0.02, 0]);
  } else if (rose) {
    for (let i = 0; i < 14; i++) {
      const ang = i * 1.35;
      const rad = 0.1 + i * 0.022;
      put(g, sphereGeo(0.16, 14, 10), i % 2 ? petal : petalLight, [Math.cos(ang) * rad, headY + (14 - i) * 0.018, Math.sin(ang) * rad], [0.3, ang, 0.35], [1.1, 0.55, 0.8]);
    }
  } else {
    const petals = /sunflower/.test(p) ? 14 : 10;
    for (let i = 0; i < petals; i++) {
      const ang = (i / petals) * Math.PI * 2;
      put(g, sphereGeo(0.25, 16, 10), i % 2 ? petal : petalLight, [Math.cos(ang) * 0.37, headY, Math.sin(ang) * 0.37], [0, -ang, 0], [1.15, 0.28, 0.56]);
    }
    put(g, sphereGeo(0.25, 20, 14), center, [0, headY + 0.06, 0], [0, 0, 0], [1, 0.6, 1]);
    if (r() > 0.4) put(g, sphereGeo(0.11, 12, 9), center, [0.04, headY + 0.16, 0.03]);
  }
  return g;
};

/* ------------------------------------------------------------------ */
/* Sea life: fish, shark, whale, dolphin, octopus                      */
/* ------------------------------------------------------------------ */
export const buildAquatic: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const [primary] = spec.colors;
  const r = rng(spec.seed);
  const dark = mat('#20222b', { rough: 0.3 });
  const white = mat('#ffffff', { rough: 0.35 });

  put(g, cylGeo(1.06, 1.15, 0.16, 40), mat(DARK_BASE, { rough: 0.5, metal: 0.35 }), [0, 0.08, 0]);
  put(g, cylGeo(0.98, 1.04, 0.08, 40), M('#2d9cc4', spec, { rough: 0.18, metal: 0.2, emit: '#0c5a78', emitI: 0.35 }), [0, 0.19, 0]);
  put(g, torusGeo(0.99, 0.03, 8, 48), M('#e9f7fb', spec, { rough: 0.5 }), [0, 0.235, 0], [Math.PI / 2, 0, 0]);

  if (/turtle/.test(p)) {
    const shell = M(primary, spec, { rough: 0.45, metal: 0.08 });
    const rim = M(tint(primary, 0.16), spec, { rough: 0.55 });
    const skin = M(isDark(primary) ? '#5aa868' : '#63ad6d', spec, { rough: 0.62 });
    put(g, sphereGeo(0.62, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), shell, [0, 0.84, 0], [0, 0, 0], [1.05, 0.78, 1.18]);
    put(g, sphereGeo(0.64, 26, 12), M('#f1e3b8', spec, { rough: 0.65 }), [0, 0.8, 0], [0, 0, 0], [1.03, 0.34, 1.15]);
    put(g, torusGeo(0.66, 0.055, 10, 36), rim, [0, 0.88, 0], [Math.PI / 2, 0, 0], [1, 1.16, 1]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      put(g, sphereGeo(0.15, 12, 8), rim, [Math.cos(a) * 0.34, 1.1, Math.sin(a) * 0.4], [0, 0, 0], [1, 0.35, 1.15]);
    }
    put(g, sphereGeo(0.17, 14, 10), rim, [0, 1.19, 0], [0, 0, 0], [1, 0.3, 1.1]);
    put(g, sphereGeo(0.26, 20, 14), skin, [0, 0.84, 0.78], [0, 0, 0], [0.95, 0.88, 1.15]);
    for (const sgn of [-1, 1]) {
      put(g, sphereGeo(0.055, 12, 9), dark, [sgn * 0.14, 0.92, 0.94]);
      put(g, sphereGeo(0.24, 14, 9), skin, [sgn * 0.68, 0.52, 0.34], [0.25, sgn * 0.3, sgn * -0.5], [1.15, 0.22, 0.62]);
      put(g, sphereGeo(0.18, 14, 9), skin, [sgn * 0.46, 0.42, -0.52], [0.1, sgn * -0.4, sgn * -0.35], [0.95, 0.2, 0.6]);
    }
    put(g, coneGeo(0.07, 0.22, 10), skin, [0, 0.74, -0.86], [-Math.PI / 2, 0, 0]);
    return g;
  }

  if (/jellyfish/.test(p)) {
    const bell = M(primary, spec, { rough: 0.3, opacity: 0.86, double: true });
    const inner = M(tint(primary, 0.2), spec, { rough: 0.35, emit: primary, emitI: 0.5 });
    const strand = M(tint(primary, 0.16), spec, { rough: 0.35 });
    put(g, sphereGeo(0.66, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), bell, [0, 1.42, 0], [0, 0, 0], [1, 0.95, 1]);
    put(g, sphereGeo(0.46, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), inner, [0, 1.4, 0], [0, 0, 0], [1, 0.7, 1]);
    put(g, torusGeo(0.65, 0.065, 10, 36), strand, [0, 1.44, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) {
      put(g, sphereGeo(0.1, 12, 9), inner, [Math.sin(i * 1.4) * 0.2, 1.5 + Math.cos(i) * 0.06, Math.cos(i * 1.4) * 0.2]);
    }
    for (let t = 0; t < 8; t++) {
      const a = (t / 8) * Math.PI * 2;
      for (let s = 0; s < 6; s++) {
        const rad = 0.52 - s * 0.03;
        put(g, sphereGeo(0.07 - s * 0.008, 10, 8), t % 2 ? bell : strand, [Math.cos(a) * rad + Math.sin(s + t) * 0.05, 1.38 - s * 0.2, Math.sin(a) * rad], [0, 0, 0], [1, 1.5, 1]);
      }
    }
    return g;
  }

  if (/crab/.test(p)) {
    const shellM = M(primary, spec, { rough: 0.4, metal: 0.08 });
    const legM = M(tint(primary, -0.08), spec, { rough: 0.45 });
    put(g, sphereGeo(0.72, 28, 18), shellM, [0, 1.0, 0], [0, 0, 0], [1.15, 0.56, 0.86]);
    put(g, sphereGeo(0.46, 22, 14), M(tint(primary, 0.2), spec, { rough: 0.5 }), [0, 0.86, 0.26], [0, 0, 0], [1.05, 0.45, 0.72]);
    for (const sgn of [-1, 1]) {
      put(g, cylGeo(0.04, 0.04, 0.26, 8), legM, [sgn * 0.3, 1.38, 0.3]);
      put(g, sphereGeo(0.13, 16, 12), white, [sgn * 0.3, 1.55, 0.32]);
      put(g, sphereGeo(0.065, 12, 9), dark, [sgn * 0.3, 1.56, 0.42]);
      put(g, sphereGeo(0.15, 14, 10), legM, [sgn * 0.78, 0.95, 0.36], [0, 0, 0], [1.2, 0.8, 1]);
      put(g, sphereGeo(0.32, 20, 14), shellM, [sgn * 1.02, 1.08, 0.52], [0, sgn * -0.3, sgn * -0.35], [1.15, 0.68, 0.78]);
      put(g, coneGeo(0.14, 0.34, 12), shellM, [sgn * 0.92, 1.16, 0.78], [0.35, 0, sgn * 0.35], [1, 1, 0.55]);
      for (let l = 0; l < 3; l++) {
        put(g, cylGeo(0.05, 0.04, 0.52, 8), legM, [sgn * (0.7 + l * 0.06), 0.82, -0.18 + l * 0.2], [0.3, 0, sgn * -1.05]);
      }
    }
    put(g, torusGeo(0.12, 0.025, 6, 12, Math.PI * 0.8), dark, [-0.055, 1.0, 0.67], [0.1, 0, Math.PI * 0.62]);
    put(g, torusGeo(0.12, 0.025, 6, 12, Math.PI * 0.8), dark, [0.055, 1.0, 0.67], [0.1, 0, Math.PI * 0.02]);
    return g;
  }

  if (/octopus/.test(p)) {
    const body = M(primary, spec, { rough: 0.5 });
    const light = M(tint(primary, 0.12), spec, { rough: 0.5 });
    put(g, sphereGeo(0.62, 28, 20), body, [0, 1.42, 0], [0, 0, 0], [1, 1.08, 1]);
    for (const sgn of [-1, 1]) {
      put(g, sphereGeo(0.11, 14, 10), white, [sgn * 0.24, 1.5, 0.52]);
      put(g, sphereGeo(0.06, 10, 8), dark, [sgn * 0.24, 1.5, 0.6]);
    }
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      for (let s = 0; s < 5; s++) {
        const rad = 0.4 + s * 0.16;
        const y = 0.94 - s * 0.1 + Math.sin(s * 1.2 + t) * 0.04;
        put(g, sphereGeo(0.15 - s * 0.02, 12, 9), s % 2 ? body : light, [Math.cos(ang) * rad, y, Math.sin(ang) * rad], [0, 0, 0], [1, 0.8, 1]);
      }
    }
    return g;
  }

  const whale = /whale|orca/.test(p);
  const shark = /shark/.test(p);
  const dolphin = /dolphin/.test(p);
  const orca = /orca/.test(p);
  const bodyColor = orca ? '#23262f' : primary;
  const body = M(bodyColor, spec, { rough: shark ? 0.42 : 0.48 });
  const belly = M(whale || dolphin || orca ? '#eef4f8' : tint(primary, 0.22), spec, { rough: 0.55 });
  const fin = M(tint(bodyColor, shark ? -0.06 : -0.1), spec, { rough: 0.5 });
  const y = whale ? 1.12 : 1.02;
  const sx = whale ? 1.5 : 1.3;
  const sy = whale ? 0.95 : 0.84;
  const sz = whale ? 0.86 : 0.74;
  put(g, sphereGeo(0.62, 30, 22), body, [0, y, 0], [0, 0, 0], [sx, sy, sz]);
  put(g, sphereGeo(0.56, 26, 18), belly, [0, y - 0.12, 0.06], [0, 0, 0], [sx * 0.84, sy * 0.72, sz * 0.86]);

  const tail = new THREE.Group();
  tail.position.set(0, y, -sz * 0.62 - 0.12);
  put(tail, coneGeo(0.34, 0.6, 14), fin, [0, 0, -0.12], [-Math.PI / 2, 0, 0], [1.15, 1, 0.55]);
  if (whale || dolphin || orca) {
    for (const sgn of [-1, 1]) {
      put(tail, sphereGeo(0.26, 14, 10), fin, [sgn * 0.3, 0.02, -0.46], [0, 0, sgn * 0.3], [1.1, 0.22, 0.72]);
    }
  } else {
    for (const sgn of [-1, 1]) {
      put(tail, coneGeo(0.22, 0.46, 12), fin, [sgn * 0.26, 0.2, -0.4], [0.35, 0, sgn * -0.85], [1, 1, 0.35]);
    }
  }
  g.add(tail);

  put(g, coneGeo(0.24, 0.54, 4), fin, [0, y + 0.48, -0.08], [-0.32, Math.PI / 4, 0], [1, 1, 0.32]);
  for (const sgn of [-1, 1]) {
    put(g, sphereGeo(0.22, 14, 10), fin, [sgn * 0.62, y - 0.22, 0.16], [0.2, 0, sgn * 0.55], [1.25, 0.22, 0.62]);
    put(g, sphereGeo(0.1, 16, 12), white, [sgn * 0.3, y + 0.1, 0.36]);
    put(g, sphereGeo(0.055, 12, 9), dark, [sgn * 0.31, y + 0.1, 0.4]);
  }
  if (shark) {
    put(g, rboxGeo(0.42, 0.05, 0.1, 0.02), dark, [-0.09, y - 0.1, 0.42]);
    put(g, rboxGeo(0.42, 0.05, 0.1, 0.02), dark, [0.06, y - 0.1, 0.42]);
  } else if (whale) {
    put(g, cylGeo(0.06, 0.09, 0.34, 10), M('#dff4ff', spec, { rough: 0.25 }), [0, y + 0.62, 0.02]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      put(g, sphereGeo(0.07 + r() * 0.05, 10, 8), M('#dff4ff', spec, { rough: 0.25 }), [Math.cos(a) * (0.1 + r() * 0.16), y + 0.82 + r() * 0.3, Math.sin(a) * (0.1 + r() * 0.16)]);
    }
  } else {
    put(g, torusGeo(0.08, 0.025, 8, 16, Math.PI), M(tint(bodyColor, -0.2), spec, { rough: 0.5 }), [0, y - 0.14, 0.43], [0.2, 0, Math.PI]);
  }
  for (let i = 0; i < 4; i++) {
    put(g, sphereGeo(0.05 + r() * 0.04, 12, 9), M('#dff4ff', spec, { rough: 0.12, opacity: 0.7, double: true }), [-0.7 + r() * 1.4, 1.5 + r() * 0.9, 0.4 + r() * 0.3]);
  }
  return g;
};

/* ------------------------------------------------------------------ */
/* Everyday objects: snowman, lamp, laptop, mug, gift, fruit, heart,   */
/* book, chair, table                                                  */
/* ------------------------------------------------------------------ */
export const buildObject: Builder = (spec) => {
  const g = new THREE.Group();
  const p = spec.prompt.toLowerCase();
  const [primary, , accent] = spec.colors;
  const dark = mat('#22242c', { rough: 0.42, metal: 0.25 });
  const metal = M('#c9d3e0', spec, { rough: 0.25, metal: 0.85 });

  addPlinth(g, spec, 0.95);

  if (/\b(ball|basketball|football|soccer|baseball|tennis|volleyball)\b/.test(p)) {
    const basketball = /basketball/.test(p);
    const soccer = /soccer/.test(p);
    const baseball = /baseball/.test(p);
    const tennis = /tennis/.test(p);
    const baseColor = basketball ? '#e8792e' : soccer || baseball || tennis ? '#f6f3e8' : primary;
    const seamColor = basketball ? '#2a2420' : tennis ? '#d7f24a' : '#d6453c';
    const ball = M(baseColor, spec, { rough: 0.5, metal: 0.04, env: 1.0 });
    const seam = M(seamColor, spec, { rough: 0.5 });
    const R = 0.78;
    const cy = 0.98;
    put(g, sphereGeo(R, 32, 24), ball, [0, cy, 0]);
    if (basketball) {
      put(g, torusGeo(R, 0.022, 8, 44), seam, [0, cy, 0]);
      put(g, torusGeo(R, 0.022, 8, 44), seam, [0, cy, 0], [Math.PI / 2, 0, 0]);
      put(g, torusGeo(R, 0.022, 8, 44), seam, [0, cy, 0], [0, 0, Math.PI / 2]);
      put(g, torusGeo(R, 0.022, 8, 44), seam, [0, cy, 0], [0, Math.PI / 2, Math.PI / 2]);
    } else if (soccer) {
      const dirs: [number, number, number][] = [[0, 1, 0], [0.9, 0.35, 0.25], [-0.9, 0.35, 0.25], [0.35, 0.35, -0.88], [-0.35, 0.35, -0.88], [0.55, -0.75, 0.3], [-0.55, -0.75, -0.3]];
      for (const [dx, dy, dz] of dirs) {
        const len = Math.hypot(dx, dy, dz);
        put(g, sphereGeo(0.17, 12, 8), dark, [dx / len * R * 0.99, cy + dy / len * R * 0.99, dz / len * R * 0.99], [0, 0, 0], [1, 1.25, 0.28]);
      }
    } else if (baseball) {
      put(g, torusGeo(R * 0.94, 0.026, 8, 44), seam, [0, cy, 0], [0.4, 0, 0.7]);
      for (let i = 0; i < 5; i++) {
        put(g, torusGeo(0.05, 0.016, 6, 12, Math.PI), seam, [Math.sin(i * 1.2) * R * 0.62, cy + 0.28 + (i % 2) * 0.2, R * 0.66]);
      }
    } else if (tennis) {
      put(g, torusGeo(R * 0.96, 0.05, 10, 44), mat('#f8fbff', { rough: 0.7 }), [0.42, cy, 0], [0.3, 0, 1.0]);
      put(g, torusGeo(R * 0.96, 0.05, 10, 44), mat('#f8fbff', { rough: 0.7 }), [-0.42, cy, 0], [0.3, 0, -1.0]);
    } else {
      put(g, torusGeo(R, 0.03, 8, 44), seam, [0, cy, 0], [0.5, 0.3, 0]);
      put(g, torusGeo(R, 0.03, 8, 44), seam, [0, cy, 0], [-0.5, 0.3, 0.9]);
    }
    g.userData.spinParts = [];
    return g;
  }

  if (/snowman|snow man/.test(p)) {
    const snow = mat('#f6fbff', { rough: 0.78 });
    put(g, sphereGeo(0.68, 28, 20), snow, [0, 0.85, 0], [0, 0, 0], [1, 0.96, 1]);
    put(g, sphereGeo(0.5, 26, 18), snow, [0, 1.55, 0]);
    put(g, sphereGeo(0.37, 24, 16), snow, [0, 2.12, 0]);
    for (const sgn of [-1, 1]) {
      put(g, sphereGeo(0.055, 12, 9), dark, [sgn * 0.13, 2.22, 0.32]);
      put(g, sphereGeo(0.045, 12, 9), dark, [sgn * 0.03, 1.74, 0.47]);
      put(g, sphereGeo(0.045, 12, 9), dark, [sgn * 0.03, 1.6, 0.48]);
      put(g, cylGeo(0.028, 0.036, 0.6, 8), mat('#6b4a2f', { rough: 0.8 }), [sgn * 0.64, 1.72, 0.02], [0, 0, sgn * -1.05]);
    }
    put(g, coneGeo(0.085, 0.36, 12), M('#ef8a3a', spec, { rough: 0.5 }), [0, 2.14, 0.42], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.34, 0.34, 0.045, 28), dark, [0, 2.46, 0]);
    put(g, cylGeo(0.22, 0.24, 0.34, 28), dark, [0, 2.65, 0]);
    put(g, cylGeo(0.245, 0.245, 0.07, 28), M(accent, spec, { rough: 0.5 }), [0, 2.54, 0]);
    put(g, torusGeo(0.36, 0.085, 12, 30), M(primary, spec, { rough: 0.6 }), [0, 1.9, 0], [Math.PI / 2, 0, 0]);
    put(g, rboxGeo(0.16, 0.46, 0.09, 0.04), M(primary, spec, { rough: 0.6 }), [0.28, 1.62, 0.4], [0.1, 0, 0.14]);
    g.userData.spinParts = [];
    return g;
  }

  if (/lamp|lantern/.test(p)) {
    put(g, cylGeo(0.42, 0.5, 0.14, 32), metal, [0, 0.23, 0]);
    put(g, cylGeo(0.06, 0.09, 0.9, 16), metal, [0, 0.74, 0]);
    put(g, sphereGeo(0.26, 20, 14), M(accent, spec, { rough: 0.2, emit: accent, emitI: 1.8 }), [0, 1.26, 0]);
    put(g, cylGeo(0.4, 0.72, 0.62, 36, true), M(primary, spec, { rough: 0.55, double: true }), [0, 1.4, 0]);
    put(g, torusGeo(0.4, 0.025, 8, 36), metal, [0, 1.71, 0], [Math.PI / 2, 0, 0]);
    put(g, torusGeo(0.72, 0.025, 8, 40), metal, [0, 1.09, 0], [Math.PI / 2, 0, 0]);
    g.userData.spinParts = [];
    return g;
  }

  if (/laptop|computer|monitor|\bpc\b|keyboard/.test(p)) {
    const shell = M('#9aa4b6', spec, { rough: 0.3, metal: 0.7 });
    put(g, rboxGeo(1.5, 0.09, 1.0, 0.04), shell, [0, 0.36, 0.02]);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        put(g, rboxGeo(0.12, 0.025, 0.12, 0.012), dark, [-0.5 + col * 0.145, 0.412, -0.05 + row * 0.16]);
      }
    }
    put(g, rboxGeo(0.36, 0.022, 0.2, 0.012), mat('#7d8798', { rough: 0.4 }), [0, 0.41, 0.32]);
    const screen = new THREE.Group();
    screen.position.set(0, 0.4, -0.48);
    screen.rotation.x = -0.28;
    put(screen, rboxGeo(1.5, 0.95, 0.08, 0.04), shell, [0, 0.48, 0]);
    put(screen, rboxGeo(1.32, 0.76, 0.02, 0.02), M(primary, spec, { rough: 0.18, emit: primary, emitI: 0.9 }), [0, 0.48, 0.045]);
    put(screen, rboxGeo(0.5, 0.07, 0.012, 0.01), M(accent, spec, { rough: 0.3, emit: accent, emitI: 1.1 }), [-0.3, 0.7, 0.058]);
    put(screen, rboxGeo(0.85, 0.07, 0.012, 0.01), M(accent, spec, { rough: 0.3, emit: accent, emitI: 0.8 }), [-0.12, 0.5, 0.058]);
    put(screen, rboxGeo(0.55, 0.07, 0.012, 0.01), M(accent, spec, { rough: 0.3, emit: accent, emitI: 0.8 }), [-0.27, 0.34, 0.058]);
    g.add(screen);
    g.userData.spinParts = [];
    return g;
  }

  if (/mug|cup|coffee|tea/.test(p)) {
    const body = M(primary, spec, { rough: 0.4 });
    put(g, cylGeo(0.46, 0.48, 0.16, 32), mat('#e8ecf1', { rough: 0.35, metal: 0.1 }), [0, 0.24, 0]);
    put(g, cylGeo(0.5, 0.46, 0.92, 36), body, [0, 0.78, 0]);
    put(g, torusGeo(0.5, 0.045, 10, 36), M(tint(primary, 0.12), spec, { rough: 0.35 }), [0, 1.255, 0], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.44, 0.44, 0.03, 32), M('#4a2c1b', spec, { rough: 0.35 }), [0, 1.265, 0]);
    put(g, torusGeo(0.28, 0.075, 12, 26, Math.PI * 1.25), body, [0.56, 0.82, 0], [0, 0, -0.62]);
    put(g, rboxGeo(0.32, 0.32, 0.025, 0.01), M(accent, spec, { rough: 0.5 }), [0, 0.82, 0.475]);
    g.userData.spinParts = [];
    return g;
  }

  if (/gift|present/.test(p)) {
    const box = M(primary, spec, { rough: 0.5 });
    const ribbon = M(accent, spec, { rough: 0.32, metal: 0.35 });
    put(g, rboxGeo(1.1, 0.86, 1.1, 0.07), box, [0, 0.72, 0]);
    put(g, rboxGeo(1.2, 0.2, 1.2, 0.07), M(tint(primary, 0.08), spec, { rough: 0.46 }), [0, 1.22, 0]);
    put(g, rboxGeo(0.17, 1.0, 1.24, 0.03), ribbon, [0, 0.76, 0]);
    put(g, rboxGeo(1.24, 1.0, 0.17, 0.03), ribbon, [0, 0.76, 0]);
    for (const sgn of [-1, 1]) {
      put(g, torusGeo(0.17, 0.055, 10, 22), ribbon, [sgn * 0.2, 1.5, 0], [0, sgn * 0.4, sgn * 0.5]);
    }
    put(g, sphereGeo(0.13, 16, 12), ribbon, [0, 1.47, 0]);
    g.userData.spinParts = [];
    return g;
  }

  if (/apple|orange|pear|peach|lemon|cherry|strawberry|fruit/.test(p)) {
    const leafM = M('#4fa35b', spec, { rough: 0.6 });
    const stemM = mat('#6b4a2f', { rough: 0.8 });
    const hasColor = COLOR_WORDS.test(p) || /#[0-9a-f]{6}/.test(p);
    const natural = /apple/.test(p) ? '#e23b32'
      : /pear/.test(p) ? '#8cc152'
        : /lemon/.test(p) ? '#f7d33f'
          : /cherry/.test(p) ? '#c81e3a'
            : /strawberry/.test(p) ? '#e6323c'
              : /peach/.test(p) ? '#ffab7a' : '#ff9b3d';
    const fruitMat = M(hasColor ? primary : natural, spec, { rough: 0.34, metal: 0.06, env: 1.15 });
    if (/cherry/.test(p)) {
      for (const sgn of [-1, 1]) {
        put(g, sphereGeo(0.36, 24, 18), fruitMat, [sgn * 0.34, 0.86 + (sgn > 0 ? 0.06 : 0), 0]);
        put(g, cylGeo(0.025, 0.03, 0.72, 8), stemM, [sgn * 0.16, 1.38, 0], [0, 0, sgn * 0.5]);
      }
      put(g, sphereGeo(0.2, 16, 10), leafM, [0.34, 1.74, 0], [0, 0, -0.5], [1.3, 0.2, 0.6]);
      g.userData.spinParts = [];
      return g;
    }
    const tall = /pear/.test(p);
    put(g, sphereGeo(0.66, 28, 20), fruitMat, [0, 0.94, 0], [0, 0, 0], [1, tall ? 0.92 : 0.96, 1]);
    if (tall) put(g, sphereGeo(0.42, 24, 16), fruitMat, [0, 1.46, 0], [0, 0, 0], [1, 1.05, 1]);
    if (/lemon/.test(p)) {
      put(g, coneGeo(0.09, 0.2, 12), fruitMat, [0.68, 0.94, 0], [0, 0, -Math.PI / 2]);
      put(g, coneGeo(0.09, 0.2, 12), fruitMat, [-0.68, 0.94, 0], [0, 0, Math.PI / 2]);
    }
    put(g, cylGeo(0.035, 0.045, 0.3, 8), stemM, [0, tall ? 1.86 : 1.66, 0], [0.12, 0, 0.1]);
    put(g, sphereGeo(0.2, 16, 10), leafM, [0.22, tall ? 1.92 : 1.72, 0.04], [0, 0, -0.55], [1.25, 0.22, 0.62]);
    g.userData.spinParts = [];
    return g;
  }

  if (/heart|love/.test(p)) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.52);
    shape.bezierCurveTo(-0.7, -0.08, -0.78, 0.5, -0.36, 0.56);
    shape.bezierCurveTo(-0.14, 0.6, 0, 0.42, 0, 0.24);
    shape.bezierCurveTo(0, 0.42, 0.14, 0.6, 0.36, 0.56);
    shape.bezierCurveTo(0.78, 0.5, 0.7, -0.08, 0, -0.52);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 14 });
    geo.translate(0, 0, -0.14);
    put(g, geo, M(primary, spec, { rough: 0.24, metal: 0.18, emit: primary, emitI: 0.12 }), [0, 0.98, 0], [-0.18, 0, 0]);
    put(g, torusGeo(0.9, 0.03, 10, 48), M(accent, spec, { rough: 0.3, metal: 0.5 }), [0, 0.5, 0], [Math.PI / 2, 0, 0]);
    g.userData.spinParts = [];
    return g;
  }

  if (/book|notebook|journal|diary/.test(p)) {
    const cover = M(primary, spec, { rough: 0.5 });
    put(g, rboxGeo(0.92, 1.2, 0.1, 0.035), cover, [-0.05, 0.86, 0.14], [-0.12, 0.22, 0]);
    put(g, rboxGeo(0.86, 1.12, 0.18, 0.03), mat('#f4efe2', { rough: 0.75 }), [-0.02, 0.86, 0], [-0.12, 0.22, 0]);
    put(g, rboxGeo(0.92, 1.2, 0.1, 0.035), cover, [0.01, 0.86, -0.14], [-0.12, 0.22, 0]);
    put(g, rboxGeo(0.1, 1.2, 0.4, 0.04), M(tint(primary, -0.1), spec, { rough: 0.5 }), [0, 0.86, 0], [-0.12, 0.22, 0]);
    put(g, rboxGeo(0.07, 0.5, 0.02, 0.01), M(accent, spec, { rough: 0.4 }), [0.42, 0.66, 0.42], [-0.12, 0.22, 0]);
    g.userData.spinParts = [];
    return g;
  }

  if (/table|desk/.test(p)) {
    const wood = M(primary, spec, { rough: 0.55 });
    put(g, rboxGeo(1.5, 0.1, 0.92, 0.04), wood, [0, 0.98, 0]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        put(g, rboxGeo(0.1, 0.86, 0.1, 0.03), M(tint(primary, -0.12), spec, { rough: 0.6 }), [sx * 0.62, 0.47, sz * 0.32]);
      }
    }
    put(g, rboxGeo(0.5, 0.16, 0.04, 0.02), M(accent, spec, { rough: 0.4, metal: 0.35 }), [0, 0.86, 0.46]);
    put(g, sphereGeo(0.045, 12, 9), metal, [0, 0.86, 0.49]);
    g.userData.spinParts = [];
    return g;
  }

  // Chair (default)
  const seat = M(primary, spec, { rough: 0.52 });
  const leg = M(tint(primary, -0.16), spec, { rough: 0.55 });
  put(g, rboxGeo(0.92, 0.13, 0.9, 0.06), seat, [0, 0.82, 0]);
  put(g, rboxGeo(0.9, 0.9, 0.12, 0.06), seat, [0, 1.34, -0.4], [0.08, 0, 0]);
  put(g, rboxGeo(0.7, 0.5, 0.05, 0.025), M(accent, spec, { rough: 0.6 }), [0, 1.36, -0.32], [0.08, 0, 0]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.09, 0.62, 0.09, 0.03), leg, [sgn * 0.36, 0.48, -0.34]);
    put(g, rboxGeo(0.09, 0.86, 0.09, 0.03), leg, [sgn * 0.36, 0.6, 0.34]);
    put(g, rboxGeo(0.06, 0.06, 0.72, 0.025), leg, [sgn * 0.36, 0.42, 0]);
  }
  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Steam train                                                         */
/* ------------------------------------------------------------------ */
export const buildTrain: Builder = (spec) => {
  const g = new THREE.Group();
  const [primary, , accent] = spec.colors;
  const body = M(primary, spec, { rough: 0.42, metal: 0.25 });
  const bodyDark = M(tint(primary, -0.14), spec, { rough: 0.5, metal: 0.2 });
  const metal = M('#c9d3e0', spec, { rough: 0.28, metal: 0.85 });
  const glow = M(accent, spec, { rough: 0.3, emit: accent, emitI: 1.4 });
  const wheel = mat('#1d2026', { rough: 0.55, metal: 0.3 });

  addPlinth(g, spec, 1.0);
  put(g, rboxGeo(2.5, 0.1, 1.05, 0.04), mat('#3b3027', { rough: 0.8 }), [0, 0.22, 0]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(2.45, 0.07, 0.09, 0.025), metal, [0, 0.32, sgn * 0.3]);
  }
  for (let i = 0; i < 8; i++) {
    put(g, rboxGeo(0.14, 0.05, 0.82, 0.02), mat('#54453a', { rough: 0.85 }), [-1.05 + i * 0.3, 0.27, 0]);
  }
  for (const z of [0.52, -0.34]) {
    for (const x of [-0.55, 0.05, 0.62]) {
      put(g, cylGeo(0.22, 0.22, 0.12, 24), wheel, [x, 0.55, z], [Math.PI / 2, 0, 0]);
      put(g, cylGeo(0.09, 0.09, 0.14, 16), M(accent, spec, { rough: 0.35, metal: 0.5 }), [x, 0.55, z], [Math.PI / 2, 0, 0]);
    }
  }
  put(g, rboxGeo(1.9, 0.14, 0.72, 0.04), bodyDark, [0, 0.74, 0]);
  put(g, cylGeo(0.36, 0.36, 1.05, 28), body, [0, 1.0, 0.4], [Math.PI / 2, 0, 0]);
  put(g, cylGeo(0.37, 0.32, 0.18, 28), metal, [0, 1.0, 0.98], [Math.PI / 2, 0, 0]);
  put(g, sphereGeo(0.14, 16, 12), glow, [0, 1.0, 1.08]);
  for (const z of [0.15, 0.5]) {
    put(g, torusGeo(0.37, 0.03, 8, 28), M(accent, spec, { rough: 0.3, metal: 0.55 }), [0, 1.0, z], [Math.PI / 2, 0, 0]);
  }
  put(g, cylGeo(0.13, 0.16, 0.56, 18), bodyDark, [0, 1.52, 0.42]);
  put(g, cylGeo(0.19, 0.15, 0.14, 18), metal, [0, 1.83, 0.42]);
  put(g, sphereGeo(0.15, 16, 12), M(tint(primary, 0.14), spec, { rough: 0.4 }), [0, 1.42, 0.02]);
  put(g, rboxGeo(0.82, 0.82, 0.78, 0.06), body, [0, 1.28, -0.48]);
  put(g, rboxGeo(0.94, 0.1, 0.9, 0.04), M(tint(primary, -0.1), spec, { rough: 0.5 }), [0, 1.73, -0.48]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.04, 0.32, 0.32, 0.02), M('#bfe9ff', spec, { rough: 0.15, metal: 0.2, emit: accent, emitI: 0.5 }), [sgn * 0.42, 1.42, -0.42]);
  }
  put(g, rboxGeo(0.46, 0.32, 0.04, 0.02), glow, [0, 1.42, -0.88]);
  put(g, coneGeo(0.42, 0.32, 4), M(accent, spec, { rough: 0.35, metal: 0.5 }), [0, 0.62, 1.06], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 0.55]);
  for (let i = 0; i < 4; i++) {
    put(g, sphereGeo(0.16 + i * 0.05, 14, 10), mat('#f2f6fa', { rough: 0.85 }), [-0.15 + i * 0.14, 2.05 + i * 0.14, 0.36 - i * 0.12]);
  }
  g.userData.spinParts = [];
  return g;
};

/* ------------------------------------------------------------------ */
/* Propeller plane                                                     */
/* ------------------------------------------------------------------ */
export const buildPlane: Builder = (spec) => {
  const g = new THREE.Group();
  const [primary, secondary, accent] = spec.colors;
  const body = M(primary, spec, { rough: 0.34, metal: 0.35, env: 1.1 });
  const bodyDark = M(tint(primary, -0.14), spec, { rough: 0.4, metal: 0.3 });
  const metal = M('#c9d3e0', spec, { rough: 0.24, metal: 0.85 });
  const glass = M('#8fd4ff', spec, { rough: 0.08, metal: 0.25, emit: '#3c8fd6', emitI: 0.35, env: 1.4 });
  const glow = M(accent, spec, { rough: 0.3, emit: accent, emitI: 1.2 });
  const dark = mat('#22242c', { rough: 0.42, metal: 0.25 });

  addPlinth(g, spec, 1.0);
  const clouds: [number, number, number, number][] = [
    [-0.55, 1.02, 0.15, 0.34], [0.5, 0.86, -0.2, 0.3], [-0.12, 0.86, -0.4, 0.28],
  ];
  for (const [x, y, z, s] of clouds) {
    put(g, sphereGeo(s, 18, 12), mat('#eef5fb', { rough: 0.85 }), [x, y, z], [0, 0, 0], [1.4, 0.62, 1]);
  }
  put(g, capsuleGeo(0.3, 1.35, 8, 18), body, [0, 1.32, 0.02], [Math.PI / 2, 0, 0]);
  put(g, coneGeo(0.3, 0.46, 20), bodyDark, [0, 1.32, 1.02], [Math.PI / 2, 0, 0]);
  put(g, sphereGeo(0.2, 18, 14), glass, [0, 1.5, 0.34], [0, 0, 0], [1.05, 0.72, 1.6]);
  put(g, rboxGeo(0.34, 0.06, 1.7, 0.025), M(accent, spec, { rough: 0.35, metal: 0.3 }), [0, 1.18, 0.02]);
  put(g, rboxGeo(2.8, 0.08, 0.62, 0.04), body, [0, 1.3, 0.12], [0, 0, 0.045]);
  for (const sgn of [-1, 1]) {
    put(g, rboxGeo(0.18, 0.09, 0.64, 0.03), M(accent, spec, { rough: 0.35, metal: 0.3 }), [sgn * 1.36, 1.36, 0.12], [0, 0, 0.045]);
    put(g, cylGeo(0.17, 0.19, 0.56, 20), metal, [sgn * 0.72, 1.16, 0.16], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.12, 0.14, 0.08, 18), glow, [sgn * 0.72, 1.16, 0.46], [Math.PI / 2, 0, 0]);
    put(g, cylGeo(0.12, 0.14, 0.08, 18), dark, [sgn * 0.72, 1.16, 0.46], [Math.PI / 2, 0, 0], [0.62, 1, 0.62]);
  }
  put(g, rboxGeo(0.08, 0.62, 0.5, 0.035), bodyDark, [0, 1.62, -0.78], [0.22, 0, 0]);
  put(g, rboxGeo(0.08, 0.5, 0.34, 0.03), M(accent, spec, { rough: 0.35, metal: 0.3 }), [0, 1.87, -0.9], [0.22, 0, 0]);
  put(g, rboxGeo(1.22, 0.07, 0.36, 0.035), body, [0, 1.32, -0.82]);
  const prop = new THREE.Group();
  prop.position.set(0, 1.32, 1.28);
  put(prop, sphereGeo(0.09, 12, 10), metal, [0, 0, 0]);
  put(prop, rboxGeo(0.1, 0.9, 0.05, 0.02), M(secondary, spec, { rough: 0.35, metal: 0.3 }), [0, 0, 0], [0, 0, 0.3]);
  put(prop, rboxGeo(0.1, 0.9, 0.05, 0.02), M(secondary, spec, { rough: 0.35, metal: 0.3 }), [0, 0, 0], [0, 0, 0.3 + Math.PI / 2]);
  g.add(prop);
  g.userData.spinParts = [{ object: prop, axis: 'z', speed: 1.8 }];
  return g;
};

export const objectBuilders: Record<string, Builder> = {
  food: buildFood,
  plant: buildPlant,
  aquatic: buildAquatic,
  object: buildObject,
  train: buildTrain,
  plane: buildPlane,
};
