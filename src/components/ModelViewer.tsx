import { useEffect, useId, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ModelSpec, ModelStats, ShadingMode } from '../types';
import type { RigClipName } from '../three/rig';
import { PRINT_ZONE_UNITS, buildModel, computeStats, disposeModel } from '../three/procedural';
import { FamilyGlyph } from './Brand';

export interface ViewerApi {
  capture: () => string | null;
  reset: () => void;
  getCanvas: () => HTMLCanvasElement | null;
}

interface ModelViewerProps {
  spec: ModelSpec;
  shading?: ShadingMode;
  autoRotate?: boolean;
  showGrid?: boolean;
  /** Show the 100 mm print-zone box around the model. */
  showZone?: boolean;
  animate?: boolean;
  clip?: RigClipName;
  interactive?: boolean;
  compact?: boolean;
  /** ID of the element that holds a short text description of the model. */
  describedBy?: string;
  /** When set (0..1), the model assembles progressively like a live build. */
  reveal?: number;
  className?: string;
  onStats?: (stats: ModelStats) => void;
  onReady?: (api: ViewerApi) => void;
}

interface SpinPart {
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

const CLAY_MAT = new THREE.MeshStandardMaterial({ color: '#d9d3c7', roughness: 0.86, metalness: 0.02 });
const WIRE_MAT = new THREE.MeshBasicMaterial({ color: '#b9ff5e', wireframe: true, transparent: true, opacity: 0.78 });
const NORMAL_MAT = new THREE.MeshNormalMaterial({ flatShading: false });
const BUILD_MAT = new THREE.MeshStandardMaterial({
  color: '#a9d6ee', roughness: 0.4, metalness: 0.28, emissive: '#1f7396', emissiveIntensity: 0.3,
});

function materialForShading(mesh: THREE.Mesh, mode: ShadingMode): THREE.Material | undefined {
  const original = mesh.userData.originalMaterial as THREE.Material | undefined;
  if (!original) return undefined;
  if (mode === 'textured') return original;
  if (mode === 'clay') return CLAY_MAT;
  if (mode === 'wireframe') return WIRE_MAT;
  return NORMAL_MAT;
}

function applyShading(root: THREE.Object3D, mode: ShadingMode) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const next = materialForShading(mesh, mode);
    if (next) mesh.material = next;
  });
}

/** Order every mesh bottom-to-top so a live build rises from the base. */
function prepareBuild(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const box = new THREE.Box3();
  const mid = new THREE.Vector3();
  const ys = meshes.map((mesh) => {
    box.setFromObject(mesh);
    box.getCenter(mid);
    return mid.y;
  });
  let minY = Infinity;
  let maxY = -Infinity;
  for (const y of ys) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  meshes.forEach((mesh, i) => {
    const heightOrder = maxY > minY ? (ys[i] - minY) / (maxY - minY) : 0;
    const listOrder = meshes.length > 1 ? i / (meshes.length - 1) : 0;
    mesh.userData.buildOrder = Math.min(1, Math.max(0, heightOrder * 0.82 + listOrder * 0.18));
    mesh.userData.baseScale = mesh.scale.clone();
    delete mesh.userData.buildSeenAt;
  });
}

function updateBuild(root: THREE.Object3D, reveal: number, shading: ShadingMode, nowMs: number) {
  const r = Math.max(0, Math.min(1, reveal));
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.buildOrder === undefined) return;
    const order = mesh.userData.buildOrder as number;
    // Geometry rises from the base (3%..57%), then materials sweep in (66%..92%).
    const visible = r >= 0.03 + order * 0.54 || r >= 0.999;
    if (mesh.visible !== visible) mesh.visible = visible;
    if (!visible) return;
    const base = mesh.userData.baseScale as THREE.Vector3 | undefined;
    if (base) {
      if (mesh.userData.buildSeenAt === undefined) mesh.userData.buildSeenAt = nowMs;
      const k = Math.min(1, (nowMs - (mesh.userData.buildSeenAt as number)) / 240);
      const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh === true;
      const pop = skinned || k >= 1 ? 1 : 0.74 + 0.26 * (1 - Math.pow(1 - k, 3));
      mesh.scale.copy(base).multiplyScalar(pop);
    }
    const nextMat = r >= 0.66 + order * 0.26 ? materialForShading(mesh, shading) : BUILD_MAT;
    if (nextMat && mesh.material !== nextMat) mesh.material = nextMat;
  });
}

function restoreBuild(root: THREE.Object3D, shading: ShadingMode) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.buildOrder === undefined) return;
    mesh.visible = true;
    const base = mesh.userData.baseScale as THREE.Vector3 | undefined;
    if (base) mesh.scale.copy(base);
    delete mesh.userData.buildSeenAt;
    const nextMat = materialForShading(mesh, shading);
    if (nextMat) mesh.material = nextMat;
  });
}

function restoreOriginalMaterials(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.originalMaterial) {
      mesh.material = mesh.userData.originalMaterial;
    }
  });
}

export function ModelViewer({
  spec,
  shading = 'textured',
  autoRotate = true,
  showGrid = true,
  showZone = true,
  animate = true,
  clip = 'Idle',
  interactive = true,
  compact = false,
  describedBy,
  reveal,
  className = '',
  onStats,
  onReady,
}: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rootRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const zoneRef = useRef<THREE.Group | null>(null);
  const glowRingRef = useRef<THREE.Mesh | null>(null);
  const envTextureRef = useRef<THREE.Texture | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const onStatsRef = useRef(onStats);
  const onReadyRef = useRef(onReady);
  const manualOrbitRef = useRef(false);
  const helpId = useId();
  const [failed, setFailed] = useState(false);

  const stateRef = useRef<{
    shading: ShadingMode; autoRotate: boolean; showGrid: boolean; showZone: boolean; animate: boolean;
    interactive: boolean; clip: RigClipName; reveal?: number;
  }>({ shading, autoRotate, showGrid, showZone, animate, interactive, clip, reveal });
  onStatsRef.current = onStats;
  onReadyRef.current = onReady;

  // Keep the animation loop in sync with the latest props.
  useEffect(() => {
    stateRef.current = { shading, autoRotate, showGrid, showZone, animate, interactive, clip, reveal };
    const controls = controlsRef.current;
    if (controls) {
      controls.enabled = interactive;
      controls.autoRotate = autoRotate && interactive && !manualOrbitRef.current;
    }
  }, [shading, autoRotate, showGrid, showZone, animate, interactive, clip, reveal]);

  // A fresh turntable toggle lets auto-rotate resume after keyboard orbit or zoom.
  useEffect(() => {
    manualOrbitRef.current = false;
  }, [autoRotate]);

  // Initialise the renderer, scene, camera, environment and stage.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Small embedded viewers get the full treatment (environment map + higher
    // pixel ratio). Large interactive viewers skip the environment map and cap
    // the pixel ratio so orbiting stays smooth on software GL and laptops.
    const useEnv = !interactive;
    const pixelRatio = interactive
      ? Math.min(window.devicePixelRatio || 1, 1.25)
      : Math.min(window.devicePixelRatio || 1, 1.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setFailed(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'model-viewer__canvas';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    if (useEnv) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const environment = new RoomEnvironment();
        const envTexture = pmrem.fromScene(environment, 0.04).texture;
        scene.environment = envTexture;
        scene.environmentIntensity = 0.72;
        envTextureRef.current = envTexture;
        pmrem.dispose();
      } catch {
        // Lighting still works without an environment map.
      }
    }

    const hemi = new THREE.HemisphereLight(0xd7e8ff, 0x1c1612, 1.12);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff2df, 2.8);
    key.position.set(4.5, 7.5, 5.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -5.5;
    key.shadow.camera.right = 5.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -2.5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.target.position.set(0, 1.2, 0);
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x86d9ff, 2.1);
    rim.position.set(-5.5, 3.5, -4.5);
    scene.add(rim);
    const warm = new THREE.DirectionalLight(0xffb27a, 0.95);
    warm.position.set(3.5, 1.6, -5);
    scene.add(warm);

    const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 60);
    camera.position.set(4.4, 3.05, 5.75);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.18, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 9.6;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.7;
    controls.autoRotateSpeed = 1.25;
    controls.enabled = stateRef.current.interactive;
    controls.autoRotate = stateRef.current.autoRotate && stateRef.current.interactive;
    controls.update();
    controlsRef.current = controls;

    const rotateView = (dTheta: number, dPhi: number) => {
      manualOrbitRef.current = true;
      controls.autoRotate = false;
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      spherical.theta += dTheta;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi + dPhi, controls.minPolarAngle, controls.maxPolarAngle);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    };
    const zoomView = (factor: number) => {
      manualOrbitRef.current = true;
      controls.autoRotate = false;
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    };
    const resetView = () => {
      camera.position.set(4.4, 3.05, 5.75);
      controls.target.set(0, 1.18, 0);
      camera.lookAt(controls.target);
      controls.update();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!stateRef.current.interactive) return;
      const step = Math.PI / 12;
      let handled = true;
      switch (event.key) {
        case 'ArrowLeft': rotateView(-step, 0); break;
        case 'ArrowRight': rotateView(step, 0); break;
        case 'ArrowUp': rotateView(0, -step); break;
        case 'ArrowDown': rotateView(0, step); break;
        case '+': case '=': zoomView(0.88); break;
        case '-': case '_': zoomView(1 / 0.88); break;
        case 'Home': resetView(); break;
        default: handled = false;
      }
      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    renderer.domElement.addEventListener('keydown', onKeyDown);

    // Stage: pedestal, glow ring, shadow catcher and grid.
    const stage = new THREE.Group();
    const platformMat = new THREE.MeshStandardMaterial({
      color: '#1b1e26', roughness: useEnv ? 0.34 : 0.44, metalness: useEnv ? 0.72 : 0.3,
    });
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.76, 0.14, 64), platformMat);
    platform.position.y = -0.075;
    platform.receiveShadow = true;
    platform.castShadow = true;
    stage.add(platform);
    const topMat = new THREE.MeshStandardMaterial({
      color: '#2a2e39', roughness: useEnv ? 0.52 : 0.55, metalness: useEnv ? 0.42 : 0.24,
    });
    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.49, 1.56, 0.03, 64), topMat);
    topDisc.position.y = 0;
    topDisc.receiveShadow = true;
    stage.add(topDisc);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#b9c6d6', roughness: useEnv ? 0.24 : 0.3, metalness: useEnv ? 0.92 : 0.62,
    });
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.018, 8, 80), rimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.004;
    stage.add(rimRing);
    const glowMat = new THREE.MeshBasicMaterial({
      color: '#7af3d0', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1.79, 0.012, 8, 88), glowMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.062;
    stage.add(glowRing);
    glowRingRef.current = glowRing;

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 48),
      new THREE.ShadowMaterial({ opacity: 0.3 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.147;
    shadowPlane.receiveShadow = true;
    stage.add(shadowPlane);

    const grid = new THREE.GridHelper(10, 20, 0x9af2dc, 0x556079);
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.18;
    gridMaterial.depthWrite = false;
    grid.position.y = -0.148;
    grid.visible = stateRef.current.showGrid;
    stage.add(grid);
    gridRef.current = grid;

    // Print-zone box: 100 mm on each side. The model scales inside it to the chosen size.
    const zone = new THREE.Group();
    const zoneMat = new THREE.LineBasicMaterial({ color: 0x7af3d0, transparent: true, opacity: 0.42 });
    const zoneBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(PRINT_ZONE_UNITS, PRINT_ZONE_UNITS, PRINT_ZONE_UNITS)),
      zoneMat,
    );
    zoneBox.position.y = PRINT_ZONE_UNITS / 2;
    zone.add(zoneBox);
    const zoneFloor = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(PRINT_ZONE_UNITS, PRINT_ZONE_UNITS)),
      zoneMat,
    );
    zoneFloor.rotation.x = -Math.PI / 2;
    zoneFloor.position.y = 0.006;
    zone.add(zoneFloor);
    zone.visible = stateRef.current.interactive && stateRef.current.showZone;
    stage.add(zone);
    zoneRef.current = zone;

    scene.add(stage);

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    let raf = 0;
    const clock = new THREE.Clock();
    const frameGap = interactive ? 1000 / 30 : 1000 / 40;
    let lastFrame = 0;
    const tick = (nowMs: number) => {
      raf = requestAnimationFrame(tick);
      if (nowMs - lastFrame < frameGap) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      lastFrame = nowMs;
      const t = clock.elapsedTime;
      const state = stateRef.current;

      const root = rootRef.current;
      if (root) {
        if (typeof state.reveal === 'number') {
          updateBuild(root, state.reveal, state.shading, nowMs);
        }
        if (root.userData.rig) {
          // Rigged characters are posed by their animation mixer.
          if (state.animate) mixerRef.current?.update(dt);
        } else {
          const baseY = (root.userData.baseY as number | undefined) ?? 0.02;
          root.position.y = baseY + (state.animate ? Math.sin(t * 1.05) * 0.032 : 0);
          const spinParts = root.userData.spinParts as SpinPart[] | undefined;
          if (spinParts && state.animate) {
            for (const part of spinParts) {
              part.object.rotation[part.axis] += part.speed * dt;
            }
          }
        }
      }

      const gridHelper = gridRef.current;
      if (gridHelper) gridHelper.visible = state.showGrid;
      const zoneGroup = zoneRef.current;
      if (zoneGroup) zoneGroup.visible = state.interactive && state.showZone;
      const ring = glowRingRef.current;
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.4 + Math.sin(t * 1.8) * 0.16;
        ring.rotation.z = t * 0.1;
      }

      if (controlsRef.current) {
        const controls = controlsRef.current;
        const autoSpin = state.autoRotate && !manualOrbitRef.current;
        controls.enabled = state.interactive;
        controls.autoRotate = autoSpin && state.interactive;
        if (autoSpin && !state.interactive) {
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.32);
          camera.position.copy(controls.target).add(offset);
          camera.lookAt(controls.target);
        }
        controls.update();
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    onReadyRef.current?.({
      capture: () => {
        if (rootRef.current) renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
      reset: resetView,
      getCanvas: () => renderer.domElement,
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('keydown', onKeyDown);
      controls.dispose();
      if (rootRef.current) {
        if (mixerRef.current) {
          mixerRef.current.stopAllAction();
          mixerRef.current.uncacheRoot(rootRef.current);
        }
        restoreOriginalMaterials(rootRef.current);
        disposeModel(rootRef.current);
        scene.remove(rootRef.current);
        rootRef.current = null;
      }
      mixerRef.current = null;
      actionsRef.current = {};
      currentActionRef.current = null;
      stage.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh || (o as THREE.LineSegments).isLineSegments) {
          (mesh.geometry as THREE.BufferGeometry | undefined)?.dispose();
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((m) => m?.dispose());
        }
      });
      envTextureRef.current?.dispose();
      envTextureRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      gridRef.current = null;
      zoneRef.current = null;
      glowRingRef.current = null;
    };
  }, []);

  // Keep the canvas accessible name, role, description and tab stop in sync with props.
  useEffect(() => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `3D model preview of ${spec.title}`);
    const ids = [describedBy, interactive ? helpId : ''].filter(Boolean).join(' ');
    if (ids) canvas.setAttribute('aria-describedby', ids);
    else canvas.removeAttribute('aria-describedby');
    if (interactive) canvas.setAttribute('tabindex', '0');
    else canvas.removeAttribute('tabindex');
  }, [spec.title, interactive, describedBy, helpId]);

  // Build and show the current model.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (mixerRef.current && rootRef.current) {
      mixerRef.current.stopAllAction();
      mixerRef.current.uncacheRoot(rootRef.current);
    }
    mixerRef.current = null;
    actionsRef.current = {};
    currentActionRef.current = null;
    if (rootRef.current) {
      restoreOriginalMaterials(rootRef.current);
      scene.remove(rootRef.current);
      disposeModel(rootRef.current);
      rootRef.current = null;
    }

    const root = buildModel(spec);
    root.position.y = 0.02;
    root.userData.baseY = 0.02;
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.userData.originalMaterial = mesh.material;
    });
    applyShading(root, stateRef.current.shading);
    scene.add(root);
    rootRef.current = root;

    // Live build preview: hide the model until the reveal progresses.
    const buildingNow = typeof stateRef.current.reveal === 'number';
    if (buildingNow) {
      prepareBuild(root);
      updateBuild(root, stateRef.current.reveal as number, stateRef.current.shading, performance.now());
      root.userData.wasBuilding = true;
    }

    let mixer: THREE.AnimationMixer | null = null;
    if (root.userData.rig) {
      const clips = (root.userData.animations as THREE.AnimationClip[] | undefined) ?? [];
      mixer = new THREE.AnimationMixer(root);
      const actions: Record<string, THREE.AnimationAction> = {};
      clips.forEach((item) => {
        actions[item.name] = mixer!.clipAction(item);
      });
      actionsRef.current = actions;
      mixerRef.current = mixer;
      const first = actions[stateRef.current.clip] ?? actions.Idle ?? Object.values(actions)[0];
      if (first) {
        first.reset().setEffectiveWeight(1).play();
        currentActionRef.current = first;
        mixer.update(0);
      }
    }

    const ring = glowRingRef.current;
    if (ring) {
      const color = new THREE.Color(spec.colors[2]).lerp(new THREE.Color('#b8ff5c'), 0.45);
      (ring.material as THREE.MeshBasicMaterial).color.copy(color);
    }

    // Zone color: amber when the model sticks out of the 100 mm print zone.
    const zoneGroup = zoneRef.current;
    if (zoneGroup) {
      const bounds = new THREE.Box3().setFromObject(root);
      const overflow = Math.max(-bounds.min.x, bounds.max.x, -bounds.min.z, bounds.max.z) > PRINT_ZONE_UNITS / 2 + 0.08
        || bounds.max.y > PRINT_ZONE_UNITS + 0.08;
      const zoneMat = zoneGroup.children[0] instanceof THREE.LineSegments
        ? zoneGroup.children[0].material as THREE.LineBasicMaterial
        : null;
      zoneMat?.color.set(overflow ? '#ffb86b' : '#7af3d0');
    }
    if (!buildingNow) onStatsRef.current?.(computeStats(root));

    return () => {
      if (rootRef.current === root) {
        if (mixer) {
          mixer.stopAllAction();
          mixer.uncacheRoot(root);
        }
        if (mixerRef.current === mixer) {
          mixerRef.current = null;
          actionsRef.current = {};
          currentActionRef.current = null;
        }
        restoreOriginalMaterials(root);
        scene.remove(root);
        disposeModel(root);
        rootRef.current = null;
      }
    };
  }, [spec]);

  // Switch shading mode, or hand the model over once the live build finishes.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (typeof reveal === 'number') return; // the render loop drives the build look
    const wasBuilding = Boolean(root.userData.wasBuilding);
    restoreBuild(root, shading);
    applyShading(root, shading);
    if (wasBuilding) {
      root.userData.wasBuilding = false;
      onStatsRef.current?.(computeStats(root));
    }
  }, [reveal, shading]);

  // Switch the active animation clip for rigged characters.
  useEffect(() => {
    const mixer = mixerRef.current;
    const next = actionsRef.current[clip];
    if (!mixer || !next || next === currentActionRef.current) return;
    const prev = currentActionRef.current;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
    if (stateRef.current.animate) {
      next.play();
      if (prev && prev !== next) next.crossFadeFrom(prev, 0.18, false);
    } else {
      if (prev && prev !== next) prev.stop();
      next.play();
    }
    currentActionRef.current = next;
    mixer.update(0);
  }, [clip]);

  return (
    <div ref={containerRef} className={`model-viewer${compact ? ' model-viewer--compact' : ''} ${className}`}>
      {interactive && (
        <span id={helpId} className="sr-only">
          Rotate with the arrow keys, zoom with plus and minus, and press Home to reset the view.
        </span>
      )}
      {failed && (
        <div className="model-viewer__fallback">
          <FamilyGlyph family={spec.family} size={48} />
          <span>WebGL preview is not available in this browser.</span>
        </div>
      )}
    </div>
  );
}
