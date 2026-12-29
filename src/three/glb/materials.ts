import * as THREE from 'three';
import type { GltfMaterial } from './types';

export interface CompiledMaterial {
  material: GltfMaterial;
  /** glTF extensions this material needs in root.extensionsUsed. */
  extensionsUsed: string[];
}

/**
 * Material converter for the colour-only materials the engine builds:
 * lit MeshStandardMaterial plus unlit MeshBasicMaterial (flames, glows).
 */
export function compileMaterial(source: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial): CompiledMaterial {
  const standard = source instanceof THREE.MeshStandardMaterial ? source : null;
  const basic = source instanceof THREE.MeshBasicMaterial ? source : null;
  if (!standard && !basic) {
    throw new Error(`GLB export supports MeshStandardMaterial and MeshBasicMaterial only (got ${source.type}).`);
  }

  const textures: [string, THREE.Texture | null | undefined][] = [
    ['map', source.map],
    ['alphaMap', source.alphaMap],
    ['envMap', source.envMap],
    ['lightMap', source.lightMap],
    ['aoMap', source.aoMap],
    ['normalMap', standard?.normalMap],
    ['bumpMap', standard?.bumpMap],
    ['roughnessMap', standard?.roughnessMap],
    ['metalnessMap', standard?.metalnessMap],
    ['emissiveMap', standard?.emissiveMap],
    ['displacementMap', standard?.displacementMap],
  ];
  for (const [slot, texture] of textures) {
    if (texture) throw new Error(`GLB export does not support the "${slot}" texture slot.`);
  }

  const material: GltfMaterial = {
    pbrMetallicRoughness: {
      baseColorFactor: [source.color.r, source.color.g, source.color.b, source.opacity],
      metallicFactor: standard ? standard.metalness : 0,
      roughnessFactor: standard ? standard.roughness : 1,
    },
  };
  if (source.name) material.name = source.name;

  const extensionsUsed: string[] = [];
  if (basic) {
    material.extensions = { KHR_materials_unlit: {} };
    extensionsUsed.push('KHR_materials_unlit');
  }

  if (standard) {
    const emissive = standard.emissive;
    if (Math.max(emissive.r, emissive.g, emissive.b) > 0) {
      material.emissiveFactor = [emissive.r, emissive.g, emissive.b];
      if (standard.emissiveIntensity !== 1) {
        material.extensions = {
          ...(material.extensions ?? {}),
          KHR_materials_emissive_strength: { emissiveStrength: standard.emissiveIntensity },
        };
        extensionsUsed.push('KHR_materials_emissive_strength');
      }
    }
  }

  if (source.transparent) {
    material.alphaMode = 'BLEND';
  } else if (source.alphaTest > 0) {
    material.alphaMode = 'MASK';
    material.alphaCutoff = source.alphaTest;
  }
  if (source.side === THREE.DoubleSide) material.doubleSided = true;

  return { material, extensionsUsed };
}
