import * as THREE from 'three';
import { GLB_FLOAT, type GlbBinaryBuilder } from './binary';
import type { GltfAnimation, GltfAnimationChannel, GltfAnimationSampler } from './types';

type AnimationPath = 'translation' | 'rotation' | 'scale';

const PATH_BY_PROPERTY: Record<string, AnimationPath> = {
  position: 'translation',
  quaternion: 'rotation',
  scale: 'scale',
};

const SIZE_BY_PATH: Record<AnimationPath, number> = {
  translation: 3,
  rotation: 4,
  scale: 3,
};

/**
 * Bakes Three.js animation clips into glTF channels.
 * Each track is resolved to its target node by name, and shared time arrays
 * are written once so multi-bone clips do not repeat their keyframe times.
 */
export function compileAnimations(
  clips: readonly THREE.AnimationClip[],
  binary: GlbBinaryBuilder,
  nodeByName: ReadonlyMap<string, number>,
): GltfAnimation[] {
  const animations: GltfAnimation[] = [];
  const timeAccessors = new Map<Float32Array, number>();

  for (const clip of clips) {
    const samplers: GltfAnimationSampler[] = [];
    const channels: GltfAnimationChannel[] = [];

    for (const track of clip.tracks) {
      const binding = THREE.PropertyBinding.parseTrackName(track.name);
      const path = PATH_BY_PROPERTY[binding.propertyName];
      const node = nodeByName.get(binding.nodeName);
      if (!path || node === undefined) continue;

      const times = track.times as Float32Array;
      const values = track.values as Float32Array;
      const valueSize = values.length / Math.max(1, times.length);
      if (times.length === 0 || valueSize !== SIZE_BY_PATH[path]) continue;
      if (values.length !== times.length * valueSize) continue;

      let input = timeAccessors.get(times);
      if (input === undefined) {
        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < times.length; i++) {
          if (times[i] < min) min = times[i];
          if (times[i] > max) max = times[i];
        }
        input = binary.addAccessor(times, {
          componentType: GLB_FLOAT,
          type: 'SCALAR',
          count: times.length,
          min: [min],
          max: [max],
        });
        timeAccessors.set(times, input);
      }

      const output = binary.addAccessor(values, {
        componentType: GLB_FLOAT,
        type: path === 'rotation' ? 'VEC4' : 'VEC3',
        count: times.length,
      });
      const interpolation = track.getInterpolation() === THREE.InterpolateDiscrete ? 'STEP' : 'LINEAR';
      samplers.push({ input, output, interpolation });
      channels.push({
        sampler: samplers.length - 1,
        target: { node, path },
      });
    }

    if (channels.length > 0) {
      animations.push({
        name: clip.name || `clip_${animations.length}`,
        samplers,
        channels,
      });
    }
  }

  return animations;
}
