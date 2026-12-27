import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ModelSpec } from '../types';
import { buildModel, disposeModel } from './procedural';
import { RIG_CLIP_INFO } from './rig';

export interface SpriteSheetResult {
  dataUrl: string;
  width: number;
  height: number;
  cols: number;
  rows: number;
  cell: number;
  frames: number;
  labels: string[];
  loop: boolean[];
}

export const TURNAROUND_LABELS = [
  'Front', 'Front-Left', 'Left', 'Back-Left', 'Back', 'Back-Right', 'Right', 'Front-Right',
];

const sheetCache = new Map<string, SpriteSheetResult>();
const turnCache = new Map<string, SpriteSheetResult>();

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  dispose: () => void;
}

function createStage(spec: ModelSpec, cell: number, half: number, centerY: number): Stage {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(cell, cell, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xe4efff, 0x2a2620, 0.62));
  const key = new THREE.DirectionalLight(0xfff3e0, 2.3);
  key.position.set(3.5, 6, 6.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9adfff, 1.35);
  rim.position.set(-5, 3.5, -4);
  scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffc08a, 0.3);
  warm.position.set(4, 1.5, -5);
  scene.add(warm);

  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 40);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  const root = buildModel(spec);
  root.position.set(0, -centerY, 0);
  root.updateMatrixWorld(true);
  scene.add(root);

  const clips = (root.userData.animations as THREE.AnimationClip[] | undefined) ?? [];
  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  clips.forEach((clip, index) => {
    const action = mixer.clipAction(clip);
    const info = RIG_CLIP_INFO.find((item) => item.name === clip.name) ?? RIG_CLIP_INFO[index];
    if (info && !info.loop) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[clip.name] = action;
  });

  const dispose = () => {
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    disposeModel(root);
    envTexture.dispose();
    renderer.dispose();
  };
  return { renderer, scene, camera, root, mixer, actions, dispose };
}

function drawBlob(ctx: CanvasRenderingContext2D, x: number, groundY: number, cell: number, scale = 1): void {
  const rx = cell * 0.24 * scale;
  const ry = cell * 0.052 * scale;
  const cx = x + cell / 2;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, 'rgba(3, 8, 7, 0.46)');
  grad.addColorStop(0.55, 'rgba(3, 8, 7, 0.22)');
  grad.addColorStop(1, 'rgba(3, 8, 7, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function groundPixel(half: number, centerY: number, cell: number): number {
  return ((1 + centerY / half) / 2) * cell;
}

/**
 * Render every clip into a transparent PNG sprite sheet.
 * Rows follow the clip order: Idle, Walk, Run, Jump, Wave, Attack.
 */
export async function renderSpriteSheet(spec: ModelSpec): Promise<SpriteSheetResult> {
  const key = spec.id;
  const cached = sheetCache.get(key);
  if (cached) return cached;
  await new Promise((resolve) => window.setTimeout(resolve, 30));

  const cell = 256;
  const frames = 8;
  const rows = RIG_CLIP_INFO.length;
  const half = 1.95;
  const centerY = 1.6;
  const stage = createStage(spec, cell, half, centerY);
  const { renderer, scene, camera, root, mixer, actions } = stage;

  const sheet = document.createElement('canvas');
  sheet.width = frames * cell;
  sheet.height = rows * cell;
  const ctx = sheet.getContext('2d');
  if (!ctx) {
    stage.dispose();
    throw new Error('2D canvas is not available.');
  }

  renderer.render(scene, camera);
  const groundY = groundPixel(half, centerY, cell);

  RIG_CLIP_INFO.forEach((info, row) => {
    const action = actions[info.name];
    mixer.stopAllAction();
    if (action) action.reset().setEffectiveWeight(1).play();
    for (let col = 0; col < frames; col++) {
      const p = info.loop ? col / frames : col / (frames - 1);
      mixer.setTime(p * info.duration);
      root.updateMatrixWorld(true);
      renderer.render(scene, camera);
      const x = col * cell;
      const y = row * cell;
      drawBlob(ctx, x, y + groundY, cell, info.name === 'Jump' ? 0.85 : 1);
      ctx.drawImage(renderer.domElement, x, y, cell, cell);
    }
  });

  stage.dispose();
  const result: SpriteSheetResult = {
    dataUrl: sheet.toDataURL('image/png'),
    width: sheet.width,
    height: sheet.height,
    cols: frames,
    rows,
    cell,
    frames,
    labels: RIG_CLIP_INFO.map((item) => item.label),
    loop: RIG_CLIP_INFO.map((item) => item.loop),
  };
  sheetCache.set(key, result);
  return result;
}

/** Render eight evenly spaced views from front to back and around. */
export async function renderTurnaround(spec: ModelSpec): Promise<SpriteSheetResult> {
  const key = spec.id;
  const cached = turnCache.get(key);
  if (cached) return cached;
  await new Promise((resolve) => window.setTimeout(resolve, 30));

  const cell = 384;
  const cols = 8;
  const half = 1.75;
  const centerY = 1.3;
  const stage = createStage(spec, cell, half, centerY);
  const { renderer, scene, camera, root, mixer, actions } = stage;

  const sheet = document.createElement('canvas');
  sheet.width = cols * cell;
  sheet.height = cell;
  const ctx = sheet.getContext('2d');
  if (!ctx) {
    stage.dispose();
    throw new Error('2D canvas is not available.');
  }
  renderer.render(scene, camera);
  const idle = actions.Idle;
  mixer.stopAllAction();
  if (idle) {
    idle.reset().setEffectiveWeight(1).play();
    mixer.setTime(0.35);
  }
  const groundY = groundPixel(half, centerY, cell);
  for (let col = 0; col < cols; col++) {
    root.rotation.y = -col * (Math.PI / 4);
    root.updateMatrixWorld(true);
    renderer.render(scene, camera);
    const x = col * cell;
    drawBlob(ctx, x, groundY, cell, 0.94);
    ctx.drawImage(renderer.domElement, x, 0, cell, cell);
  }

  stage.dispose();
  const result: SpriteSheetResult = {
    dataUrl: sheet.toDataURL('image/png'),
    width: sheet.width,
    height: sheet.height,
    cols,
    rows: 1,
    cell,
    frames: cols,
    labels: TURNAROUND_LABELS,
    loop: [true],
  };
  turnCache.set(key, result);
  return result;
}

/** Save a PNG data URL from a transparent sprite sheet. */
export function downloadSpritePng(result: SpriteSheetResult, filename: string): void {
  const link = document.createElement('a');
  link.href = result.dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
