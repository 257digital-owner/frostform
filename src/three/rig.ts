import * as THREE from 'three';
import type { RigArchetype } from '../types';

/* ------------------------------------------------------------------ */
/* Character classes                                                   */
/* ------------------------------------------------------------------ */
export const RIG_ARCHETYPES: { id: RigArchetype; label: string; note: string }[] = [
  { id: 'knight', label: 'Knight', note: 'Sword & shield' },
  { id: 'mage', label: 'Mage', note: 'Staff & hat' },
  { id: 'ranger', label: 'Ranger', note: 'Hood & bow' },
  { id: 'hero', label: 'Hero', note: 'Coat & lantern' },
  { id: 'bot', label: 'Bot', note: 'Mech & visor' },
];

export function detectArchetype(prompt: string): RigArchetype {
  const p = prompt.toLowerCase();
  if (/(knight|paladin|guard|soldier|warrior|samurai|valkyrie|crusader)/.test(p)) return 'knight';
  if (/(mage|wizard|sorcer|warlock|witch|sage|druid|cleric|priest)/.test(p)) return 'mage';
  if (/(ranger|archer|elf|hunter|rogue|scout|assassin|bow)/.test(p)) return 'ranger';
  if (/(robot|mech|bot|droid|android|cyborg|automaton|machine)/.test(p)) return 'bot';
  return 'hero';
}

/* ------------------------------------------------------------------ */
/* Animation clips                                                     */
/* ------------------------------------------------------------------ */
export const RIG_CLIP_INFO = [
  { name: 'Idle', label: 'Idle', duration: 2.4, loop: true, samples: 25 },
  { name: 'Walk', label: 'Walk', duration: 1.0, loop: true, samples: 24 },
  { name: 'Run', label: 'Run', duration: 0.65, loop: true, samples: 24 },
  { name: 'Jump', label: 'Jump', duration: 1.15, loop: false, samples: 28 },
  { name: 'Wave', label: 'Wave', duration: 1.8, loop: true, samples: 25 },
  { name: 'Attack', label: 'Attack', duration: 1.2, loop: true, samples: 28 },
] as const;

export type RigClipName = (typeof RIG_CLIP_INFO)[number]['name'];
export const RIG_JOINTS = 20;
export const HIPS_Y = 1.06;

const BONES = [
  'Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Cape',
  'ShoulderL', 'UpperArmL', 'LowerArmL', 'HandL',
  'ShoulderR', 'UpperArmR', 'LowerArmR', 'HandR',
  'UpperLegL', 'LowerLegL', 'FootL',
  'UpperLegR', 'LowerLegR', 'FootR',
] as const;

type Rot = [number, number, number];
interface Pose {
  hips: Rot;
  bones: Record<string, Rot>;
}

const TAU = Math.PI * 2;
const sin = (p: number, off = 0) => Math.sin(TAU * p + off);
const cos = (p: number, off = 0) => Math.cos(TAU * p + off);

function basePose(): Pose {
  const bones: Record<string, Rot> = {};
  for (const b of BONES) bones[b] = [0, 0, 0];
  bones.Cape = [0.07, 0, 0];
  bones.UpperArmL = [0, 0, 0.11];
  bones.UpperArmR = [0, 0, -0.11];
  bones.LowerArmL = [-0.2, 0, 0];
  bones.LowerArmR = [-0.2, 0, 0];
  bones.LowerLegL = [0.045, 0, 0];
  bones.LowerLegR = [0.045, 0, 0];
  return { hips: [0, HIPS_Y, 0], bones };
}

/** Piecewise eased scalar keyframes: [[phase, value], ...]. */
function key(p: number, keys: [number, number][]): number {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (p <= t1) {
      let u = (p - t0) / Math.max(0.0001, t1 - t0);
      u = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * u;
    }
  }
  return keys[keys.length - 1][1];
}

/* ---------------------------- Idle -------------------------------- */
function idlePose(p: number): Pose {
  const pose = basePose();
  const b = pose.bones;
  const breath = sin(p);
  pose.hips[1] = HIPS_Y - 0.008 + breath * 0.016;
  b.Spine = [0.015 + breath * 0.02, sin(p) * 0.03, 0];
  b.Chest = [-0.01 + breath * 0.025, -sin(p) * 0.02, 0];
  b.Neck = [breath * 0.01, 0, 0];
  b.Head = [sin(p, -0.6) * 0.025, sin(p) * 0.08, sin(p, 0.5) * 0.015];
  b.Cape = [0.075 + sin(p, -0.8) * 0.055, 0, sin(p) * 0.02];
  b.UpperArmL = [sin(p) * 0.03, 0, 0.11 + sin(p, 0.4) * 0.025];
  b.UpperArmR = [-sin(p) * 0.03, 0, -0.11 - sin(p, 0.4) * 0.025];
  b.LowerArmL = [-0.2 + sin(p, 0.7) * 0.05, 0, 0];
  b.LowerArmR = [-0.2 + sin(p, 0.7) * 0.05, 0, 0];
  b.UpperLegL = [breath * 0.02, 0, 0.02];
  b.UpperLegR = [-breath * 0.02, 0, -0.02];
  return pose;
}

/* ---------------------------- Walk -------------------------------- */
function walkPose(p: number): Pose {
  const pose = basePose();
  const b = pose.bones;
  const s = sin(p);
  const c = cos(p);
  pose.hips = [0, HIPS_Y - 0.012 + Math.abs(c) * 0.034, 0];
  b.Hips = [0, 0.08 * s, 0.02 * c];
  b.Spine = [-0.04, -0.06 * s, 0];
  b.Chest = [-0.05, -0.1 * s, 0];
  b.Neck = [0.02, 0.04 * s, 0];
  b.Head = [0.02, 0.08 * s, 0];
  b.Cape = [0.14 + Math.sin(2 * TAU * p - 0.5) * 0.07, s * 0.05, 0];
  b.UpperLegL = [-0.52 * s - 0.02, 0, 0.02];
  b.UpperLegR = [0.52 * s - 0.02, 0, -0.02];
  b.LowerLegL = [0.1 + 0.55 * Math.max(0, Math.sin(TAU * p + 1.0)), 0, 0];
  b.LowerLegR = [0.1 + 0.55 * Math.max(0, Math.sin(TAU * p + Math.PI + 1.0)), 0, 0];
  b.FootL = [-0.22 * s - 0.02, 0, 0];
  b.FootR = [0.22 * s - 0.02, 0, 0];
  b.UpperArmL = [0.46 * s, 0, 0.1];
  b.UpperArmR = [-0.46 * s, 0, -0.1];
  b.LowerArmL = [-0.32 + 0.14 * s, 0, 0];
  b.LowerArmR = [-0.32 - 0.14 * s, 0, 0];
  return pose;
}

/* ---------------------------- Run --------------------------------- */
function runPose(p: number): Pose {
  const pose = basePose();
  const b = pose.bones;
  const s = sin(p);
  const c = cos(p);
  pose.hips = [0, HIPS_Y - 0.03 + Math.abs(c) * 0.075, 0.02];
  b.Hips = [-0.1, 0.14 * s, 0.02 * c];
  b.Spine = [-0.12, -0.08 * s, 0];
  b.Chest = [-0.18, -0.16 * s, 0];
  b.Neck = [0.12, 0.05 * s, 0];
  b.Head = [0.12, 0.08 * s, 0];
  b.Cape = [0.42 + Math.sin(2 * TAU * p - 0.6) * 0.1, s * 0.08, 0];
  b.UpperLegL = [-0.95 * s - 0.22, 0, 0.02];
  b.UpperLegR = [0.95 * s - 0.22, 0, -0.02];
  b.LowerLegL = [0.28 + 1.02 * Math.max(0, Math.sin(TAU * p + 0.85)), 0, 0];
  b.LowerLegR = [0.28 + 1.02 * Math.max(0, Math.sin(TAU * p + Math.PI + 0.85)), 0, 0];
  b.FootL = [-0.35 * s - 0.15, 0, 0];
  b.FootR = [0.35 * s - 0.15, 0, 0];
  b.UpperArmL = [0.85 * s - 0.15, 0, 0.14];
  b.UpperArmR = [-0.85 * s - 0.15, 0, -0.14];
  b.LowerArmL = [-1.15 + 0.25 * s, 0, 0];
  b.LowerArmR = [-1.15 - 0.25 * s, 0, 0];
  return pose;
}

/* ---------------------------- Jump -------------------------------- */
function jumpPose(p: number): Pose {
  const pose = basePose();
  const b = pose.bones;
  const lift = key(p, [[0, 0], [0.16, -0.17], [0.34, 0.42], [0.5, 0.46], [0.7, 0.04], [0.82, -0.14], [0.93, 0.02], [1, 0]]);
  const tuck = key(p, [[0, 0], [0.18, 0.55], [0.36, 0.92], [0.52, 0.72], [0.68, 0.18], [0.84, 0.56], [1, 0]]);
  const thigh = key(p, [[0, 0], [0.18, -0.42], [0.36, -0.5], [0.52, -0.32], [0.68, 0.05], [0.84, -0.38], [1, 0]]);
  const armUp = key(p, [[0, 0], [0.16, 0.45], [0.34, -2.35], [0.52, -2.3], [0.7, -0.4], [0.84, 0.35], [1, 0]]);
  const flare = key(p, [[0, 0], [0.16, 0.05], [0.34, 0.35], [0.52, 0.4], [0.72, 0.85], [0.84, 0.55], [1, 0]]);
  const lean = key(p, [[0, 0], [0.16, -0.16], [0.34, 0.06], [0.52, 0.02], [0.84, -0.14], [1, 0]]);
  const elbow = key(p, [[0, 0], [0.3, 0.6], [0.52, 0.35], [0.72, 0.2], [0.84, 0.45], [1, 0]]);
  const cape = key(p, [[0, 0], [0.16, 0.1], [0.36, 0.4], [0.5, 0.52], [0.66, 0.35], [0.84, 0.2], [1, 0]]);
  const foot = key(p, [[0, 0], [0.18, 0.15], [0.36, -0.35], [0.52, -0.25], [0.7, 0.2], [0.84, 0.1], [1, 0]]);
  pose.hips = [0, HIPS_Y + lift, 0];
  b.Hips = [lean * 0.5, 0, 0];
  b.Spine = [lean, 0, 0];
  b.Chest = [lean * 0.8, 0, 0];
  b.Head = [-lean * 0.6, 0, 0];
  b.Cape = [0.06 + cape, 0, 0];
  b.UpperLegL = [thigh, 0, 0.03];
  b.UpperLegR = [thigh, 0, -0.03];
  b.LowerLegL = [0.06 + tuck, 0, 0];
  b.LowerLegR = [0.06 + tuck, 0, 0];
  b.FootL = [foot, 0, 0];
  b.FootR = [foot, 0, 0];
  b.UpperArmL = [armUp, 0, 0.12 + flare];
  b.UpperArmR = [armUp, 0, -0.12 - flare];
  b.LowerArmL = [-0.25 - 0.35 * elbow, 0, 0];
  b.LowerArmR = [-0.25 - 0.35 * elbow, 0, 0];
  return pose;
}

/* ---------------------------- Wave -------------------------------- */
function wavePose(p: number, kind: RigArchetype): Pose {
  const pose = basePose();
  const b = pose.bones;
  const w = Math.sin(2 * TAU * p);
  const sway = sin(p);
  const holding = kind === 'knight' || kind === 'mage' ? 2.45 : 0;
  pose.hips = [-0.025, HIPS_Y - 0.006 + sway * 0.012, 0];
  b.Hips = [0, 0.05, 0.03];
  b.Spine = [0, 0.03, -0.035];
  b.Chest = [-0.02, -0.06, -0.03];
  b.Neck = [0, -0.06, 0.03];
  b.Head = [0.02, -0.2, 0.09 + sway * 0.02];
  b.Cape = [0.07 + sin(p, -0.7) * 0.05, 0, 0.03];
  b.ShoulderR = [0, 0, -0.22];
  b.UpperArmR = [-0.15, 0.05, -2.05 - sway * 0.05];
  b.LowerArmR = [-0.1, 0, -0.55 - w * 0.42];
  b.HandR = holding ? [0, 0, holding] : [0, 0, -w * 0.28];
  b.UpperArmL = [0.03, 0, 0.16 + sway * 0.03];
  b.LowerArmL = [-0.26, 0, 0];
  b.UpperLegL = [-0.02, 0, 0.06];
  b.UpperLegR = [0.02, 0, -0.01];
  b.LowerLegR = [0.12, 0, 0];
  b.FootR = [-0.04, 0, 0];
  return pose;
}

/* ---------------------------- Attack ------------------------------ */
function attackPose(p: number, kind: RigArchetype): Pose {
  const pose = basePose();
  const b = pose.bones;
  const wind = key(p, [[0, 0], [0.22, 1], [0.36, 0.9], [0.46, 0], [1, 0]]);
  const strike = key(p, [[0, 0], [0.3, 0], [0.46, 1], [0.6, 0.72], [0.82, 0.15], [1, 0]]);
  const recover = key(p, [[0, 0], [0.6, 0], [0.85, 1], [1, 0]]);

  const isRanger = kind === 'ranger';
  const dir = isRanger ? -1 : 1; // +1: right-arm swing, -1: mirrored left-arm swing
  const yaw = dir * (-0.34 * wind + 0.4 * strike);
  pose.hips = [dir * (-0.02 * wind + 0.02 * strike), HIPS_Y - 0.04 * wind - 0.05 * strike + 0.015 * recover, dir * 0.03 * strike];
  b.Hips = [0, yaw * 0.42, 0];
  b.Spine = [-0.05 * strike + 0.03 * wind, yaw * 0.6, 0];
  b.Chest = [-0.08 * strike + 0.02 * wind, yaw, -dir * 0.04 * wind];
  b.Neck = [0, -yaw * 0.35, 0];
  b.Head = [0.04 * strike, -yaw * 0.5, 0];
  b.Cape = [0.08 + 0.38 * strike + 0.16 * wind, -yaw * 0.55, 0];
  if (dir === 1) {
    b.ShoulderR = [0, 0, 0.12 * wind - 0.22 * strike];
    b.UpperArmR = [-0.2 * wind - 1.3 * strike, 0.2 * wind - 0.45 * strike, -0.11 - 2.0 * wind + 1.15 * strike];
    b.LowerArmR = [-0.22 - 0.5 * wind + 0.3 * strike, 0, 0];
    b.HandR = [0, 0, (kind === 'knight' ? 2.05 : 0) * wind + (kind === 'knight' ? 0.85 : 0.2) * strike];
    b.UpperArmL = [-0.5 * strike - 0.22 * wind, 0, 0.12 + 0.34 * strike];
    b.LowerArmL = [-0.25 - 0.72 * strike, 0, 0];
  } else {
    b.ShoulderL = [0, 0, -0.12 * wind + 0.22 * strike];
    b.UpperArmL = [-0.2 * wind - 1.3 * strike, -0.2 * wind + 0.45 * strike, 0.11 + 2.0 * wind - 1.15 * strike];
    b.LowerArmL = [-0.22 - 0.5 * wind + 0.3 * strike, 0, 0];
    b.HandL = [0, 0, -1.9 * wind - 0.75 * strike];
    b.UpperArmR = [-0.45 * strike - 0.22 * wind, 0, -0.12 - 0.34 * strike];
    b.LowerArmR = [-0.25 - 0.72 * strike, 0, 0];
  }
  const lead = isRanger ? 1 : -1;
  b.UpperLegL = [-0.22 * strike - 0.05 * wind, 0, 0.06 * lead];
  b.LowerLegL = [0.07 + 0.26 * strike + 0.18 * wind, 0, 0];
  b.UpperLegR = [0.2 * strike + 0.05 * wind, 0, -0.06 * lead];
  b.LowerLegR = [0.07 + 0.18 * strike + 0.2 * wind, 0, 0];
  b.FootL = [0.1 * strike, 0, 0];
  b.FootR = [-0.08 * strike, 0, 0];
  return pose;
}

const POSE_FNS: Record<RigClipName, (p: number, kind: RigArchetype) => Pose> = {
  Idle: (p) => idlePose(p),
  Walk: (p) => walkPose(p),
  Run: (p) => runPose(p),
  Jump: (p) => jumpPose(p),
  Wave: (p, kind) => wavePose(p, kind),
  Attack: (p, kind) => attackPose(p, kind),
};

/** Build all six clips. Tracks use bone names, so any matching rig can play them. */
export function makeRigClips(archetype: RigArchetype): THREE.AnimationClip[] {
  return RIG_CLIP_INFO.map((info) => {
    const { name, duration, samples } = info;
    const poseFn = POSE_FNS[name];
    const times: number[] = [];
    const pos: number[] = [];
    const quats: Record<string, number[]> = {};
    for (const bone of BONES) quats[bone] = [];
    const euler = new THREE.Euler();
    const q = new THREE.Quaternion();
    for (let i = 0; i < samples; i++) {
      const p = i / (samples - 1);
      times.push(p * duration);
      const pose = poseFn(p, archetype);
      pos.push(pose.hips[0], pose.hips[1], pose.hips[2]);
      for (const bone of BONES) {
        const r = pose.bones[bone] ?? [0, 0, 0];
        euler.set(r[0], r[1], r[2], 'XYZ');
        q.setFromEuler(euler);
        quats[bone].push(q.x, q.y, q.z, q.w);
      }
    }
    const tracks: THREE.KeyframeTrack[] = [
      new THREE.VectorKeyframeTrack('Hips.position', times, pos),
    ];
    for (const bone of BONES) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, quats[bone]));
    }
    return new THREE.AnimationClip(name, duration, tracks);
  });
}
