import * as THREE from 'three';
import type { ModelSpec, RigArchetype } from '../types';
import { put, rboxGeo, sphereGeo, cylGeo, coneGeo, torusGeo, octaGeo } from './core';

export interface RigMaterials {
  armor: THREE.Material;
  armorDark: THREE.Material;
  armorLight: THREE.Material;
  cloth: THREE.Material;
  clothDark: THREE.Material;
  clothLight: THREE.Material;
  clothDouble: THREE.Material;
  accent: THREE.Material;
  glow: THREE.Material;
  gold: THREE.Material;
  steel: THREE.Material;
  darkSteel: THREE.Material;
  leather: THREE.Material;
  leatherLight: THREE.Material;
  skin: THREE.Material;
  skinShade: THREE.Material;
  hair: THREE.Material;
  eyeDark: THREE.Material;
  eyeLight: THREE.Material;
  pink: THREE.Material;
  white: THREE.Material;
  darkSole: THREE.Material;
  mouth: THREE.Material;
  wood: THREE.Material;
}

export interface RigKit {
  spec: ModelSpec;
  kind: RigArchetype;
  p: string;
  isSanta: boolean;
  bones: Record<string, THREE.Bone>;
  mats: RigMaterials;
}

/** Cloth cape attached to the Cape bone, so every clip can sway it. */
export function addCape(kit: RigKit, material: THREE.Material, halfWidth: number, length: number): void {
  const shape = new THREE.Shape();
  shape.moveTo(-halfWidth, 0);
  shape.lineTo(halfWidth, 0);
  shape.quadraticCurveTo(halfWidth * 1.28, -length * 0.5, halfWidth * 1.18, -length);
  shape.quadraticCurveTo(halfWidth * 0.45, -length * 1.07, 0, -length * 1.02);
  shape.quadraticCurveTo(-halfWidth * 0.45, -length * 1.07, -halfWidth * 1.18, -length);
  shape.quadraticCurveTo(-halfWidth * 1.28, -length * 0.5, -halfWidth, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10,
  });
  geo.translate(0, 0, -0.0225);
  put(kit.bones.Cape, geo, material, [0, 0, 0], [0.02, 0, 0]);
}

/** Chibi face parts, drawn on the Head bone around the skull center. */
export function addFace(kit: RigKit, opts: { mouth?: boolean } = {}): void {
  const Head = kit.bones.Head;
  const { skin, skinShade, eyeDark, eyeLight, pink, mouth } = kit.mats;
  put(Head, sphereGeo(0.33, 32, 24), skin, [0, 0.29, 0.02], [0, 0, 0], [1, 0.97, 0.95]);
  for (const sx of [-1, 1]) {
    put(Head, sphereGeo(0.075, 16, 12), skin, [sx * 0.325, 0.28, 0.01], [0, 0, 0], [0.55, 1.0, 0.78]);
    put(Head, sphereGeo(0.063, 18, 14), eyeDark, [sx * 0.118, 0.305, 0.314], [0, 0, 0], [0.82, 1.14, 0.5]);
    put(Head, sphereGeo(0.02, 10, 8), eyeLight, [sx * 0.118 + 0.022, 0.335, 0.347]);
    put(Head, sphereGeo(0.011, 8, 8), eyeLight, [sx * 0.118 - 0.02, 0.282, 0.342]);
    put(Head, sphereGeo(0.062, 14, 10), pink, [sx * 0.215, 0.228, 0.258], [0, sx * 0.55, 0], [1, 0.62, 0.3]);
  }
  put(Head, sphereGeo(0.03, 12, 10), skinShade, [0, 0.25, 0.342]);
  if (opts.mouth !== false) {
    put(Head, torusGeo(0.052, 0.013, 6, 18, Math.PI), mouth, [0, 0.2, 0.322], [0.2, 0, Math.PI]);
  }
}

export function addBrows(kit: RigKit, thick = 0.032, tilt = 0.08): void {
  const { hair } = kit.mats;
  for (const sx of [-1, 1]) {
    put(kit.bones.Head, rboxGeo(0.105, thick, 0.04, 0.018), hair, [sx * 0.12, 0.405, 0.3], [0.12, 0, -sx * tilt]);
  }
}

export function addFringe(kit: RigKit): void {
  const { hair } = kit.mats;
  const Head = kit.bones.Head;
  const tufts: [number, number, number, number][] = [
    [-0.19, 0.41, 0.245, 0.115], [-0.04, 0.455, 0.25, 0.13], [0.12, 0.43, 0.25, 0.125], [0.25, 0.37, 0.21, 0.1],
  ];
  tufts.forEach(([x, y, z, r], i) => {
    put(Head, sphereGeo(r, 16, 12), hair, [x, y, z], [0, 0, (i - 1.5) * 0.12], [1.1, 0.72, 0.8]);
  });
  for (const sx of [-1, 1]) {
    put(Head, sphereGeo(0.12, 16, 12), hair, [sx * 0.3, 0.3, 0.05], [0, 0, 0], [0.55, 1.15, 0.85]);
  }
}

/** Long sword held upright in the right fist. */
export function buildSword(kit: RigKit): void {
  const { steel, gold, glow, accent, leather } = kit.mats;
  const g = new THREE.Group();
  g.position.set(0.02, -0.06, 0.06);
  g.rotation.set(0, 0, -0.08);
  kit.bones.HandR.add(g);
  put(g, cylGeo(0.036, 0.04, 0.28, 12), leather, [0, 0, 0]);
  put(g, sphereGeo(0.06, 14, 10), gold, [0, -0.17, 0]);
  put(g, rboxGeo(0.38, 0.075, 0.11, 0.035), gold, [0, 0.165, 0]);
  for (const sx of [-1, 1]) put(g, octaGeo(0.045, 0), accent, [sx * 0.21, 0.165, 0], [0, 0, 0], [0.8, 0.8, 0.5]);
  put(g, rboxGeo(0.135, 0.92, 0.045, 0.02), steel, [0, 0.66, 0]);
  put(g, coneGeo(0.075, 0.2, 4), steel, [0, 1.22, 0], [0, Math.PI / 4, 0], [1.28, 1, 0.42]);
  put(g, rboxGeo(0.028, 0.76, 0.016, 0.008), glow, [0, 0.62, 0.03]);
  put(g, rboxGeo(0.028, 0.76, 0.016, 0.008), glow, [0, 0.62, -0.03]);
}

/** Kite shield strapped to the left fist. */
export function buildShield(kit: RigKit): void {
  const { steel, gold, cloth, glow } = kit.mats;
  const g = new THREE.Group();
  g.position.set(0.02, -0.06, 0.2);
  g.rotation.set(0.1, -0.3, 0);
  kit.bones.HandL.add(g);
  const shape = new THREE.Shape();
  shape.moveTo(-0.27, 0.27);
  shape.lineTo(0.27, 0.27);
  shape.quadraticCurveTo(0.31, -0.1, 0, -0.37);
  shape.quadraticCurveTo(-0.31, -0.1, -0.27, 0.27);
  shape.closePath();
  const face = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10,
  });
  face.translate(0, 0, -0.0275);
  put(g, face, steel, [0, 0, 0]);
  put(g, face, cloth, [0, 0, 0.062], [0, 0, 0], [0.82, 0.82, 0.35]);
  put(g, rboxGeo(0.34, 0.045, 0.03, 0.02), gold, [0, 0.05, 0.088]);
  put(g, rboxGeo(0.045, 0.44, 0.03, 0.02), gold, [0, 0.04, 0.088]);
  put(g, octaGeo(0.085, 0), gold, [0, 0.05, 0.102], [0, 0, 0], [1, 1.3, 0.35]);
  put(g, octaGeo(0.05, 0), glow, [0, 0.05, 0.122], [0, 0, 0], [1, 1.3, 0.4]);
  for (const sx of [-1, 1]) put(g, sphereGeo(0.03, 10, 8), gold, [sx * 0.21, 0.21, 0.075]);
}

/** Wooden staff with a glowing crystal, held in the right fist. */
export function buildStaff(kit: RigKit): void {
  const { wood, gold, glow, accent, eyeLight } = kit.mats;
  const g = new THREE.Group();
  g.position.set(0.02, -0.06, 0.04);
  kit.bones.HandR.add(g);
  put(g, cylGeo(0.035, 0.028, 1.7, 12), wood, [0, 0.25, 0]);
  put(g, coneGeo(0.04, 0.12, 10), gold, [0, -0.62, 0], [Math.PI, 0, 0]);
  for (const y of [-0.3, 0.05, 0.5, 0.86]) put(g, torusGeo(0.04, 0.018, 8, 18), gold, [0, y, 0], [Math.PI / 2, 0, 0]);
  put(g, torusGeo(0.16, 0.035, 10, 28), gold, [0, 1.16, 0]);
  for (const sx of [-1, 1]) put(g, coneGeo(0.045, 0.24, 10), gold, [sx * 0.17, 1.25, 0], [0, 0, sx * -0.35]);
  put(g, sphereGeo(0.11, 20, 16), glow, [0, 1.21, 0]);
  put(g, sphereGeo(0.05, 12, 10), eyeLight, [0, 1.23, 0.07]);
  put(g, octaGeo(0.055, 0), accent, [0.2, 1.48, 0], [0, 0, 0.4], [1, 1.4, 1]);
  put(g, octaGeo(0.04, 0), accent, [-0.19, 1.02, 0], [0, 0, -0.3], [1, 1.4, 1]);
}

/** Recurve bow in the left hand, facing the viewer so it reads in sprites. */
export function buildBow(kit: RigKit): void {
  const { wood, gold, leather, eyeLight, accent } = kit.mats;
  const g = new THREE.Group();
  g.position.set(0.02, 0.0, 0.15);
  kit.bones.HandL.add(g);
  const geo = new THREE.TorusGeometry(0.44, 0.03, 8, 30, Math.PI * 1.1);
  geo.rotateZ(-Math.PI * 0.55);
  put(g, geo, wood, [-0.4, 0, 0]);
  put(g, cylGeo(0.048, 0.052, 0.22, 12), leather, [0, 0, 0]);
  put(g, torusGeo(0.05, 0.016, 8, 18), gold, [0, 0.105, 0], [Math.PI / 2, 0, 0]);
  put(g, torusGeo(0.05, 0.016, 8, 18), gold, [0, -0.105, 0], [Math.PI / 2, 0, 0]);
  put(g, cylGeo(0.006, 0.006, 0.872, 6), eyeLight, [-0.469, 0, 0]);
  for (const sy of [-1, 1]) {
    put(g, sphereGeo(0.038, 12, 10), gold, [-0.469, sy * 0.436, 0]);
    put(g, coneGeo(0.035, 0.11, 8), accent, [-0.469, sy * 0.47, 0], [0, 0, sy * Math.PI], [1, 1, 0.5]);
  }
}

/** Quiver on the back, filled with feathered arrows. */
export function buildQuiver(kit: RigKit): void {
  const { leather, leatherLight, gold, accent } = kit.mats;
  const quiver = new THREE.Group();
  quiver.position.set(-0.17, 0.34, -0.31);
  quiver.rotation.set(0.08, 0, 0.32);
  kit.bones.Chest.add(quiver);
  put(quiver, cylGeo(0.078, 0.066, 0.5, 14), leather, [0, 0, 0]);
  put(quiver, torusGeo(0.078, 0.022, 8, 20), gold, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
  const arrows: [number, number, number][] = [[-0.03, 0.42, 0.12], [0.02, 0.45, -0.08], [0.05, 0.4, 0.2]];
  arrows.forEach(([ox, oy, rot]) => {
    put(quiver, cylGeo(0.012, 0.012, 0.34, 6), leatherLight, [ox, oy, 0]);
    put(quiver, coneGeo(0.035, 0.1, 6), accent, [ox, oy + 0.2, 0], [0, 0, rot], [1, 1.5, 0.4]);
  });
}

/** Small glowing lantern carried in the left hand. */
export function buildLantern(kit: RigKit): void {
  const { gold, glow, eyeLight, darkSteel } = kit.mats;
  const g = new THREE.Group();
  g.position.set(0.0, -0.1, 0.06);
  kit.bones.HandL.add(g);
  put(g, torusGeo(0.075, 0.018, 8, 20, Math.PI), gold, [0, 0.03, 0]);
  put(g, coneGeo(0.1, 0.08, 14), gold, [0, -0.01, 0]);
  put(g, cylGeo(0.085, 0.095, 0.05, 14), gold, [0, -0.31, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, rboxGeo(0.024, 0.24, 0.024, 0.01), darkSteel, [sx * 0.066, -0.16, sz * 0.066]);
  }
  put(g, sphereGeo(0.055, 14, 10), glow, [0, -0.16, 0], [0, 0, 0], [1, 1.5, 1]);
  put(g, sphereGeo(0.025, 10, 8), eyeLight, [0, -0.155, 0.04]);
}
