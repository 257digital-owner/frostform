import type { AnimationClip } from 'three';
import type { ModelSpec } from '../types';
import { buildModel, disposeModel } from './procedural';
import { build3MF, buildBinarySTL, buildOBJ, collectCadTriangles } from './exportCad';
import { hasTurnaroundViews } from './imageGrid';
import { encodeGlb } from './glb/encode';
import { buildGameReadyMesh } from './gameMesh';

export type ExportFormat = 'GLB' | 'GAME' | 'STL' | 'OBJ' | '3MF';

export const CAD_FORMATS: ExportFormat[] = ['STL', '3MF', 'OBJ'];

const EXPORT_FORMATS: ExportFormat[] = ['GLB', 'GAME', 'STL', 'OBJ', '3MF'];

export function isExportFormat(value: string): value is ExportFormat {
  return (EXPORT_FORMATS as string[]).includes(value);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'frostform-model';
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export async function exportModel(
  spec: ModelSpec,
  format: ExportFormat,
  options: { triangleBudget?: number } = {},
): Promise<{ filename: string; triangles?: number }> {
  const root = buildModel(spec);
  root.updateMatrixWorld(true);
  try {
    if (format === 'GAME') {
      const filename = `${slugify(spec.title)}-game.glb`;
      const game = buildGameReadyMesh(root, { triangleBudget: options.triangleBudget });
      try {
        const result = encodeGlb(game.mesh);
        downloadBlob(new Blob([result], { type: 'model/gltf-binary' }), filename);
        return { filename, triangles: game.stats.triangles };
      } finally {
        game.mesh.geometry.dispose();
        const materials = Array.isArray(game.mesh.material) ? game.mesh.material : [game.mesh.material];
        materials.forEach((material) => material.dispose());
      }
    }

    const filename = `${slugify(spec.title)}.${format.toLowerCase()}`;
    if (format === 'GLB') {
      const animations = (root.userData.animations as AnimationClip[] | undefined) ?? [];
      const result = encodeGlb(root, { animations });
      downloadBlob(new Blob([result], { type: 'model/gltf-binary' }), filename);
      return { filename };
    }

    if (spec.family === 'relief' && spec.imageModel && !hasTurnaroundViews(spec.imageModel)) {
      // Image reliefs stand upright in the viewer. Lay them flat for CAD so the image
      // sits on the print bed and fills the full 100 mm footprint. Turnaround forms
      // are true 3D models and keep their standing pose.
      root.rotation.x = -Math.PI / 2;
      root.updateMatrixWorld(true);
    }
    const mesh = collectCadTriangles(root, spec.rescale?.sizeMm ?? 100);
    if (format === 'STL') downloadBlob(buildBinarySTL(mesh, spec.title), filename);
    else if (format === 'OBJ') downloadBlob(buildOBJ(mesh, spec.title), filename);
    else downloadBlob(build3MF(mesh, spec.title), filename);
    return { filename };
  } finally {
    disposeModel(root);
  }
}

export async function exportModelToGLB(spec: ModelSpec): Promise<void> {
  await exportModel(spec, 'GLB');
}
