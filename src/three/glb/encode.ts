import type * as THREE from 'three';
import { compileAnimations } from './animations';
import { GlbBinaryBuilder, packGlb } from './binary';
import { compileScene } from './scene';
import type { GltfDocument } from './types';

export interface GlbEncodeOptions {
  /** Clips to bake into the file. Tracks target nodes by name. */
  animations?: readonly THREE.AnimationClip[];
  /** Generator label written to asset.generator. */
  generator?: string;
}

export const GLB_GENERATOR = 'Frostform GLB compiler 1.0';

/**
 * Custom binary glTF 2.0 encoder for Frostform.
 *
 * It runs the same way in the browser and in Node (no DOM APIs or FileReader),
 * and writes only the features the procedural engine produces:
 * - a single scene with the full node hierarchy and local matrices
 * - indexed triangle primitives with float positions, normals and optional vertex colours
 * - colour-only metallic-roughness materials (with KHR_materials_emissive_strength)
 * - node transform animations for rigged characters
 *
 * Output is deterministic: the same scene and clips always produce identical bytes.
 */
export function encodeGlb(root: THREE.Object3D, options: GlbEncodeOptions = {}): Uint8Array<ArrayBuffer> {
  const binary = new GlbBinaryBuilder();
  const scene = compileScene(root, binary);
  const animations = compileAnimations(options.animations ?? [], binary, scene.nodeByName);
  const bin = binary.finish();

  const document: GltfDocument = {
    asset: {
      version: '2.0',
      generator: options.generator ?? GLB_GENERATOR,
    },
    scene: 0,
    scenes: [{ nodes: [scene.rootIndex] }],
    nodes: scene.nodes,
  };
  if (scene.meshes.length > 0) document.meshes = scene.meshes;
  if (scene.materials.length > 0) document.materials = scene.materials;
  if (animations.length > 0) document.animations = animations;
  if (binary.accessors.length > 0) {
    document.accessors = binary.accessors;
    document.bufferViews = binary.bufferViews;
    document.buffers = [{ byteLength: bin.byteLength }];
  }
  if (scene.extensionsUsed.length > 0) document.extensionsUsed = scene.extensionsUsed;

  return packGlb(document, bin);
}
