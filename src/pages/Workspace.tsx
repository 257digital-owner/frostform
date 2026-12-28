import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box, Camera, Check, CircleDot, Compass, Film, Folder, FolderOpen, Grid3X3,
  HelpCircle, History, Image as ImageIcon, Images, Layers, LoaderCircle, Maximize2, Minimize2,
  Orbit, Pause, PersonStanding, Play, Printer, RotateCcw, Ruler, Settings, Share2, Sparkles, Upload,
} from 'lucide-react';
import { ENGINE_OPTIONS, FAMILY_LABEL, STYLE_OPTIONS } from '../data';
import { useApp } from '../context/AppContext';
import { DEFAULT_RESCALE } from '../types';
import type { ModelDetail, ModelRescale, ModelSpec, ModelStats, ModelStyle, ReliefStyle, RigArchetype, ShadingMode, ShapeFamily } from '../types';
import { FrostformLogo } from '../components/Brand';
import { ModelViewer, type ViewerApi } from '../components/ModelViewer';
import { detectFamily, generateModelSpec } from '../three/procedural';
import { exportModel, isExportFormat, slugify, type ExportFormat } from '../three/exportGlb';
import { RIG_CLIP_INFO, RIG_JOINTS, detectArchetype, type RigClipName } from '../three/rig';
import { WorkspacePanel, type GenMode } from './workspace/WorkspacePanel';
import { WorkspaceHistory } from './workspace/WorkspaceHistory';
import { SpriteModal } from './workspace/SpriteModal';
import { onTabListKeyDown } from '../components/a11y';
import { imageTitleFromName, isLikelyImage, readImageFile, readTurnaroundSheet, reanalyzeImage, type ImageInputs, type ImageViewKind } from './workspace/imagePalette';

interface GenStep {
  at: number;
  label: string;
}

interface GenState {
  id: number;
  progress: number;
  stepIndex: number;
  prompt: string;
  steps: GenStep[];
  mode: GenMode;
  family: ShapeFamily;
  engine: string;
  previewSpec: ModelSpec;
}

const STEP_SETS: Record<GenMode, GenStep[]> = {
  text: [
    { at: 10, label: 'Understanding your prompt' },
    { at: 30, label: 'Generating base geometry' },
    { at: 55, label: 'Sculpting fine details' },
    { at: 76, label: 'Synthesizing PBR textures' },
    { at: 92, label: 'Finalizing mesh' },
  ],
  image: [
    { at: 10, label: 'Analyzing image & silhouette' },
    { at: 32, label: 'Reconstructing 3D geometry' },
    { at: 56, label: 'Refining sculpt details' },
    { at: 77, label: 'Projecting PBR textures' },
    { at: 92, label: 'Finalizing mesh' },
  ],
  agent: [
    { at: 10, label: 'Planning the concept' },
    { at: 28, label: 'Sketching silhouettes' },
    { at: 50, label: 'Building 3D geometry' },
    { at: 72, label: 'Applying materials & set' },
    { at: 90, label: 'Finalizing editable model' },
  ],
  sprite: [
    { at: 8, label: 'Reading your character brief' },
    { at: 26, label: 'Sculpting body, outfit and props' },
    { at: 46, label: 'Rigging arms, legs and spine' },
    { at: 66, label: 'Baking 6 animation clips' },
    { at: 86, label: 'Rendering 48 sprite frames' },
  ],
};

const SHADING_MODES: { id: ShadingMode; label: string; icon: ReactNode }[] = [
  { id: 'textured', label: 'Textured', icon: <Sparkles size={14} /> },
  { id: 'clay', label: 'Clay', icon: <CircleDot size={14} /> },
  { id: 'wireframe', label: 'Wire', icon: <Grid3X3 size={14} /> },
  { id: 'normals', label: 'Normals', icon: <Layers size={14} /> },
];

const NUMBER = new Intl.NumberFormat('en-US');

function shortPrompt(text: string, max = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 50 ? space : max).replace(/[,.;:\s]+$/, '')}…`;
}

export default function Workspace() {
  const {
    user, models, selectedId, selectedModel, addModel, selectModel, deleteModel,
    setModelRescale, resetModelRescale, showToast, openAuth, openAbout,
  } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const stageRef = useRef<HTMLElement>(null);
  const viewerApiRef = useRef<ViewerApi | null>(null);
  const historyBtnRef = useRef<HTMLButtonElement>(null);
  const scaleBtnRef = useRef<HTMLButtonElement>(null);
  const scalePanelRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<GenMode>('text');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ModelStyle>('realistic');
  const [engine, setEngine] = useState('flagship');
  const [texture, setTexture] = useState(true);
  const [hd, setHd] = useState(true);
  const [imageInputs, setImageInputs] = useState<ImageInputs>({ front: null, side: null, back: null, aligned: false });
  const [imageLoading, setImageLoading] = useState<ImageViewKind | 'sheet' | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const imageJobsRef = useRef<Record<ImageViewKind, number>>({ front: 0, side: 0, back: 0 });
  const [imageOptions, setImageOptions] = useState<{ style: ReliefStyle; depth: number; removeBackground: boolean }>({
    style: 'sculpted', depth: 1, removeBackground: true,
  });
  const [showZone, setShowZone] = useState(true);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [shading, setShading] = useState<ShadingMode>('textured');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [animate, setAnimate] = useState(true);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const [gen, setGen] = useState<GenState | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [projectName, setProjectName] = useState('Untitled Project');
  const [rigType, setRigType] = useState<'auto' | RigArchetype>('auto');
  const [clip, setClip] = useState<RigClipName>('Idle');
  const [spriteOpen, setSpriteOpen] = useState(false);
  const scaleWasOpenRef = useRef(false);

  // Move focus into the print size dialog when it opens, and back to its button when it closes.
  useEffect(() => {
    if (scaleOpen && !scaleWasOpenRef.current) {
      const heading = scalePanelRef.current?.querySelector<HTMLElement>('[role="heading"]');
      (heading ?? scalePanelRef.current)?.focus({ preventScroll: true });
    } else if (!scaleOpen && scaleWasOpenRef.current) {
      scaleBtnRef.current?.focus({ preventScroll: true });
    }
    scaleWasOpenRef.current = scaleOpen;
  }, [scaleOpen]);

  useEffect(() => {
    if (!scaleOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setScaleOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scaleOpen]);

  // Deep links from the community / hero CTAs.
  useEffect(() => {
    const qPrompt = searchParams.get('prompt');
    const qModel = searchParams.get('model');
    const qMode = searchParams.get('mode');
    if (qPrompt) {
      setPrompt(qPrompt);
      setMode('text');
    }
    if (qMode === 'image' || qMode === 'agent' || qMode === 'text' || qMode === 'sprite') setMode(qMode);
    if (qModel && models.some((m) => m.id === qModel)) selectModel(qModel);
    // Run once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Escape closes the floating print-size panel and the history drawer.
  useEffect(() => {
    if (!scaleOpen && !historyOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (scaleOpen) setScaleOpen(false);
      if (historyOpen) {
        setHistoryOpen(false);
        historyBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scaleOpen, historyOpen]);

  // Rigged characters start front-facing and in motion. Other models keep the turntable.
  useEffect(() => {
    if (selectedModel.rig) {
      setAutoRotate(false);
      setAnimate(true);
      setClip('Idle');
    } else {
      setAutoRotate(true);
    }
  }, [selectedModel.id, selectedModel.rig]);

  const loadViewFile = useCallback(async (view: ImageViewKind, file: File): Promise<boolean> => {
    const job = imageJobsRef.current[view] + 1;
    imageJobsRef.current[view] = job;
    setImageLoading(view);
    try {
      const result = await readImageFile(file, { removeBackground: imageOptions.removeBackground });
      if (imageJobsRef.current[view] !== job) return false;
      setImageInputs((prev) => ({ ...prev, [view]: result, aligned: false }));
      setMode('image');
      const label = view === 'front' ? 'Front view' : view === 'side' ? 'Side view' : 'Back view';
      showToast(`${label} loaded from ${file.name}.`, 'success');
      return true;
    } catch (error) {
      if (imageJobsRef.current[view] === job) {
        showToast(error instanceof Error ? error.message : 'Could not read that image.', 'error');
      }
      return false;
    } finally {
      if (imageJobsRef.current[view] === job) {
        setImageLoading((current) => (current === view ? null : current));
      }
    }
  }, [imageOptions.removeBackground, showToast]);

  const handleViewFile = useCallback((view: ImageViewKind, file: File) => {
    void loadViewFile(view, file);
  }, [loadViewFile]);

  // Dropping one to three images fills the next empty slots in order: front, side, back.
  const handleImageDrop = useCallback((files: File[]) => {
    const images = files.filter(isLikelyImage);
    if (images.length === 0) {
      showToast('Please drop PNG, JPG, WebP or HEIC images.', 'error');
      return;
    }
    const empty = (['front', 'side', 'back'] as const).filter((view) => !imageInputs[view]);
    if (empty.length === 0) {
      showToast('All three views are set. Click a view to replace it.', 'default');
      return;
    }
    const jobs: [ImageViewKind, File][] = images
      .slice(0, empty.length)
      .map((file, index) => [empty[index], file] as [ImageViewKind, File]);
    if (images.length > empty.length) {
      showToast('Only front, side and back are used. Extra images were skipped.', 'default');
    }
    void (async () => {
      for (const [view, file] of jobs) await loadViewFile(view, file);
    })();
  }, [imageInputs, loadViewFile, showToast]);

  const handleTurnaroundSheet = useCallback(async (file: File) => {
    setImageLoading('sheet');
    try {
      const views = await readTurnaroundSheet(file, { removeBackground: imageOptions.removeBackground });
      if (!views) {
        showToast('This is not a wide 8-view sprite turnaround sheet. Upload one from the Sprites dialog, or add front, side and back images separately.', 'error');
        return;
      }
      setImageInputs(views);
      setMode('image');
      showToast('Turnaround sheet split into front, side and back views.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not read that turnaround sheet.', 'error');
    } finally {
      setImageLoading((current) => (current === 'sheet' ? null : current));
    }
  }, [imageOptions.removeBackground, showToast]);

  const handleClearView = useCallback((view: ImageViewKind) => {
    imageJobsRef.current[view] += 1;
    setImageInputs((prev) => ({ ...prev, [view]: null, aligned: false }));
  }, []);

  const handleImageOptionsChange = useCallback((patch: Partial<{ style: ReliefStyle; depth: number; removeBackground: boolean }>) => {
    setImageOptions((prev) => ({ ...prev, ...patch }));
    const removeBackground = patch.removeBackground;
    if (removeBackground === undefined) return;
    const loaded = (['front', 'side', 'back'] as const).filter((view) => imageInputs[view]);
    for (const view of loaded) {
      const input = imageInputs[view];
      if (!input) continue;
      const job = imageJobsRef.current[view] + 1;
      imageJobsRef.current[view] = job;
      reanalyzeImage(input, { removeBackground })
        .then((model) => {
          if (imageJobsRef.current[view] !== job) return;
          setImageInputs((prev) => (prev[view] ? { ...prev, [view]: { ...prev[view]!, model } } : prev));
        })
        .catch(() => {
          if (imageJobsRef.current[view] === job) showToast('Could not update the image mask. Try another image.', 'error');
        });
    }
  }, [imageInputs, showToast]);

  // Accept image drops anywhere in Studio (not only on the small drop zone) and pasted images.
  useEffect(() => {
    let dragDepth = 0;
    const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');
    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth += 1;
      setDropActive(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) setDropActive(false);
    };
    const onDrop = (event: DragEvent) => {
      dragDepth = 0;
      setDropActive(false);
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length === 0) return;
      event.preventDefault();
      handleImageDrop(files);
    };
    const onPaste = (event: ClipboardEvent) => {
      const items = Array.from(event.clipboardData?.items ?? []);
      const imageItem = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
      const file = imageItem?.getAsFile();
      if (!file) return;
      event.preventDefault();
      handleImageDrop([file]);
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [handleImageDrop]);

  const handleGenerate = async () => {
    if (gen) return;
    const front = imageInputs.front;
    const sideView = imageInputs.side;
    const backView = imageInputs.back;
    const turnaround = Boolean(sideView);

    if (mode === 'image' && !front) {
      showToast('Upload a front view image first.', 'error');
      return;
    }

    let effectivePrompt = prompt.trim();
    if (mode === 'image' && !effectivePrompt && front) {
      const cleanName = front.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'uploaded image';
      effectivePrompt = `A ${turnaround ? '3D model' : '3D relief'} built from ${cleanName}`;
    }
    if (!effectivePrompt) {
      showToast(mode === 'sprite' ? 'Describe your character first.' : 'Describe what you want to create first.', 'error');
      return;
    }

    const jobMode = mode;
    const jobId = Date.now();
    let family: ShapeFamily = jobMode === 'sprite' ? 'character' : detectFamily(effectivePrompt);
    let title: string | undefined;
    if (jobMode === 'image' && front) {
      // The uploaded views drive the geometry: one image makes a relief, front + side
      // views carve a true 3D volume in the sprite colors.
      family = 'relief';
      title = imageTitleFromName(front.name, turnaround);
    }

    const steps = STEP_SETS[jobMode];
    const effectiveStyle: ModelStyle = engine === 'lowpoly' && style === 'realistic' ? 'lowpoly' : style;
    const rig = jobMode === 'sprite'
      ? (rigType === 'auto' ? detectArchetype(effectivePrompt) : rigType)
      : undefined;
    const detail: ModelDetail = engine === 'flagship' ? 'high' : engine === 'balanced' ? 'medium' : 'low';
    // Build the real spec immediately so the viewport shows it assembling live.
    // Image models re-run the mask at the engine's grid size so fine detail survives.
    let imageModel = jobMode === 'image' && front ? front.model : undefined;
    let relief: { style: ReliefStyle; depth: number } | undefined;
    if (jobMode === 'image' && front) {
      const maxGrid = turnaround
        ? (engine === 'flagship' ? 128 : engine === 'balanced' ? 112 : 96)
        : (engine === 'flagship' ? 160 : engine === 'balanced' ? 128 : 96);
      const [frontModel, sideModel, backModel] = await Promise.all([
        reanalyzeImage(front, { maxGrid, removeBackground: imageOptions.removeBackground }),
        sideView ? reanalyzeImage(sideView, { maxGrid, removeBackground: imageOptions.removeBackground }) : Promise.resolve(null),
        turnaround && backView ? reanalyzeImage(backView, { maxGrid, removeBackground: imageOptions.removeBackground }) : Promise.resolve(null),
      ]);
      imageModel = sideModel
        ? {
            ...frontModel,
            views: {
              side: { cols: sideModel.cols, rows: sideModel.rows, cells: sideModel.cells },
              back: backModel ? { cols: backModel.cols, rows: backModel.rows, cells: backModel.cells } : undefined,
              align: imageInputs.aligned ? 'full' : 'crop',
            },
          }
        : frontModel;
      relief = { style: imageOptions.style, depth: imageOptions.depth };
    }
    const spec = generateModelSpec(effectivePrompt, {
      source: jobMode === 'sprite' ? 'sprite' : jobMode === 'image' ? 'image' : jobMode === 'agent' ? 'agent' : 'text',
      style: effectiveStyle,
      family,
      title,
      rig,
      detail,
      colors: jobMode === 'image' && front ? front.colors : undefined,
      imageDataUrl: jobMode === 'image' && front ? front.dataUrl : undefined,
      imageModel,
      relief,
    });
    if (rig) {
      setAutoRotate(false);
      setAnimate(true);
      setClip('Idle');
    }
    setGen({
      id: jobId, progress: 2, stepIndex: 0, prompt: effectivePrompt, steps,
      mode: jobMode, family, engine, previewSpec: spec,
    });

    const started = performance.now();
    const baseDuration = jobMode === 'sprite'
      ? (engine === 'flagship' ? 3600 : engine === 'balanced' ? 3000 : 2500)
      : engine === 'flagship' ? 3000 : engine === 'balanced' ? 2500 : 2100;
    const duration = baseDuration + (jobMode === 'agent' ? 400 : 0);

    await new Promise<void>((resolve) => {
      const tick = () => {
        const progress = Math.min(1, (performance.now() - started) / duration);
        const found = steps.findIndex((step) => progress * 100 < step.at);
        const stepIndex = found === -1 ? steps.length - 1 : found;
        setGen((prev) => (
          prev && prev.id === jobId
            ? { ...prev, progress: Math.min(99, Math.round(progress * 100)), stepIndex }
            : prev
        ));
        if (progress < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    await new Promise((resolve) => window.setTimeout(resolve, 180));

    const elapsed = Math.round(performance.now() - started);
    const finalSpec: ModelSpec = { ...spec, generationMs: elapsed };
    setGen(null);
    addModel(finalSpec);
    setHistoryOpen(false);
    const doneLabel = rig ? 'is rigged and ready' : 'is ready';
    showToast(`“${finalSpec.title}” ${doneLabel} in ${(elapsed / 1000).toFixed(1)}s.`, 'success');
  };

  const handleExport = async (format: string) => {
    if (exporting) return;
    const upper = format.toUpperCase();
    if (!isExportFormat(upper)) {
      showToast(`${format} export is not available. Choose GLB, STL, OBJ or 3MF.`, 'error');
      return;
    }
    setExporting(true);
    setExportingFormat(upper);
    try {
      const { filename } = await exportModel(selectedModel, upper);
      if (upper === 'GLB') {
        const extra = selectedModel.rig ? ' with rig and 6 clips' : '';
        showToast(`Downloaded ${filename}${extra}`, 'success');
      } else {
        const mm = selectedModel.rescale?.sizeMm ?? 100;
        showToast(`Downloaded ${filename} (${mm} mm, Z-up) for CAD.`, 'success');
      }
    } catch {
      showToast('Could not export this model. Try another one.', 'error');
    } finally {
      setExporting(false);
      setExportingFormat(null);
    }
  };

  const handleScreenshot = () => {
    const data = viewerApiRef.current?.capture();
    if (!data) {
      showToast('The preview is still loading.', 'error');
      return;
    }
    const link = document.createElement('a');
    link.href = data;
    link.download = `${slugify(selectedModel.title)}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('Screenshot saved as PNG.', 'success');
  };

  const handleShare = async () => {
    const url = `${window.location.href.split('?')[0]}?model=${encodeURIComponent(selectedModel.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied to clipboard.', 'success');
    } catch {
      showToast('Clipboard is blocked. Copy the page URL to share this model.');
    }
  };

  const toggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      showToast('Fullscreen is not available in this browser.', 'error');
    }
  };

  const handleRail = (id: string) => {
    if (id === 'agent') {
      setMode('agent');
      return;
    }
    if (id === 'model') {
      setMode('text');
      return;
    }
    if (id === 'image') {
      setMode('image');
      return;
    }
    if (id === 'sprite') {
      setMode('sprite');
      return;
    }
    if (id === 'print') {
      selectModel('factory-mushroom');
      showToast('Mushroom Cottage is watertight and ready to slice.', 'success');
      return;
    }
    if (id === 'motion') {
      setAnimate((value) => {
        const next = !value;
        showToast(next ? 'Motion preview on.' : 'Motion preview paused.');
        return next;
      });
      return;
    }
    if (id === 'assets') {
      setHistoryOpen(true);
    }
  };

  const railItems: { id: string; label: string; icon: ReactNode; active?: boolean; pressed?: boolean }[] = [
    { id: 'agent', label: 'Agent', icon: <Sparkles size={19} />, active: mode === 'agent', pressed: mode === 'agent' },
    { id: 'model', label: '3D Model', icon: <Box size={19} />, active: mode === 'text', pressed: mode === 'text' },
    { id: 'image', label: 'Image', icon: <ImageIcon size={19} />, active: mode === 'image', pressed: mode === 'image' },
    { id: 'sprite', label: 'Sprites', icon: <PersonStanding size={19} />, active: mode === 'sprite', pressed: mode === 'sprite' },
    { id: 'print', label: 'Print', icon: <Printer size={19} /> },
    { id: 'motion', label: 'Motion', icon: <Film size={19} />, pressed: animate },
    { id: 'assets', label: 'Assets', icon: <FolderOpen size={19} />, active: historyOpen },
  ];

  const initial = (user?.name || 'G').trim().charAt(0).toUpperCase();
  const displaySpec = gen ? gen.previewSpec : selectedModel;
  const activeRescale: ModelRescale = selectedModel.rescale ?? DEFAULT_RESCALE;
  const modelKind = displaySpec.family === 'relief' && displaySpec.imageModel?.views?.side
    ? 'Image 3D form'
    : (FAMILY_LABEL[displaySpec.family] ?? '3D model');
  const modelStyleLabel = STYLE_OPTIONS.find((s) => s.id === displaySpec.style)?.label ?? displaySpec.style;
  const promptText = shortPrompt(displaySpec.prompt);
  const modelFacts = displaySpec.rig
    ? `Rigged ${modelKind.toLowerCase()} with ${RIG_JOINTS} joints and ${RIG_CLIP_INFO.length} animation clips`
    : `${modelStyleLabel} ${modelKind.toLowerCase()}${selectedModel.texture ? ' with PBR textures' : ''}`;
  const promptLine = promptText
    ? `${displaySpec.title}: ${/[.!?…]$/.test(promptText) ? promptText : `${promptText}.`}`
    : `${displaySpec.title}: ${modelFacts}.`;
  const modelDescription = [
    promptLine,
    promptText ? `${modelFacts.charAt(0).toUpperCase()}${modelFacts.slice(1)}.` : '',
    stats && !gen ? `${NUMBER.format(stats.triangles)} triangles and ${stats.materials} materials.` : '',
    'Shown on a turntable.',
  ].filter(Boolean).join(' ');
  const changeRescale = (patch: Partial<ModelRescale>) => {
    if (gen) return;
    setModelRescale(selectedModel.id, patch);
  };
  const resetRescale = () => {
    if (gen) return;
    resetModelRescale(selectedModel.id);
  };

  return (
    <div className="workspace">
      <header className="ws-topbar">
        <div className="ws-topbar__left">
          <Link to="/" className="ws-topbar__brand" aria-label="Back to Frostform home">
            <FrostformLogo variant="light" compact />
            <span className="ws-topbar__brand-text">Frostform <em>Studio</em></span>
          </Link>
          <span className="ws-topbar__divider" />
          <label className="ws-project">
            <Folder size={14} />
            <input
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              aria-label="Project name"
              maxLength={40}
            />
          </label>
          <span className="ws-save-chip"><Check size={12} /> Saved</span>
        </div>

        <nav className="ws-topbar__center" aria-label="Workspace sections">
          <button type="button" className={mode !== 'sprite' ? 'is-active' : ''} onClick={() => setMode('text')}><Box size={14} /> 3D Model</button>
          <button type="button" className={mode === 'sprite' ? 'is-active' : ''} onClick={() => setMode('sprite')}><PersonStanding size={14} /> Sprites</button>
          <button type="button" onClick={() => navigate('/discover')}><Compass size={14} /> Gallery</button>
        </nav>

        <div className="ws-topbar__right">
          <button type="button" className="ws-source" title="Open source info" onClick={openAbout}>
            <Sparkles size={14} /> <strong>Open source</strong><span className="ws-source__extra"> · MIT</span>
          </button>
          <button
            ref={historyBtnRef}
            type="button"
            className="ws-history-toggle"
            onClick={() => setHistoryOpen((value) => !value)}
            aria-expanded={historyOpen}
            aria-controls="ws-history"
          >
            <History size={16} />
            <span>History</span>
          </button>
          {user ? (
            <button
              type="button"
              className="ws-avatar"
              title={`${user.name} · local profile`}
              onClick={() => showToast(`${user.name} · local profile stored in this browser`)}
            >
              {initial}
            </button>
          ) : (
            <button type="button" className="ws-signin" onClick={() => openAuth('signup')}>Sign in</button>
          )}
        </div>
      </header>

      <main className="ws-body" id="main-content" tabIndex={-1}>
        <nav className="ws-rail" aria-label="Workspace tools">
          <div className="ws-rail__main">
            {railItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.active ? 'is-active' : ''}
                onClick={() => handleRail(item.id)}
                aria-pressed={item.pressed}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="ws-rail__bottom">
            <button
              type="button"
              onClick={() => showToast('Tip: drag in the viewport to orbit, scroll to zoom, and double-click Reset.')}
            >
              <HelpCircle size={19} />
              <span>Help</span>
            </button>
            <button type="button" onClick={() => showToast('Settings and models are saved automatically in this browser.')}>
              <Settings size={19} />
              <span>Settings</span>
            </button>
          </div>
        </nav>

        <WorkspacePanel
          mode={mode}
          onModeChange={setMode}
          prompt={prompt}
          onPromptChange={setPrompt}
          style={style}
          onStyleChange={setStyle}
          engine={engine}
          onEngineChange={setEngine}
          texture={texture}
          onTextureChange={setTexture}
          hd={hd}
          onHdChange={setHd}
          imageInputs={imageInputs}
          imageLoading={imageLoading}
          onImageDrop={handleImageDrop}
          onViewFile={handleViewFile}
          onClearView={handleClearView}
          onTurnaroundSheet={handleTurnaroundSheet}
          imageOptions={imageOptions}
          onImageOptionsChange={handleImageOptionsChange}
          rigType={rigType}
          onRigTypeChange={setRigType}
          generating={Boolean(gen)}
          onGenerate={handleGenerate}
        />

        <section
          ref={stageRef}
          className={`ws-stage${gen ? ' is-generating' : ''}`}
          aria-label="3D viewport"
        >
          <div className="ws-stage__bg" aria-hidden="true">
            <div className="ws-stage__beam" />
            <div className="ws-stage__noise" />
          </div>

          <div className="ws-viewer-wrap" id="ws-viewer-panel" role="tabpanel" aria-labelledby={`ws-shade-tab-${shading}`}>
            <ModelViewer
              spec={displaySpec}
              reveal={gen ? Math.min(1, gen.progress / 94) : undefined}
              shading={shading}
              autoRotate={autoRotate}
              showGrid={showGrid}
              showZone={showZone}
              animate={animate}
              clip={clip}
              interactive
              describedBy="ws-model-description"
              onStats={setStats}
              onReady={(api) => { viewerApiRef.current = api; }}
            />
          </div>

          {gen && (
            <div className="gen-overlay" role="status" aria-live="polite">
              <div className="gen-scan" aria-hidden="true" />
              <div className="gen-hud" title={gen.prompt}>
                <span className="gen-hud__spinner"><LoaderCircle size={18} /></span>
                <div className="gen-hud__body">
                  <div className="gen-hud__top">
                    <strong>{gen.steps[gen.stepIndex]?.label ?? 'Finalizing mesh'}</strong>
                    <span>
                      {gen.mode === 'agent' ? '3D Agent' : gen.mode === 'image' ? 'Image to 3D' : gen.mode === 'sprite' ? 'Sprite & Rig' : 'Text to 3D'}
                      {' · '}
                      {ENGINE_OPTIONS.find((e) => e.id === gen.engine)?.name ?? 'Frostform'}
                      {' · '}
                      <em>Live preview</em>
                    </span>
                    <b>{gen.progress}%</b>
                  </div>
                  <div className="gen-progress"><i style={{ width: `${gen.progress}%` }} /></div>
                  <div className="gen-hud__dots" aria-hidden="true">
                    {gen.steps.map((step, index) => (
                      <i
                        key={step.label}
                        className={index < gen.stepIndex ? 'is-done' : index === gen.stepIndex ? 'is-active' : ''}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="ws-stage__topleft">
            <span className="ws-stage__status"><i /> {gen ? 'Live build' : 'Live preview'}</span>
            <h1>{displaySpec.title}</h1>
            <div className="ws-stage__meta">
              <span>{displaySpec.family === 'relief' && displaySpec.imageModel?.views?.side ? 'Image 3D Form' : FAMILY_LABEL[displaySpec.family]}</span>
              <span>{STYLE_OPTIONS.find((s) => s.id === displaySpec.style)?.label ?? displaySpec.style}</span>
              {gen ? (
                <>
                  <span>Building live…</span>
                  {displaySpec.rig ? <span>Rig · {RIG_JOINTS} joints</span> : null}
                </>
              ) : selectedModel.rig ? (
                <>
                  <span>Rigged · {RIG_JOINTS} joints</span>
                  <span>6 clips</span>
                </>
              ) : (
                <span>{selectedModel.texture ? 'PBR 4K' : 'Untextured'}</span>
              )}
            </div>
            <p id="ws-model-description" className="ws-stage__desc">{modelDescription}</p>
          </div>

          {selectedModel.rig && !gen && (
            <div className="ws-rig-bar" role="toolbar" aria-label="Animation clips">
              <div className="ws-rig-bar__clips">
                {RIG_CLIP_INFO.map((info) => (
                  <button
                    key={info.name}
                    type="button"
                    className={clip === info.name ? 'is-active' : ''}
                    aria-pressed={clip === info.name}
                    onClick={() => { setClip(info.name); setAnimate(true); }}
                  >
                    {info.label}
                  </button>
                ))}
              </div>
              <button type="button" className="ws-rig-bar__sheet" onClick={() => setSpriteOpen(true)} title="Open sprite sheets">
                <Images size={14} /> <span>Sprites</span>
              </button>
            </div>
          )}

          <div className="ws-stage__shading" role="tablist" aria-label="Shading mode" onKeyDown={onTabListKeyDown}>
            {SHADING_MODES.map((item) => (
              <button
                key={item.id}
                id={`ws-shade-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={shading === item.id}
                aria-controls="ws-viewer-panel"
                className={shading === item.id ? 'is-active' : ''}
                onClick={() => setShading(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="ws-stage__actions">
            <button type="button" title="Save screenshot (PNG)" aria-label="Save screenshot" onClick={handleScreenshot} disabled={Boolean(gen)}>
              <Camera size={17} />
            </button>
            <button type="button" title="Copy share link" aria-label="Copy share link" onClick={handleShare} disabled={Boolean(gen)}>
              <Share2 size={17} />
            </button>
            <button
              type="button"
              title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label="Toggle fullscreen"
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>

          {scaleOpen && (
            <div ref={scalePanelRef} id="ws-scale-panel" className="ws-scale-panel" role="dialog" aria-label="Print size and rescale" tabIndex={-1}>
              <div className="ws-scale-panel__head">
                <strong role="heading" aria-level={2} tabIndex={-1}>Print size</strong>
                <span>{activeRescale.sizeMm} mm longest side</span>
              </div>
              <label className="ws-scale-row">
                <span>Size</span>
                <input
                  type="range"
                  min={20}
                  max={300}
                  step={5}
                  value={activeRescale.sizeMm}
                  disabled={Boolean(gen)}
                  onChange={(event) => changeRescale({ sizeMm: Number(event.target.value) })}
                  aria-label="Longest side in millimeters"
                />
                <input
                  type="number"
                  min={10}
                  max={400}
                  step={1}
                  value={activeRescale.sizeMm}
                  disabled={Boolean(gen)}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isFinite(value)) changeRescale({ sizeMm: Math.min(400, Math.max(10, Math.round(value))) });
                  }}
                  aria-label="Longest side value in millimeters"
                />
              </label>
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={axis} className="ws-scale-row">
                  <span>{axis.toUpperCase()}</span>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={activeRescale[axis]}
                    disabled={Boolean(gen)}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      changeRescale(axis === 'x' ? { x: value } : axis === 'y' ? { y: value } : { z: value });
                    }}
                    aria-label={`${axis.toUpperCase()} stretch`}
                  />
                  <em>{activeRescale[axis].toFixed(2)}×</em>
                </label>
              ))}
              <div className="ws-scale-panel__foot">
                <small>X = width, Y = height, Z = depth. Longest side sets the CAD size.</small>
                <button type="button" onClick={resetRescale}>Reset</button>
              </div>
            </div>
          )}

          <div className="ws-stage__bottom">
            <span className="ws-stage__hint"><Orbit size={14} /> Drag to orbit · Scroll to zoom</span>
            <div className="ws-stage__controls">
              <button
                type="button"
                className={autoRotate ? 'is-active' : ''}
                onClick={() => setAutoRotate((value) => !value)}
                aria-pressed={autoRotate}
                title="Toggle turntable"
              >
                {autoRotate ? <Pause size={13} /> : <Play size={13} />} Turntable
              </button>
              <button
                type="button"
                className={showGrid ? 'is-active' : ''}
                onClick={() => setShowGrid((value) => !value)}
                aria-pressed={showGrid}
                title="Toggle floor grid"
              >
                <Grid3X3 size={13} /> Grid
              </button>
              <button
                type="button"
                className={showZone ? 'is-active' : ''}
                onClick={() => setShowZone((value) => !value)}
                aria-pressed={showZone}
                title="Toggle 100 mm print zone"
              >
                <Box size={13} /> Zone
              </button>
              <button
                ref={scaleBtnRef}
                type="button"
                className={scaleOpen ? 'is-active' : ''}
                onClick={() => setScaleOpen((value) => !value)}
                aria-pressed={scaleOpen}
                aria-controls="ws-scale-panel"
                title="Print size and rescale"
              >
                <Ruler size={13} /> {activeRescale.sizeMm} mm
              </button>
              <button
                type="button"
                className={animate ? 'is-active' : ''}
                onClick={() => setAnimate((value) => !value)}
                aria-pressed={animate}
                title="Toggle motion preview"
              >
                <Film size={13} /> Motion
              </button>
              <button type="button" onClick={() => viewerApiRef.current?.reset()} title="Reset camera view">
                <RotateCcw size={13} /> Reset
              </button>
            </div>
            <div className="ws-stage__stats">
              <span><Layers size={13} /> {stats && !gen ? NUMBER.format(stats.triangles) : '—'} tris</span>
              <span>{stats && !gen ? stats.meshes : '—'} parts</span>
            </div>
          </div>
        </section>

        <WorkspaceHistory
          models={models}
          selectedId={selectedId}
          selectedModel={selectedModel}
          stats={stats}
          exporting={exporting}
          exportingFormat={exportingFormat}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          onSelect={selectModel}
          onDelete={deleteModel}
          onExport={handleExport}
          onOpenSprites={() => setSpriteOpen(true)}
        />
      </main>
      {spriteOpen && selectedModel.rig && (
        <SpriteModal key={selectedModel.id} spec={selectedModel} onClose={() => setSpriteOpen(false)} />
      )}
      {dropActive && (
        <div className="ws-drop-overlay" role="status" aria-live="polite">
          <div className="ws-drop-overlay__card">
            <span><Upload size={26} /></span>
            <strong>Drop views to upload</strong>
            <small>Drop 1–3 images: front, side and back · PNG · JPG · WebP · HEIC · up to 20 MB</small>
          </div>
        </div>
      )}
    </div>
  );
}
