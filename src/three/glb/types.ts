/**
 * Minimal glTF 2.0 document model for the Frostform GLB compiler.
 * Only the features the procedural engine emits are described here.
 */

export interface GltfAsset {
  version: '2.0';
  generator: string;
}

export interface GltfScene {
  nodes: number[];
}

export interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: number[];
}

export interface GltfPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
}

export interface GltfMesh {
  name?: string;
  primitives: GltfPrimitive[];
}

export interface GltfMaterial {
  name?: string;
  pbrMetallicRoughness: {
    baseColorFactor?: [number, number, number, number];
    metallicFactor: number;
    roughnessFactor: number;
  };
  emissiveFactor?: [number, number, number];
  alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND';
  alphaCutoff?: number;
  doubleSided?: boolean;
  extensions?: Record<string, Record<string, number>>;
}

export interface GltfBufferView {
  buffer: 0;
  byteOffset: number;
  byteLength: number;
  target?: number;
}

export type GltfAccessorType = 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4';

export interface GltfAccessor {
  bufferView: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: GltfAccessorType;
  min?: number[];
  max?: number[];
  normalized?: boolean;
}

export interface GltfAnimationSampler {
  input: number;
  output: number;
  interpolation?: 'LINEAR' | 'STEP';
}

export interface GltfAnimationChannel {
  sampler: number;
  target: {
    node: number;
    path: 'translation' | 'rotation' | 'scale';
  };
}

export interface GltfAnimation {
  name?: string;
  samplers: GltfAnimationSampler[];
  channels: GltfAnimationChannel[];
}

export interface GltfDocument {
  asset: GltfAsset;
  scene: number;
  scenes: GltfScene[];
  nodes: GltfNode[];
  meshes?: GltfMesh[];
  materials?: GltfMaterial[];
  animations?: GltfAnimation[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  buffers?: { byteLength: number }[];
  extensionsUsed?: string[];
}
