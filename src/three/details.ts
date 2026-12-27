import * as THREE from 'three';
import type { ModelSpec } from '../types';
import { M, put, bone, rng, tint, sphereGeo, rboxGeo, coneGeo, torusGeo, octaGeo } from './core';

interface SpinPart {
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Prompt-driven signature ornament layer.
 * Runs after the family builder and before normalisation, so every ornament
 * scales with the model. Keyword ornaments react to the prompt; the seeded
 * motes give every generated model a little extra life. Detail level comes
 * from the chosen engine (flagship = high, balanced = medium, low = low).
 */
export function applySignatureDetails(inner: THREE.Group, spec: ModelSpec): void {
  const p = spec.prompt.toLowerCase();
  const detail = spec.detail ?? 'high';
  const r = rng((spec.seed ^ 0x9e3779b9) >>> 0);
  const [primary, , accent] = spec.colors;
  const test = (re: RegExp) => re.test(p);
  const family = spec.family;

  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const H = Math.max(size.y, 0.6);
  const W = Math.max(size.x, size.z, 0.6);
  const baseY = box.min.y;

  const spin: SpinPart[] = [];
  const glow = M(accent, spec, { rough: 0.2, metal: 0.15, emit: accent, emitI: 1.9 });
  const gold = M('#f4c95c', spec, { rough: 0.26, metal: 0.85 });

  const addOrbit = (
    items: { pos: [number, number, number]; size: number; mat: THREE.Material; shape: 'octa' | 'sphere' }[],
    speed: number,
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(center.x, 0, center.z);
    for (const o of items) {
      put(
        pivot,
        o.shape === 'octa' ? octaGeo(o.size, 0) : sphereGeo(o.size, 8, 6),
        o.mat,
        o.pos,
        [r(), r() * 3, r()],
        o.shape === 'octa' ? [1, 1.6, 1] : 1,
      );
    }
    inner.add(pivot);
    spin.push({ object: pivot, axis: 'y', speed });
  };

  // Royal crown on top
  if (family !== 'character' && test(/\b(crown|king|queen|royal|regal|emperor|empress|prince|princess|monarch|throne)\b/)) {
    const cr = clamp(W * 0.15, 0.13, 0.32);
    const crown = new THREE.Group();
    crown.position.set(center.x, box.max.y + cr * 0.45, center.z);
    put(crown, torusGeo(cr, cr * 0.16, 10, 28), gold, [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      put(crown, coneGeo(cr * 0.19, cr * 0.95, 8), gold, [Math.cos(ang) * cr, cr * 0.5, Math.sin(ang) * cr]);
      put(crown, sphereGeo(cr * 0.09, 8, 6), glow, [Math.cos(ang) * cr, cr * 1.02, Math.sin(ang) * cr]);
    }
    put(crown, octaGeo(cr * 0.28, 0), glow, [0, cr * 0.18, cr * 1.0], [0, 0, 0], [1, 1.25, 0.5]);
    inner.add(crown);
  }

  // Floating halo
  if (test(/\b(halo|angel|angelic|holy|divine|celestial|saint|sacred|seraph)\b/)) {
    const hr = clamp(W * 0.17, 0.15, 0.4);
    const halo = new THREE.Group();
    halo.position.set(center.x, box.max.y + H * 0.15, center.z);
    halo.rotation.x = Math.PI / 2 - 0.18;
    put(halo, torusGeo(hr, hr * 0.075, 10, 48), gold, [0, 0, 0]);
    put(halo, torusGeo(hr * 0.82, hr * 0.03, 8, 40), glow, [0, 0, 0]);
    inner.add(halo);
  }

  // Feathered wings on the back
  if (test(/\b(wing|winged|wings|fairy|valkyrie|seraph|pegasus)\b/)) {
    const S = clamp(H * 0.24, 0.34, 0.78);
    const feather = M(tint(primary, 0.18), spec, { rough: 0.5, metal: 0.05 });
    for (const sgn of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(center.x + sgn * W * 0.1, center.y + H * 0.14, center.z - size.z * 0.32);
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Group();
        f.rotation.z = sgn * -(0.42 + i * 0.27);
        f.position.set(sgn * i * W * 0.02, 0, i * -size.z * 0.012);
        const len = (0.95 - i * 0.13) * S;
        put(f, rboxGeo(0.14 * S, len, 0.045 * S, 0.05 * S), i === 4 ? gold : feather, [0, len * 0.5, 0]);
        put(f, octaGeo(0.05 * S, 0), glow, [0, len * 0.98, 0.015]);
        wing.add(f);
      }
      inner.add(wing);
    }
  }

  // Curved horns for demonic or horned prompts
  if (family !== 'dragon' && test(/\b(horn|horns|horned|demon|devil|fiend|tiefling|oni)\b/)) {
    const S = clamp(W * 0.13, 0.22, 0.44);
    const hornMat = M(tint(spec.colors[1], 0.05), spec, { rough: 0.36, metal: 0.3 });
    for (const sgn of [-1, 1]) {
      const x0 = center.x + sgn * W * 0.13;
      const y0 = box.max.y - H * 0.04;
      const z0 = center.z;
      bone(inner, [x0, y0, z0], [x0 + sgn * S * 0.25, y0 + S * 0.62, z0 - size.z * 0.02], 0.12 * S, hornMat, 8);
      bone(inner,
        [x0 + sgn * S * 0.25, y0 + S * 0.62, z0 - size.z * 0.02],
        [x0 + sgn * S * 0.55, y0 + S * 1.05, z0 + size.z * 0.04], 0.07 * S, hornMat, 8);
      put(inner, coneGeo(0.07 * S, 0.24 * S, 8), gold,
        [x0 + sgn * S * 0.6, y0 + S * 1.14, z0 + size.z * 0.04], [0, 0, sgn * -0.35]);
    }
  }

  // Orbiting rune shards for magical prompts
  if (test(/\b(magic|mystic|arcane|cosmic|galaxy|star|stars|astral|rune|runes|runic|spell|enchanted|enchant|wizard|witch|sorcer|warlock)\b/)) {
    const rad = Math.max(W * 0.62, H * 0.3) + 0.08;
    const count = detail === 'low' ? 3 : 5;
    const items = Array.from({ length: count }, (_, i) => {
      const ang = (i / count) * Math.PI * 2 + 0.4;
      return {
        pos: [Math.cos(ang) * rad, center.y + H * (0.18 + (i % 3) * 0.14), Math.sin(ang) * rad] as [number, number, number],
        size: 0.05 + r() * 0.035,
        mat: i % 2 ? glow : gold,
        shape: 'octa' as const,
      };
    });
    addOrbit(items, 0.42);
  }

  // Ice shards around the base for frost prompts
  if (test(/\b(snow|snowy|frost|frosty|ice|icy|winter|frozen|glacier|blizzard|arctic)\b/)) {
    const ice = M('#bfefff', spec, { rough: 0.14, metal: 0.2, emit: '#5cc8ff', emitI: 0.7, opacity: 0.92, flat: true });
    const rx = Math.max(size.x * 0.44, 0.42);
    const rz = Math.max(size.z * 0.44, 0.42);
    const count = detail === 'low' ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + r() * 0.4;
      const h = H * (0.13 + r() * 0.1);
      put(inner, octaGeo(0.075 + r() * 0.045, 0), i % 3 === 0 ? gold : ice,
        [center.x + Math.cos(ang) * rx, baseY + h * 0.5, center.z + Math.sin(ang) * rz],
        [(r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.5], [1, 2.3 + r() * 0.6, 1]);
    }
  }

  // Garden mushrooms and flowers around the base for forest prompts
  if (!['mushroom', 'tree', 'character', 'ship'].includes(family)
    && test(/\b(forest|moss|mossy|grove|nature|leaf|leaves|garden|flower|flowers|bloom|blossom|spring|meadow|verdant)\b/)) {
    const rx = Math.max(size.x * 0.46, 0.45);
    const rz = Math.max(size.z * 0.46, 0.45);
    const stem = M('#f3e6c8', spec, { rough: 0.74 });
    const capCols = [spec.colors[0], accent, '#ff9fb5'];
    for (let i = 0; i < 4; i++) {
      const ang = r() * Math.PI * 2;
      const s = 0.6 + r() * 0.5;
      const x = center.x + Math.cos(ang) * rx;
      const z = center.z + Math.sin(ang) * rz;
      put(inner, coneGeo(0.05, 0.2 * s, 8), stem, [x, baseY + 0.1 * s, z]);
      put(inner, sphereGeo(0.12 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        M(capCols[i % 3], spec, { rough: 0.5 }), [x, baseY + 0.2 * s, z], [0, 0, 0], [1, 0.72, 1]);
    }
    for (let i = 0; i < 4; i++) {
      const ang = r() * Math.PI * 2;
      const s = 0.5 + r() * 0.4;
      const x = center.x + Math.cos(ang) * rx * 0.92;
      const z = center.z + Math.sin(ang) * rz * 0.92;
      put(inner, coneGeo(0.018, 0.22 * s, 6), M('#5d9550', spec, { rough: 0.88 }), [x, baseY + 0.11 * s, z]);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        put(inner, sphereGeo(0.045 * s, 8, 6), M(i % 2 ? '#ffe27a' : accent, spec, { rough: 0.5 }),
          [x + Math.cos(a) * 0.055 * s, baseY + 0.23 * s, z + Math.sin(a) * 0.055 * s]);
      }
    }
  }

  // Crystal cluster around the base for gem prompts
  if (family !== 'relic' && test(/\b(crystal|crystals|gem|gems|diamond|jewel|jewels|emerald|ruby|sapphire|amethyst|quartz)\b/)) {
    const gem = M(primary, spec, { rough: 0.14, metal: 0.2, emit: primary, emitI: 0.45, opacity: 0.92, flat: true });
    const gemLight = M(tint(primary, 0.16), spec, { rough: 0.12, metal: 0.2, emit: accent, emitI: 0.5, opacity: 0.9, flat: true });
    const rx = Math.max(size.x * 0.42, 0.42);
    const rz = Math.max(size.z * 0.42, 0.42);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + r() * 0.5;
      const h = H * (0.1 + r() * 0.08);
      put(inner, octaGeo(0.085 + r() * 0.05, 0), i % 2 ? gem : gemLight,
        [center.x + Math.cos(ang) * rx, baseY + h * 0.5, center.z + Math.sin(ang) * rz],
        [(r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5], [1, 2.0 + r() * 0.8, 1]);
    }
  }

  // Rising embers for fire prompts
  if (family !== 'dragon' && test(/\b(fire|flame|flames|flaming|ember|embers|molten|lava|volcano|inferno|blaze|phoenix|burning)\b/)) {
    const emberMat = M('#ffb347', spec, { rough: 0.2, emit: '#ff7a1f', emitI: 2.4 });
    const emberGold = M('#ffe27a', spec, { rough: 0.2, emit: '#ffb02e', emitI: 2.2 });
    const rad = Math.max(W * 0.58, 0.45);
    const count = detail === 'low' ? 4 : 8;
    const items = Array.from({ length: count }, (_, i) => {
      const ang = (i / count) * Math.PI * 2 + r() * 0.5;
      const rr = rad * (0.85 + r() * 0.25);
      return {
        pos: [Math.cos(ang) * rr, baseY + H * (0.14 + r() * 0.72), Math.sin(ang) * rr] as [number, number, number],
        size: 0.032 + r() * 0.032,
        mat: i % 2 ? emberMat : emberGold,
        shape: 'sphere' as const,
      };
    });
    addOrbit(items, 0.5);
  }

  // Crackling sparks for storm prompts
  if (test(/\b(storm|stormy|thunder|lightning|electric|volt|tempest|charged)\b/)) {
    const spark = M('#bfe9ff', spec, { rough: 0.16, emit: '#66d4ff', emitI: 2.6 });
    const rad = Math.max(W * 0.6, 0.45);
    const items = Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      return {
        pos: [Math.cos(ang) * rad, center.y + H * (0.15 + (i % 3) * 0.2), Math.sin(ang) * rad] as [number, number, number],
        size: 0.04 + r() * 0.02,
        mat: spark,
        shape: 'octa' as const,
      };
    });
    addOrbit(items, 0.7);
  }

  // Tidal ring for ocean prompts
  if (family !== 'ship' && test(/\b(ocean|wave|waves|water|sea|lagoon|tide|mermaid|aquatic)\b/)) {
    const aqua = M('#49c8e8', spec, { rough: 0.18, metal: 0.1, emit: '#1b8fb8', emitI: 0.55, opacity: 0.85 });
    const rr = Math.max(W * 0.56, 0.5);
    put(inner, torusGeo(rr, Math.max(W * 0.018, 0.025), 8, 56), aqua,
      [center.x, baseY + H * 0.035, center.z], [Math.PI / 2, 0, 0], [1, size.z / Math.max(size.x, 0.01), 1]);
  }

  // Neon light rings for cyber prompts
  if (test(/\b(neon|cyber|cyberpunk|hologram|holographic|futuristic|plasma|synthwave|laser)\b/)) {
    const neon = M(accent, spec, { rough: 0.15, emit: accent, emitI: 2.3 });
    const rr = Math.max(W * 0.56, 0.5);
    const ratio = size.z / Math.max(size.x, 0.01);
    put(inner, torusGeo(rr, Math.max(W * 0.014, 0.02), 8, 56), neon,
      [center.x, baseY + H * 0.05, center.z], [Math.PI / 2, 0, 0], [1, ratio, 1]);
    put(inner, torusGeo(rr * 0.74, Math.max(W * 0.009, 0.014), 8, 48), neon,
      [center.x, baseY + H * 0.28, center.z], [Math.PI / 2, 0, 0.08], [1, ratio, 1]);
  }

  // Seeded sparkle motes orbit every generated model (count follows engine detail)
  const moteCount = detail === 'high' ? 6 : detail === 'medium' ? 4 : detail === 'low' ? 0 : 3;
  if (moteCount > 0) {
    const rad = Math.max(W * 0.56, H * 0.28, 0.5) + 0.06;
    const size0 = clamp(H * 0.032, 0.026, 0.062);
    const items = Array.from({ length: moteCount }, (_, i) => {
      const ang = (i / moteCount) * Math.PI * 2 + r() * 0.7;
      const rr = rad * (0.9 + r() * 0.28);
      return {
        pos: [Math.cos(ang) * rr, baseY + H * (0.22 + r() * 0.66), Math.sin(ang) * rr] as [number, number, number],
        size: size0 * (0.72 + r() * 0.6),
        mat: i % 3 === 0 ? gold : glow,
        shape: i % 2 === 0 ? 'octa' as const : 'sphere' as const,
      };
    });
    addOrbit(items, 0.3);
  }

  if (spin.length > 0) {
    const existing = (inner.userData.spinParts as SpinPart[] | undefined) ?? [];
    inner.userData.spinParts = [...existing, ...spin];
  }
}
