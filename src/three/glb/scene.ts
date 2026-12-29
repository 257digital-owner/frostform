import * as THREE from 'three';
import {
  GLB_ARRAY_BUFFER,
  GLB_ELEMENT_ARRAY_BUFFER,
  GLB_FLOAT,
  GLB_UNSIGNED_INT,
  GLB_UNSIGNED_SHORT,
  type GlbBinaryBuilder,
} from './binary';
import { compileMaterial } from './materials';
import type { GltfMaterial, GltfMesh, GltfNode, GltfPrimitive } from './types';

export interface CompiledScene {
  rootIndex: number;
  nodes: GltfNode[];
  meshes: GltfMesh[];
  materials: GltfMaterial[];
  nodeByName: Map<string, number>;
  extensionsUsed: string[];
}

interface SceneState {
  binary: GlbBinaryBuilder;
  nodes: GltfNode[];
  meshes: GltfMesh[];
  materials: GltfMaterial[];
  materialByUuid: Map<string, number>;
  nodeByName: Map<string, number>;
  extensionsUsed: Set<string>;
}

interface PrimitiveRange {
  start: number;
  count: number;
  material: THREE.Material;
}

const IDENTITY_MATRIX = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function isIdentityMatrix(elements: ArrayLike<number>): boolean {
  for (let i = 0; i < 16; i++) {
    if (Math.abs(elements[i] - IDENTITY_MATRIX[i]) > 1e-7) return false;
  }
  return true;
}

/** Reads any Three.js float attribute into a flat Float32Array. */
function attributeFloats(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const { count, itemSize } = attribute;
  const interleaved = (attribute as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  if (!interleaved) {
    const array = (attribute as THREE.BufferAttribute).array;
    if (array instanceof Float32Array && array.length === count * itemSize) return array;
  }
  const out = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < itemSize; c++) {
      out[i * itemSize + c] =
        c === 0
          ? attribute.getX(i)
          : c === 1
            ? attribute.getY(i)
            : c === 2
              ? attribute.getZ(i)
              : attribute.getW(i);
    }
  }
  return out;
}

function minMax(values: Float32Array, itemSize: number): { min: number[]; max: number[] } {
  const min = new Array<number>(itemSize).fill(Infinity);
  const max = new Array<number>(itemSize).fill(-Infinity);
  for (let i = 0; i < values.length; i += itemSize) {
    for (let c = 0; c < itemSize; c++) {
      const value = values[i + c];
      if (value < min[c]) min[c] = value;
      if (value > max[c]) max[c] = value;
    }
  }
  return { min, max };
}

/** glTF requires unit-length normals; leave already-unit data untouched. */
function unitNormals(values: Float32Array): Float32Array {
  let needsWork = false;
  for (let i = 0; i < values.length; i += 3) {
    const length = Math.hypot(values[i], values[i + 1], values[i + 2]);
    if (!Number.isFinite(length) || Math.abs(length - 1) > 1e-3) {
      needsWork = true;
      break;
    }
  }
  if (!needsWork) return values;

  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 3) {
    const length = Math.hypot(values[i], values[i + 1], values[i + 2]);
    if (Number.isFinite(length) && length > 1e-8) {
      out[i] = values[i] / length;
      out[i + 1] = values[i + 1] / length;
      out[i + 2] = values[i + 2] / length;
    } else {
      out[i + 2] = 1;
    }
  }
  return out;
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

function rangeIndices(
  geometry: THREE.BufferGeometry,
  start: number,
  count: number,
  vertexCount: number,
): Uint16Array | Uint32Array {
  const source = geometry.getIndex();
  const short = vertexCount <= 0x10000;
  const out = short ? new Uint16Array(count) : new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const value = source ? source.getX(start + i) : start + i;
    if (!Number.isInteger(value) || value < 0 || value >= vertexCount) {
      throw new Error(`GLB export found an out-of-range triangle index (${value}).`);
    }
    out[i] = value;
  }
  return out;
}

function materialIndex(material: THREE.Material, state: SceneState): number {
  const existing = state.materialByUuid.get(material.uuid);
  if (existing !== undefined) return existing;
  const compiled = compileMaterial(material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial);
  for (const extension of compiled.extensionsUsed) state.extensionsUsed.add(extension);
  state.materials.push(compiled.material);
  const index = state.materials.length - 1;
  state.materialByUuid.set(material.uuid, index);
  return index;
}

/** Flattens one Three.js mesh into glTF primitives, one for each material range. */
function compileMesh(mesh: THREE.Mesh, state: SceneState): number | null {
  const ranges = primitiveRanges(mesh);
  if (ranges.length === 0) return null;
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const positionAttribute = geometry.getAttribute('position');
  if (!positionAttribute) return null;
  const vertexCount = positionAttribute.count;
  if (vertexCount === 0) return null;

  const positions = attributeFloats(positionAttribute);
  const bounds = minMax(positions, 3);
  const sharedAttributes: Record<string, number> = {
    POSITION: state.binary.addAccessor(positions, {
      componentType: GLB_FLOAT,
      type: 'VEC3',
      count: vertexCount,
      target: GLB_ARRAY_BUFFER,
      min: bounds.min,
      max: bounds.max,
    }),
  };

  const normalAttribute = geometry.getAttribute('normal');
  if (normalAttribute && normalAttribute.count === vertexCount && normalAttribute.itemSize === 3) {
    const normals = unitNormals(attributeFloats(normalAttribute));
    sharedAttributes.NORMAL = state.binary.addAccessor(normals, {
      componentType: GLB_FLOAT,
      type: 'VEC3',
      count: vertexCount,
      target: GLB_ARRAY_BUFFER,
    });
  }

  const uvAttribute = geometry.getAttribute('uv');
  if (uvAttribute && uvAttribute.count === vertexCount && uvAttribute.itemSize === 2) {
    sharedAttributes.TEXCOORD_0 = state.binary.addAccessor(attributeFloats(uvAttribute), {
      componentType: GLB_FLOAT,
      type: 'VEC2',
      count: vertexCount,
      target: GLB_ARRAY_BUFFER,
    });
  }

  const colorAttribute = geometry.getAttribute('color');
  let colorAccessor: number | undefined;
  if (
    colorAttribute &&
    colorAttribute.count === vertexCount &&
    (colorAttribute.itemSize === 3 || colorAttribute.itemSize === 4) &&
    ranges.some((range) => (range.material as THREE.MeshStandardMaterial).vertexColors === true)
  ) {
    colorAccessor = state.binary.addAccessor(attributeFloats(colorAttribute), {
      componentType: GLB_FLOAT,
      type: colorAttribute.itemSize === 4 ? 'VEC4' : 'VEC3',
      count: vertexCount,
      target: GLB_ARRAY_BUFFER,
    });
  }

  const primitives: GltfPrimitive[] = [];
  for (const range of ranges) {
    const attributes: Record<string, number> = { ...sharedAttributes };
    if (colorAccessor !== undefined && (range.material as THREE.MeshStandardMaterial).vertexColors === true) {
      attributes.COLOR_0 = colorAccessor;
    }
    const indices = rangeIndices(geometry, range.start, range.count, vertexCount);
    const indexAccessor = state.binary.addAccessor(indices, {
      componentType: indices instanceof Uint16Array ? GLB_UNSIGNED_SHORT : GLB_UNSIGNED_INT,
      type: 'SCALAR',
      count: indices.length,
      target: GLB_ELEMENT_ARRAY_BUFFER,
    });
    primitives.push({
      attributes,
      indices: indexAccessor,
      material: materialIndex(range.material, state),
    });
  }

  const meshDef: GltfMesh = { primitives };
  if (mesh.name) meshDef.name = mesh.name;
  state.meshes.push(meshDef);
  return state.meshes.length - 1;
}

function compileNode(object: THREE.Object3D, state: SceneState): number {
  if (object.matrixAutoUpdate) object.updateMatrix();
  const node: GltfNode = {};
  if (object.name) node.name = object.name;
  if (!isIdentityMatrix(object.matrix.elements)) node.matrix = Array.from(object.matrix.elements);
  const index = state.nodes.push(node) - 1;
  if (object.name && !state.nodeByName.has(object.name)) state.nodeByName.set(object.name, index);

  const mesh = object as THREE.Mesh;
  if (mesh.isMesh) {
    const meshIndex = compileMesh(mesh, state);
    if (meshIndex !== null) node.mesh = meshIndex;
  }

  for (const child of object.children) {
    if (!child.visible) continue;
    const childIndex = compileNode(child, state);
    (node.children ??= []).push(childIndex);
  }
  return index;
}

/**
 * Compiles a visible Three.js object tree into glTF nodes, meshes, materials
 * and animation-target names. Transforms stay local so the node hierarchy is
 * preserved exactly, including bones and nested rig parts.
 */
export function compileScene(root: THREE.Object3D, binary: GlbBinaryBuilder): CompiledScene {
  if (!root.visible) throw new Error('GLB export needs a visible root object.');
  root.updateMatrixWorld(true);
  const state: SceneState = {
    binary,
    nodes: [],
    meshes: [],
    materials: [],
    materialByUuid: new Map(),
    nodeByName: new Map(),
    extensionsUsed: new Set(),
  };
  const rootIndex = compileNode(root, state);
  return {
    rootIndex,
    nodes: state.nodes,
    meshes: state.meshes,
    materials: state.materials,
    nodeByName: state.nodeByName,
    extensionsUsed: Array.from(state.extensionsUsed),
  };
}
