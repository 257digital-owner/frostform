import * as THREE from 'three';
import type { ModelStats } from '../types';
import { decimateMesh } from './gameDecimate';

/**
 * Game-ready mesh compiler.
 *
 * Turns a procedural model into one static, engine-friendly mesh:
 * - every visible part is baked into world space and merged into one object
 * - materials are grouped into a few appearance classes and their base
 *   colours move into vertex colours, which cuts draw calls
 * - duplicate vertices are welded, then a quadric error simplifier reduces
 *   the triangle count to a polygon budget; each connected part gets a share
 *   of the budget and small parts keep a minimum triangle count, so sparkles,
 *   bolts and lights stay round instead of collapsing into shards
 * - smooth normals with a crease angle are rebuilt, so curved parts shade
 *   smoothly and hard edges stay sharp (faceted parts stay faceted)
 * - box-projected UVs in 0..1 are added for future texturing
 */

export const DEFAULT_GAME_TRIANGLES = 10000;
export const GAME_TRIANGLE_MIN = 100;
export const GAME_TRIANGLE_MAX = 200000;
/** Triangles a small part keeps when the budget allows (scaled down on tiny budgets). */
export const MIN_PART_TRIANGLES = 40;

export interface GameMeshOptions {
  /** Target triangle count. The mesh can stay below it when parts are small. */
  triangleBudget?: number;
  /** Normals blend across faces that meet at this angle or less (default 55 degrees). */
  creaseAngle?: number;
}

export interface GameMeshResult {
  mesh: THREE.Mesh;
  /** Triangle, vertex and material counts of the game-ready mesh. */
  stats: ModelStats;
  /** Counts of the source model before optimization. */
  inputStats: ModelStats;
}

type BucketKind = 'lit' | 'unlit';

interface SourceBucket {
  key: string;
  kind: BucketKind;
  flat: boolean;
  doubleSided: boolean;
  transparent: boolean;
  opacity: number;
  alphaTest: number;
  metalnessSum: number;
  roughnessSum: number;
  materialCount: number;
  emissive: [number, number, number];
  emissiveIntensity: number;
  hasEmissive: boolean;
  /** World-space triangle corners: 9 numbers per triangle. */
  positions: number[];
  /** Linear RGB per corner: 9 numbers per triangle. */
  colors: number[];
  vertexColoured: boolean;
}

interface PrimitiveRange {
  start: number;
  count: number;
  material: THREE.Material;
}

interface BucketMesh {
  positions: ArrayLike<number>;
  colors: ArrayLike<number>;
  indices: ArrayLike<number>;
}

interface BakedBucket {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function primitiveRanges(mesh: THREE.Mesh): PrimitiveRange[] {
  const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
  if (!geometry) return [];
  const position = geometry.getAttribute('position');
  if (!position || position.itemSize !== 3 || position.count === 0) return [];
  const index = geometry.getIndex();
  const totalTriangles = Math.floor((index ? index.count : position.count) / 3);
  if (totalTriangles === 0) return [];
  const materialList = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(
    (entry): entry is THREE.Material => entry instanceof THREE.Material,
  );
  if (materialList.length === 0) return [];
  if (materialList.length === 1) {
    return [{ start: 0, count: totalTriangles * 3, material: materialList[0] }];
  }
  const ranges: PrimitiveRange[] = [];
  for (const group of geometry.groups) {
    const start = Math.max(0, Math.floor(group.start / 3)) * 3;
    const count = Math.min(Math.max(0, Math.floor(group.count / 3) * 3), totalTriangles * 3 - start);
    if (count <= 0) continue;
    const slot = Math.min(materialList.length - 1, Math.max(0, Math.round(group.materialIndex ?? 0)));
    ranges.push({ start, count, material: materialList[slot] });
  }
  return ranges;
}

function bucketForMaterial(
  material: THREE.Material,
  buckets: Map<string, SourceBucket>,
  byUuid: Map<string, SourceBucket>,
): SourceBucket {
  const cached = byUuid.get(material.uuid);
  if (cached) return cached;

  const flat = (material as THREE.MeshStandardMaterial).flatShading === true;
  const doubleSided = material.side === THREE.DoubleSide;
  const transparent = material.transparent === true;
  const opacity = transparent ? Math.round(material.opacity * 100) / 100 : 1;
  const alpha = transparent
    ? `b${opacity}`
    : material.alphaTest > 0
      ? `m${Math.round(material.alphaTest * 100) / 100}`
      : 'o';
  const sideKey = doubleSided ? '2' : '1';

  let bucket: SourceBucket | undefined;
  let key: string;
  if (material instanceof THREE.MeshBasicMaterial) {
    key = `u|${flat ? 'f' : 's'}|${alpha}|${sideKey}`;
  } else if (material instanceof THREE.MeshStandardMaterial) {
    const metal = Math.round(material.metalness * 4) / 4;
    const rough = Math.round(material.roughness * 5) / 5;
    const emissive = material.emissive;
    const hasEmissive = Math.max(emissive.r, emissive.g, emissive.b) > 0;
    const emissiveKey = hasEmissive
      ? `|${emissive.getHexString()}|${Math.round(material.emissiveIntensity * 10) / 10}`
      : '';
    key = `s|${metal.toFixed(2)}|${rough.toFixed(2)}|${flat ? 'f' : 's'}|${alpha}|${sideKey}${emissiveKey}`;
  } else {
    throw new Error(`Game-ready export supports lit and unlit mesh materials (got ${material.type}).`);
  }

  bucket = buckets.get(key);
  if (!bucket) {
    const standard = material instanceof THREE.MeshStandardMaterial ? material : null;
    bucket = {
      key,
      kind: material instanceof THREE.MeshBasicMaterial ? 'unlit' : 'lit',
      flat,
      doubleSided,
      transparent,
      opacity,
      alphaTest: transparent ? 0 : material.alphaTest > 0 ? Math.round(material.alphaTest * 100) / 100 : 0,
      metalnessSum: 0,
      roughnessSum: 0,
      materialCount: 0,
      emissive: standard && Math.max(standard.emissive.r, standard.emissive.g, standard.emissive.b) > 0
        ? [standard.emissive.r, standard.emissive.g, standard.emissive.b]
        : [0, 0, 0],
      emissiveIntensity: standard ? standard.emissiveIntensity : 0,
      hasEmissive: Boolean(standard && Math.max(standard.emissive.r, standard.emissive.g, standard.emissive.b) > 0),
      positions: [],
      colors: [],
      vertexColoured: false,
    };
    buckets.set(key, bucket);
  }
  if (material instanceof THREE.MeshStandardMaterial) {
    bucket.metalnessSum += material.metalness;
    bucket.roughnessSum += material.roughness;
  }
  bucket.materialCount += 1;
  byUuid.set(material.uuid, bucket);
  return bucket;
}

function collectBuckets(root: THREE.Object3D): {
  buckets: SourceBucket[];
  inputStats: ModelStats;
  min: [number, number, number];
  max: [number, number, number];
} {
  const buckets = new Map<string, SourceBucket>();
  const byUuid = new Map<string, SourceBucket>();
  const allMaterials = new Set<THREE.Material>();
  let meshCount = 0;
  let inputVertices = 0;
  let inputTriangles = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  const visit = (object: THREE.Object3D): void => {
    if (!object.visible) return;
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const geometry = mesh.geometry as THREE.BufferGeometry;
      const active = primitiveRanges(mesh);
      if (active.length > 0) {
        meshCount += 1;
        const matrix = mesh.matrixWorld.elements;
        const position = geometry.getAttribute('position');
        const colorAttribute = geometry.getAttribute('color');
        const index = geometry.getIndex();
        inputVertices += position.count;
        inputTriangles += Math.floor((index ? index.count : position.count) / 3);
        for (const range of active) {
          allMaterials.add(range.material);
          const bucket = bucketForMaterial(range.material, buckets, byUuid);
          const materialColor = (range.material as THREE.MeshStandardMaterial).color;
          const mr = materialColor?.r ?? 1;
          const mg = materialColor?.g ?? 1;
          const mb = materialColor?.b ?? 1;
          const useVertexColor =
            (range.material as THREE.MeshStandardMaterial).vertexColors === true &&
            colorAttribute !== null &&
            colorAttribute.count === position.count &&
            (colorAttribute.itemSize === 3 || colorAttribute.itemSize === 4);
          if (useVertexColor) bucket.vertexColoured = true;
          for (let i = range.start; i < range.start + range.count; i += 3) {
            const corners: number[] = [];
            for (let k = 0; k < 3; k++) {
              const corner = index ? index.getX(i + k) : i + k;
              const x = position.getX(corner);
              const y = position.getY(corner);
              const z = position.getZ(corner);
              const wx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
              const wy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
              const wz = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
              corners.push(wx, wy, wz);
              if (wx < min[0]) min[0] = wx;
              if (wy < min[1]) min[1] = wy;
              if (wz < min[2]) min[2] = wz;
              if (wx > max[0]) max[0] = wx;
              if (wy > max[1]) max[1] = wy;
              if (wz > max[2]) max[2] = wz;
              let r = mr;
              let g = mg;
              let b = mb;
              if (useVertexColor) {
                r *= colorAttribute.getX(corner);
                g *= colorAttribute.getY(corner);
                b *= colorAttribute.getZ(corner);
              }
              bucket.colors.push(
                Math.min(1, Math.max(0, r)),
                Math.min(1, Math.max(0, g)),
                Math.min(1, Math.max(0, b)),
              );
            }
            bucket.positions.push(corners[0], corners[1], corners[2], corners[3], corners[4], corners[5], corners[6], corners[7], corners[8]);
          }
        }
      }
    }
    for (const child of object.children) visit(child);
  };
  visit(root);

  return {
    buckets: Array.from(buckets.values()),
    inputStats: {
      vertices: inputVertices,
      triangles: inputTriangles,
      materials: allMaterials.size,
      meshes: meshCount,
    },
    min,
    max,
  };
}

/** Welds triangle corners, keeping separate colours apart unless the source used vertex colours. */
function weldBucket(bucket: SourceBucket, tolerance: number): BucketMesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const colorCounts: number[] = [];
  const indices: number[] = [];
  const map = new Map<string, number>();
  const faces = new Set<string>();
  const cornerCount = Math.floor(bucket.positions.length / 3);
  const weldByColor = !bucket.vertexColoured;

  for (let i = 0; i < cornerCount; i += 3) {
    const tri: [number, number, number] = [0, 0, 0];
    let degenerate = false;
    for (let k = 0; k < 3; k++) {
      const ci = (i + k) * 3;
      const x = bucket.positions[ci];
      const y = bucket.positions[ci + 1];
      const z = bucket.positions[ci + 2];
      let key = `${Math.round(x / tolerance)},${Math.round(y / tolerance)},${Math.round(z / tolerance)}`;
      if (weldByColor) {
        key += `|${Math.round(bucket.colors[ci] * 63)},${Math.round(bucket.colors[ci + 1] * 63)},${Math.round(bucket.colors[ci + 2] * 63)}`;
      }
      let vertex = map.get(key);
      if (vertex === undefined) {
        vertex = positions.length / 3;
        map.set(key, vertex);
        positions.push(x, y, z);
        colors.push(0, 0, 0);
        colorCounts.push(0);
      }
      colors[vertex * 3] += bucket.colors[ci];
      colors[vertex * 3 + 1] += bucket.colors[ci + 1];
      colors[vertex * 3 + 2] += bucket.colors[ci + 2];
      colorCounts[vertex] += 1;
      tri[k] = vertex;
    }
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) degenerate = true;
    if (degenerate) continue;
    // Drop faces that repeat the same three vertices as an earlier face.
    const lo = Math.min(tri[0], tri[1], tri[2]);
    const hi = Math.max(tri[0], tri[1], tri[2]);
    const mid = tri[0] + tri[1] + tri[2] - lo - hi;
    const faceKey = `${lo},${mid},${hi}`;
    if (faces.has(faceKey)) continue;
    faces.add(faceKey);
    indices.push(tri[0], tri[1], tri[2]);
  }

  // Average colours of corners that welded onto the same vertex.
  for (let v = 0; v < colorCounts.length; v++) {
    const count = colorCounts[v];
    if (count <= 0) continue;
    colors[v * 3] /= count;
    colors[v * 3 + 1] /= count;
    colors[v * 3 + 2] /= count;
  }

  return {
    positions: new Float64Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  };
}

/** Counts triangles per connected part (shell) of a welded bucket mesh. */
function partTriangleCounts(mesh: BucketMesh): number[] {
  const { positions, indices } = mesh;
  const vertexCount = Math.floor(positions.length / 3);
  const triangleCount = Math.floor(indices.length / 3);
  if (triangleCount === 0) return [];

  const parent = new Int32Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) parent[v] = v;
  const find = (start: number): number => {
    let root = start;
    while (parent[root] !== root) root = parent[root];
    let v = start;
    while (parent[v] !== root) {
      const next = parent[v];
      parent[v] = root;
      v = next;
    }
    return root;
  };
  for (let t = 0; t < triangleCount; t++) {
    const ra = find(indices[t * 3]);
    const rb = find(indices[t * 3 + 1]);
    const rc = find(indices[t * 3 + 2]);
    if (rb !== ra) parent[rb] = ra;
    if (rc !== ra) parent[rc] = ra;
  }

  const counts = new Map<number, number>();
  for (let t = 0; t < triangleCount; t++) {
    const root = find(indices[t * 3]);
    counts.set(root, (counts.get(root) ?? 0) + 1);
  }
  return Array.from(counts.values());
}

/** Largest per-part triangle floor (up to MIN_PART_TRIANGLES) that fits the budget. */
function choosePartFloor(partCounts: number[][], budget: number): number {
  const all = partCounts.flat();
  const floorTotal = (limit: number): number => all.reduce((sum, count) => sum + Math.min(count, limit), 0);
  if (floorTotal(MIN_PART_TRIANGLES) <= budget) return MIN_PART_TRIANGLES;
  let lo = 1;
  let hi = MIN_PART_TRIANGLES;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (floorTotal(mid) <= budget) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * Splits the triangle budget over material buckets. Every bucket first
 * reserves the minimum share of its parts (so sparkles, bolts and lights
 * keep their shape); the rest follows bucket size, so the quadric simplifier
 * still decides which large surfaces give up the most triangles.
 */
function allocateTargets(counts: number[], floors: number[], budget: number): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total <= budget) return counts.slice();
  const capacity = counts.map((count, i) => count - floors[i]);
  const capacitySum = capacity.reduce((sum, count) => sum + count, 0);
  const remaining = Math.max(0, budget - floors.reduce((sum, count) => sum + count, 0));
  const targets = floors.slice();
  if (remaining === 0 || capacitySum === 0) return targets;

  const fractions: { index: number; frac: number }[] = [];
  let placed = 0;
  for (let i = 0; i < counts.length; i++) {
    if (capacity[i] <= 0) continue;
    const exact = (remaining * capacity[i]) / capacitySum;
    const take = Math.min(capacity[i], Math.floor(exact));
    targets[i] += take;
    placed += take;
    fractions.push({ index: i, frac: exact - take });
  }
  fractions.sort((a, b) => b.frac - a.frac || a.index - b.index);
  let left = remaining - placed;
  for (let k = 0; left > 0 && k < fractions.length; k++) {
    const i = fractions[k].index;
    if (targets[i] < counts[i]) {
      targets[i] += 1;
      left -= 1;
    }
  }
  for (let i = 0; left > 0 && i < counts.length; i++) {
    while (left > 0 && targets[i] < counts[i]) {
      targets[i] += 1;
      left -= 1;
    }
  }
  return targets;
}

interface Bounds {
  min: [number, number, number];
  max: [number, number, number];
}

function projectUv(
  x: number,
  y: number,
  z: number,
  axis: number,
  bounds: Bounds,
): [number, number] {
  const spanX = bounds.max[0] - bounds.min[0] || 1;
  const spanY = bounds.max[1] - bounds.min[1] || 1;
  const spanZ = bounds.max[2] - bounds.min[2] || 1;
  let u: number;
  let v: number;
  if (axis === 0) {
    u = (z - bounds.min[2]) / spanZ;
    v = (y - bounds.min[1]) / spanY;
  } else if (axis === 1) {
    u = (x - bounds.min[0]) / spanX;
    v = (z - bounds.min[2]) / spanZ;
  } else {
    u = (x - bounds.min[0]) / spanX;
    v = (y - bounds.min[1]) / spanY;
  }
  return [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))];
}

/** Builds crease-aware normals, box UVs and split vertices for one bucket. */
function bakeBucket(bucket: SourceBucket, mesh: BucketMesh, bounds: Bounds, creaseAngle: number): BakedBucket {
  const { positions, colors, indices } = mesh;
  const vertexCount = Math.floor(positions.length / 3);
  const triangleCount = Math.floor(indices.length / 3);
  const faceNormals = new Float64Array(triangleCount * 3);
  const faceAreas = new Float64Array(triangleCount);
  const incidence: number[][] = Array.from({ length: vertexCount }, () => []);

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];
    incidence[i0].push(t);
    incidence[i1].push(t);
    incidence[i2].push(t);
    const ax = positions[i0 * 3];
    const ay = positions[i0 * 3 + 1];
    const az = positions[i0 * 3 + 2];
    const ux = positions[i1 * 3] - ax;
    const uy = positions[i1 * 3 + 1] - ay;
    const uz = positions[i1 * 3 + 2] - az;
    const vx = positions[i2 * 3] - ax;
    const vy = positions[i2 * 3 + 1] - ay;
    const vz = positions[i2 * 3 + 2] - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    faceAreas[t] = length * 0.5;
    if (length > 1e-20) {
      nx /= length;
      ny /= length;
      nz /= length;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    faceNormals[t * 3] = nx;
    faceNormals[t * 3 + 1] = ny;
    faceNormals[t * 3 + 2] = nz;
  }

  const creaseCosine = bucket.flat ? 2 : Math.cos((Math.max(0, Math.min(180, creaseAngle)) * Math.PI) / 180);
  const out: BakedBucket = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const cornerMap = new Map<string, number>();

  for (let t = 0; t < triangleCount; t++) {
    const fnx = faceNormals[t * 3];
    const fny = faceNormals[t * 3 + 1];
    const fnz = faceNormals[t * 3 + 2];
    const absX = Math.abs(fnx);
    const absY = Math.abs(fny);
    const absZ = Math.abs(fnz);
    const axis = absX >= absY && absX >= absZ ? 0 : absY >= absZ ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      const v = indices[t * 3 + k];
      let nx = fnx;
      let ny = fny;
      let nz = fnz;
      if (!bucket.flat) {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        for (const other of incidence[v]) {
          const ox = faceNormals[other * 3];
          const oy = faceNormals[other * 3 + 1];
          const oz = faceNormals[other * 3 + 2];
          if (fnx * ox + fny * oy + fnz * oz < creaseCosine) continue;
          const area = faceAreas[other];
          sx += ox * area;
          sy += oy * area;
          sz += oz * area;
        }
        const length = Math.hypot(sx, sy, sz);
        if (length > 1e-20) {
          nx = sx / length;
          ny = sy / length;
          nz = sz / length;
        }
      }
      const x = positions[v * 3];
      const y = positions[v * 3 + 1];
      const z = positions[v * 3 + 2];
      const [u, w] = projectUv(x, y, z, axis, bounds);
      const key = `${v}|${Math.round(nx * 1000)},${Math.round(ny * 1000)},${Math.round(nz * 1000)}|${axis}`;
      let outVertex = cornerMap.get(key);
      if (outVertex === undefined) {
        outVertex = out.positions.length / 3;
        cornerMap.set(key, outVertex);
        out.positions.push(x, y, z);
        out.normals.push(nx, ny, nz);
        out.uvs.push(u, w);
        out.colors.push(colors[v * 3], colors[v * 3 + 1], colors[v * 3 + 2]);
      }
      out.indices.push(outVertex);
    }
  }
  return out;
}

function consolidatedMaterial(bucket: SourceBucket, index: number): THREE.MeshStandardMaterial | THREE.MeshBasicMaterial {
  const side = bucket.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
  if (bucket.kind === 'unlit') {
    return new THREE.MeshBasicMaterial({
      name: `Game unlit ${index + 1}`,
      color: 0xffffff,
      vertexColors: true,
      transparent: bucket.transparent,
      opacity: bucket.opacity,
      alphaTest: bucket.alphaTest,
      side,
    });
  }
  const count = Math.max(1, bucket.materialCount);
  const material = new THREE.MeshStandardMaterial({
    name: `Game ${bucket.hasEmissive ? 'glow' : bucket.transparent ? 'glass' : bucket.flat ? 'faceted' : 'lit'} ${index + 1}`,
    color: 0xffffff,
    vertexColors: true,
    metalness: bucket.metalnessSum / count,
    roughness: bucket.roughnessSum / count,
    emissive: new THREE.Color(bucket.emissive[0], bucket.emissive[1], bucket.emissive[2]),
    emissiveIntensity: bucket.hasEmissive ? bucket.emissiveIntensity : 1,
    transparent: bucket.transparent,
    opacity: bucket.opacity,
    alphaTest: bucket.alphaTest,
    side,
  });
  return material;
}

export function buildGameReadyMesh(root: THREE.Object3D, options: GameMeshOptions = {}): GameMeshResult {
  root.updateMatrixWorld(true);
  const requested = options.triangleBudget ?? DEFAULT_GAME_TRIANGLES;
  const budget = Math.max(1, Math.floor(Number.isFinite(requested) ? requested : DEFAULT_GAME_TRIANGLES));
  const creaseAngle = options.creaseAngle ?? 55;
  const { buckets, inputStats, min, max } = collectBuckets(root);
  const totalInputTriangles = buckets.reduce((sum, bucket) => sum + Math.floor(bucket.positions.length / 9), 0);
  if (totalInputTriangles === 0) {
    throw new Error('Game-ready export found no visible triangles to optimize.');
  }

  const diagonal = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const tolerance = Math.max(diagonal * 1e-4, 1e-7);
  const bounds: Bounds = { min, max };

  const welded = buckets.map((bucket) => weldBucket(bucket, tolerance));
  const bucketCounts = welded.map((mesh) => Math.floor(mesh.indices.length / 3));
  const partCounts = welded.map((mesh) => partTriangleCounts(mesh));
  const partFloor = choosePartFloor(partCounts, budget);
  const floors = partCounts.map((counts) => counts.reduce((sum, count) => sum + Math.min(count, partFloor), 0));
  const targets = allocateTargets(bucketCounts, floors, budget);
  const materials: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[] = [];
  const finalPositions: number[] = [];
  const finalNormals: number[] = [];
  const finalUvs: number[] = [];
  const finalColors: number[] = [];
  const finalIndices: number[] = [];
  const groups: { start: number; count: number; materialIndex: number }[] = [];

  for (let b = 0; b < buckets.length; b++) {
    const bucket = buckets[b];
    if (bucketCounts[b] === 0) continue;
    const target = targets[b];
    const mesh =
      target < bucketCounts[b]
        ? decimateMesh(
            {
              positions: welded[b].positions,
              colors: welded[b].colors,
              indices: welded[b].indices,
              targetTriangles: target,
              minComponentTriangles: partFloor,
            },
            target,
          )
        : welded[b];
    if (mesh.indices.length === 0) continue;
    const baked = bakeBucket(bucket, mesh, bounds, creaseAngle);
    const indexOffset = finalPositions.length / 3;
    const start = finalIndices.length;
    for (let i = 0; i < baked.positions.length; i++) finalPositions.push(baked.positions[i]);
    for (let i = 0; i < baked.normals.length; i++) finalNormals.push(baked.normals[i]);
    for (let i = 0; i < baked.uvs.length; i++) finalUvs.push(baked.uvs[i]);
    for (let i = 0; i < baked.colors.length; i++) finalColors.push(baked.colors[i]);
    for (let i = 0; i < baked.indices.length; i++) finalIndices.push(baked.indices[i] + indexOffset);
    groups.push({ start, count: baked.indices.length, materialIndex: materials.length });
    materials.push(consolidatedMaterial(bucket, materials.length));
  }

  if (finalIndices.length === 0 || materials.length === 0) {
    throw new Error('Game-ready export could not reduce this model.');
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(finalPositions), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(finalNormals), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(finalUvs), 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(finalColors), 3));
  geometry.setIndex(
    finalPositions.length / 3 > 0xffff
      ? new THREE.BufferAttribute(new Uint32Array(finalIndices), 1)
      : new THREE.BufferAttribute(new Uint16Array(finalIndices), 1),
  );
  for (const group of groups) geometry.addGroup(group.start, group.count, group.materialIndex);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, materials);
  mesh.name = 'GameReadyMesh';
  const triangleCount = Math.floor(finalIndices.length / 3);
  const stats: ModelStats = {
    vertices: finalPositions.length / 3,
    triangles: triangleCount,
    materials: materials.length,
    meshes: 1,
  };
  return { mesh, stats, inputStats };
}
