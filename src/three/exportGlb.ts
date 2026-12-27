import type { AnimationClip } from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { ModelSpec } from '../types';
import { buildModel, disposeModel } from './procedural';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'frostform-model';
}

export async function exportModelToGLB(spec: ModelSpec): Promise<void> {
  const root = buildModel(spec);
  root.updateMatrixWorld(true);
  const animations = (root.userData.animations as AnimationClip[] | undefined) ?? [];
  const exporter = new GLTFExporter();
  try {
    const result = (await exporter.parseAsync(root, { binary: true, onlyVisible: true, animations })) as ArrayBuffer;
    const blob = new Blob([result], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(spec.title)}.glb`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  } finally {
    disposeModel(root);
  }
}
