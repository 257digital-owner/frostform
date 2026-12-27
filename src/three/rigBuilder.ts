import * as THREE from 'three';
import type { ModelSpec, RigArchetype } from '../types';
import {
  M, mat, put, tint, sphereGeo, rboxGeo, cylGeo, torusGeo, capsuleGeo, octaGeo,
} from './core';
import type { RigKit, RigMaterials } from './rigParts';
import { HIPS_Y } from './rig';
import { dressBot, dressHero, dressKnight, dressMage, dressRanger } from './rigDress';

/**
 * Build a full articulated character for the Sprite mode.
 * Every limb is a chain of real Bone objects, and every mesh hangs on a bone.
 * The 20-joint skeleton is shared by all five classes, so one clip set works for all.
 */
export function buildRiggedCharacter(spec: ModelSpec): THREE.Group {
  const kind: RigArchetype = spec.rig ?? 'hero';
  const p = spec.prompt.toLowerCase();
  const isSanta = /santa|claus/.test(p);

  const root = new THREE.Group();
  root.name = 'Rig';
  const bones: Record<string, THREE.Bone> = {};
  const addBone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    bones[name] = b;
    return b;
  };

  const Hips = addBone('Hips', root, 0, HIPS_Y, 0);
  const Spine = addBone('Spine', Hips, 0, 0.12, 0);
  const Chest = addBone('Chest', Spine, 0, 0.24, 0);
  const Neck = addBone('Neck', Chest, 0, 0.62, 0);
  addBone('Head', Neck, 0, 0.12, 0);
  addBone('Cape', Chest, 0, 0.48, -0.21);

  const [armorColor, clothColor, accentColor] = spec.colors;
  const hairColor = kind === 'mage' ? '#e8e4dc'
    : kind === 'bot' ? '#5b6472'
      : kind === 'ranger' ? '#5b3b25'
        : /white|frost|ice|snow|silver|elder|old/.test(p) ? '#e5dfd2'
          : /gold|ember|fire|flame|solar|sun/.test(p) ? '#c9813d' : '#4b3123';

  const mats: RigMaterials = {
    armor: M(armorColor, spec, { rough: 0.5, metal: 0.12 }),
    armorDark: M(tint(armorColor, -0.16), spec, { rough: 0.56, metal: 0.14 }),
    armorLight: M(tint(armorColor, 0.1), spec, { rough: 0.34, metal: 0.42 }),
    cloth: M(clothColor, spec, { rough: 0.66 }),
    clothDark: M(tint(clothColor, -0.12), spec, { rough: 0.7 }),
    clothLight: M(tint(clothColor, 0.12), spec, { rough: 0.64 }),
    clothDouble: M(clothColor, spec, { rough: 0.68, double: true }),
    accent: M(accentColor, spec, { rough: 0.34, metal: 0.24 }),
    glow: M(accentColor, spec, { rough: 0.22, emit: accentColor, emitI: 1.8 }),
    gold: M('#f2c45a', spec, { rough: 0.3, metal: 0.78 }),
    steel: M('#cfd8e2', spec, { rough: 0.26, metal: 0.85, env: 1.25 }),
    darkSteel: M('#4a5262', spec, { rough: 0.42, metal: 0.65 }),
    leather: mat('#3d2b24', { rough: 0.74 }),
    leatherLight: mat('#6a4a36', { rough: 0.7 }),
    skin: mat('#f1bf9b', { rough: 0.62 }),
    skinShade: mat('#e0a37c', { rough: 0.66 }),
    hair: M(hairColor, spec, { rough: 0.72 }),
    eyeDark: mat('#1f1b25', { rough: 0.28 }),
    eyeLight: mat('#fffaf0', { rough: 0.3 }),
    pink: mat('#f0949b', { rough: 0.6 }),
    white: mat('#f3ede1', { rough: 0.86 }),
    darkSole: mat('#22242b', { rough: 0.85 }),
    mouth: mat('#5a2c2c', { rough: 0.6 }),
    wood: mat('#6d4a31', { rough: 0.72 }),
  };

  const kit: RigKit = { spec, kind, p, isSanta, bones, mats };

  /* ------------------------- Pelvis and waist ------------------------ */
  put(Hips, rboxGeo(0.56, 0.24, 0.36, 0.1), kind === 'bot' ? mats.armorDark : mats.clothDark, [0, 0.02, 0]);
  put(Hips, rboxGeo(0.6, 0.095, 0.405, 0.04), kind === 'bot' ? mats.darkSteel : mats.leather, [0, 0.105, 0]);
  put(Hips, rboxGeo(0.145, 0.135, 0.055, 0.03), kind === 'bot' ? mats.accent : mats.gold, [0, 0.105, 0.205]);
  put(Hips, octaGeo(0.042, 0), mats.glow, [0, 0.105, 0.24], [0, 0, 0], [1, 1.2, 0.4]);
  put(Spine, cylGeo(0.25, 0.27, 0.24, 18), kind === 'bot' ? mats.armorDark : mats.clothDark, [0, 0.02, 0], [0, 0, 0], [1, 1, 0.8]);

  /* ------------------------ Legs: hip, knee, foot -------------------- */
  const leg = kind === 'knight'
    ? { thigh: mats.clothDark, knee: mats.steel, shin: mats.steel, boot: mats.armorDark, toe: mats.steel, cuff: mats.gold }
    : kind === 'mage'
      ? { thigh: mats.clothDark, knee: mats.clothDark, shin: mats.clothDark, boot: mats.leather, toe: mats.leatherLight, cuff: mats.gold }
      : kind === 'ranger'
        ? { thigh: mats.clothDark, knee: mats.leather, shin: mats.leatherLight, boot: mats.leather, toe: mats.leatherLight, cuff: mats.leather }
        : kind === 'hero'
          ? { thigh: mats.clothDark, knee: mats.clothDark, shin: mats.leather, boot: mats.leather, toe: mats.leatherLight, cuff: mats.white }
          : { thigh: mats.armorDark, knee: mats.darkSteel, shin: mats.armorLight, boot: mats.armorDark, toe: mats.darkSteel, cuff: mats.accent };

  for (const [S, sx] of [['L', 1], ['R', -1]] as const) {
    const upper = addBone(`UpperLeg${S}`, Hips, sx * 0.19, -0.08, 0);
    put(upper, sphereGeo(0.145, 16, 12), leg.thigh, [0, 0, 0]);
    put(upper, capsuleGeo(0.135, 0.16, 6, 14), leg.thigh, [0, -0.17, 0]);
    if (kind === 'knight') put(upper, rboxGeo(0.25, 0.22, 0.32, 0.07), mats.steel, [sx * 0.02, -0.18, 0.025], [0, 0, sx * 0.05]);

    const lower = addBone(`LowerLeg${S}`, upper, 0, -0.38, 0);
    put(lower, sphereGeo(0.125, 18, 14), leg.knee, [0, 0, 0]);
    if (kind === 'knight' || kind === 'bot') put(lower, sphereGeo(0.05, 12, 10), mats.accent, [0, 0, 0.105], [0, 0, 0], [1, 1, 0.55]);
    put(lower, capsuleGeo(0.118, 0.15, 6, 14), leg.shin, [0, -0.16, 0]);
    if (kind === 'knight') put(lower, rboxGeo(0.25, 0.3, 0.08, 0.04), mats.steel, [0, -0.16, 0.1]);
    put(lower, torusGeo(0.128, 0.03, 8, 20), leg.cuff, [0, -0.02, 0], [Math.PI / 2, 0, 0]);
    if (kind === 'ranger' || kind === 'hero') {
      put(lower, torusGeo(0.132, 0.035, 8, 20), kind === 'hero' ? mats.white : mats.leather, [0, -0.05, 0], [Math.PI / 2, 0, 0]);
    }

    const foot = addBone(`Foot${S}`, lower, 0, -0.34, 0);
    put(foot, rboxGeo(0.26, 0.22, 0.4, 0.09), leg.boot, [0, -0.13, 0.1]);
    put(foot, rboxGeo(0.28, 0.06, 0.44, 0.025), mats.darkSole, [0, -0.22, 0.1]);
    put(foot, rboxGeo(0.235, 0.13, 0.12, 0.05), leg.toe, [0, -0.115, 0.275]);
    if (kind === 'bot') put(foot, rboxGeo(0.2, 0.035, 0.035, 0.015), mats.glow, [0, -0.12, 0.31]);
  }

  /* ------------------- Arms: shoulder, elbow, hand ------------------- */
  const arm = kind === 'knight'
    ? { sleeve: mats.clothDark, elbow: mats.steel, fore: mats.steel, hand: mats.darkSteel, cuff: mats.gold }
    : kind === 'mage'
      ? { sleeve: mats.cloth, elbow: mats.clothDark, fore: mats.cloth, hand: mats.skin, cuff: mats.gold }
      : kind === 'ranger'
        ? { sleeve: mats.leatherLight, elbow: mats.leather, fore: mats.leatherLight, hand: mats.skin, cuff: mats.leather }
        : kind === 'hero'
          ? { sleeve: mats.cloth, elbow: mats.clothDark, fore: mats.cloth, hand: mats.skin, cuff: mats.white }
          : { sleeve: mats.armorDark, elbow: mats.darkSteel, fore: mats.armorLight, hand: mats.darkSteel, cuff: mats.accent };

  for (const [S, sx] of [['L', 1], ['R', -1]] as const) {
    const shoulder = addBone(`Shoulder${S}`, Chest, sx * 0.44, 0.47, 0);
    if (kind === 'knight') {
      put(shoulder, sphereGeo(0.205, 20, 14), mats.steel, [sx * 0.02, 0.02, 0], [0, 0, sx * -0.12], [1.08, 0.88, 1.08]);
      put(shoulder, torusGeo(0.165, 0.028, 8, 24), mats.gold, [sx * 0.035, -0.075, 0], [Math.PI / 2, 0, sx * -0.12]);
    } else if (kind === 'bot') {
      put(shoulder, sphereGeo(0.185, 20, 14), mats.armorDark, [sx * 0.02, 0.02, 0], [0, 0, 0], [1.05, 0.88, 1.05]);
      put(shoulder, rboxGeo(0.06, 0.05, 0.2, 0.02), mats.glow, [sx * 0.02, 0.11, 0.08]);
    } else if (kind === 'ranger') {
      if (sx === 1) put(shoulder, sphereGeo(0.175, 18, 12), mats.leather, [sx * 0.02, 0.02, 0], [0, 0, 0], [1.05, 0.86, 1.05]);
      else put(shoulder, sphereGeo(0.14, 16, 12), mats.cloth, [0, 0.02, 0], [0, 0, 0], [1, 0.85, 1]);
    } else if (kind === 'hero') {
      put(shoulder, sphereGeo(0.16, 18, 12), mats.clothDark, [sx * 0.02, 0.02, 0], [0, 0, 0], [1.05, 0.86, 1.05]);
      put(shoulder, torusGeo(0.13, 0.035, 8, 22), mats.white, [sx * 0.02, -0.065, 0], [Math.PI / 2, 0, 0]);
    } else {
      put(shoulder, sphereGeo(0.16, 18, 12), mats.clothDark, [sx * 0.02, 0.02, 0], [0, 0, 0], [1.05, 0.88, 1.05]);
    }

    const upper = addBone(`UpperArm${S}`, shoulder, 0, 0, 0);
    put(upper, sphereGeo(0.115, 16, 12), arm.sleeve, [0, -0.02, 0]);
    put(upper, capsuleGeo(0.1, 0.15, 6, 14), arm.sleeve, [0, -0.17, 0]);
    if (kind === 'knight') put(upper, rboxGeo(0.225, 0.17, 0.27, 0.07), mats.steel, [0, -0.17, 0]);
    if (kind === 'bot') put(upper, torusGeo(0.115, 0.025, 8, 20), mats.glow, [0, -0.29, 0], [Math.PI / 2, 0, 0]);

    const lower = addBone(`LowerArm${S}`, upper, 0, -0.36, 0);
    put(lower, sphereGeo(0.11, 16, 12), arm.elbow, [0, 0, 0]);
    put(lower, capsuleGeo(0.095, 0.14, 6, 14), arm.fore, [0, -0.14, 0]);
    put(lower, torusGeo(0.108, 0.028, 8, 20), arm.cuff, [0, -0.25, 0], [Math.PI / 2, 0, 0]);
    if (kind === 'knight') {
      put(lower, capsuleGeo(0.108, 0.12, 6, 14), mats.steel, [0, -0.15, 0]);
      put(lower, rboxGeo(0.2, 0.16, 0.22, 0.06), mats.steel, [0, -0.18, 0.02]);
    }
    if (kind === 'bot') {
      put(lower, torusGeo(0.1, 0.03, 8, 20), mats.glow, [0, -0.05, 0], [Math.PI / 2, 0, 0]);
      put(lower, rboxGeo(0.22, 0.18, 0.24, 0.06), mats.armorLight, [0, -0.14, 0]);
    }

    const hand = addBone(`Hand${S}`, lower, 0, -0.32, 0);
    put(hand, sphereGeo(0.12, 18, 14), arm.hand, [0, -0.055, 0], [0, 0, 0], [0.95, 1.05, 0.95]);
    put(hand, sphereGeo(0.055, 12, 10), arm.hand, [sx * -0.075, -0.07, 0.06]);
    if (kind === 'knight' || kind === 'bot') put(hand, rboxGeo(0.2, 0.16, 0.2, 0.05), arm.hand, [0, -0.075, 0]);
  }

  /* --------------------------- Class outfit -------------------------- */
  if (kind === 'knight') dressKnight(kit);
  else if (kind === 'mage') dressMage(kit);
  else if (kind === 'ranger') dressRanger(kit);
  else if (kind === 'bot') dressBot(kit);
  else dressHero(kit);

  return root;
}
