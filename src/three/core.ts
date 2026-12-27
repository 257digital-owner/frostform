import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ModelSpec } from '../types';

export type V3 = [number, number, number];

export interface MatOpts {
  rough?: number;
  metal?: number;
  flat?: boolean;
  emit?: string;
  emitI?: number;
  opacity?: number;
  double?: boolean;
  env?: number;
  depthWrite?: boolean;
}

export function mat(color: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.5,
    metalness: o.metal ?? 0.08,
    flatShading: o.flat ?? false,
    emissive: o.emit ?? '#000000',
    emissiveIntensity: o.emit ? (o.emitI ?? 1) : 0,
    transparent: (o.opacity ?? 1) < 1,
    opacity: o.opacity ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: o.env ?? 1,
  });
  if (o.depthWrite === false) m.depthWrite = false;
  return m;
}

/** Material factory that respects the chosen model style. */
export function M(color: string, spec: ModelSpec, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const next: MatOpts = { ...o };
  if (spec.style === 'lowpoly' && next.flat === undefined) next.flat = true;
  if (spec.style === 'clay') {
    next.flat = next.flat ?? false;
    next.metal = 0;
    next.rough = Math.max(next.rough ?? 0.65, 0.8);
    if (next.emit && next.emitI) next.emitI *= 0.55;
  }
  if (spec.style === 'cute' && next.rough !== undefined) {
    next.rough = Math.min(next.rough, 0.55);
  }
  return mat(color, next);
}

export function put(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  pos: V3 = [0, 0, 0],
  rot: V3 = [0, 0, 0],
  scale: V3 | number = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function bone(
  parent: THREE.Object3D,
  a: V3,
  b: V3,
  radius: number,
  material: THREE.Material,
  radialSegments = 8,
): THREE.Mesh {
  const start = new THREE.Vector3(a[0], a[1], a[2]);
  const end = new THREE.Vector3(b[0], b[1], b[2]);
  const len = Math.max(start.distanceTo(end), 0.001);
  const mesh = put(parent, new THREE.CylinderGeometry(radius, radius, len, radialSegments), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    end.clone().sub(start).normalize(),
  );
  return mesh;
}

export function rng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function tint(hex: string, lightness: number): string {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, lightness);
  return `#${c.getHexString()}`;
}

export function isDark(hex: string): boolean {
  const c = new THREE.Color(hex);
  return c.r * 0.299 + c.g * 0.587 + c.b * 0.114 < 0.42;
}

export const sphereGeo = (
  r: number,
  ws = 24,
  hs = 16,
  phiStart = 0,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI,
) => new THREE.SphereGeometry(r, ws, hs, phiStart, phiLength, thetaStart, thetaLength);
export const rboxGeo = (w: number, h: number, d: number, r = 0.1) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.max(0.01, Math.min(r, Math.min(w, h, d) * 0.48)));
export const cylGeo = (
  rt: number,
  rb: number,
  h: number,
  seg = 24,
  open = false,
  thetaStart = 0,
  thetaLength = Math.PI * 2,
) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, thetaStart, thetaLength);
export const coneGeo = (r: number, h: number, seg = 24) => new THREE.ConeGeometry(r, h, seg);
export const torusGeo = (r: number, t: number, radial = 12, tubular = 32, arc = Math.PI * 2) =>
  new THREE.TorusGeometry(r, t, radial, tubular, arc);
export const capsuleGeo = (r: number, len: number, cs = 6, rs = 12) =>
  new THREE.CapsuleGeometry(r, len, cs, rs);
export const octaGeo = (r: number, detail = 0) => new THREE.OctahedronGeometry(r, detail);
export const icoGeo = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const dodecaGeo = (r: number, detail = 0) => new THREE.DodecahedronGeometry(r, detail);
