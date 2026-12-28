export type ShapeFamily =
  | 'dragon'
  | 'robot'
  | 'rocket'
  | 'blade'
  | 'mushroom'
  | 'golem'
  | 'relic'
  | 'character'
  | 'vehicle'
  | 'tower'
  | 'potion'
  | 'critter'
  | 'ship'
  | 'tree'
  | 'relief'
  | 'food'
  | 'plant'
  | 'aquatic'
  | 'object'
  | 'train'
  | 'plane';

export interface ImageViewModel {
  cols: number;
  rows: number;
  /** Base64 of cols × rows cells with 4 bytes each: r, g, b and coverage (0 = empty). */
  cells: string;
}

export interface ImageModelData {
  cols: number;
  rows: number;
  /** True when the background was removed and only the subject silhouette is built. */
  cutout: boolean;
  /** Base64 of cols × rows cells with 4 bytes each: r, g, b and depth (0 = empty). */
  cells: string;
  /**
   * Orthographic turnaround views that carve a true 3D volume with the front view.
   * The side view faces right (nose to the right). The back view is optional.
   */
  views?: {
    side: ImageViewModel;
    back?: ImageViewModel;
    /** 'full' keeps the shared turnaround frame (sprite sheet); 'crop' fits each outline. */
    align?: 'full' | 'crop';
  };
}

export type ModelStyle = 'realistic' | 'clay' | 'lowpoly' | 'cute' | 'scifi';
export type ReliefStyle = 'sculpted' | 'flat';

/** Rescale and print-zone settings used by the viewer and all CAD exports. */
export interface ModelRescale {
  /** Longest side in millimeters for CAD and print exports. */
  sizeMm: number;
  /** Per-axis stretch (X width, Y height, Z depth in the studio view). */
  x: number;
  y: number;
  z: number;
}

export const DEFAULT_RESCALE: ModelRescale = { sizeMm: 100, x: 1, y: 1, z: 1 };
export type ModelDetail = 'high' | 'medium' | 'low';
export type SourceType = 'factory' | 'text' | 'image' | 'agent' | 'sprite';
export type ShadingMode = 'textured' | 'clay' | 'wireframe' | 'normals';
export type RigArchetype = 'knight' | 'mage' | 'ranger' | 'hero' | 'bot';

export interface ModelSpec {
  id: string;
  title: string;
  prompt: string;
  family: ShapeFamily;
  seed: number;
  style: ModelStyle;
  colors: [string, string, string];
  texture: boolean;
  createdAt: number;
  source: SourceType;
  imageDataUrl?: string;
  /** Compact pixel grid built from an uploaded reference image for image-to-relief models. */
  imageModel?: ImageModelData;
  /** Relief look options for image models. */
  relief?: { style: ReliefStyle; depth: number };
  /** Rescale and print-zone settings for the preview and CAD exports. */
  rescale?: ModelRescale;
  generationMs?: number;
  /** Set when the model is a rigged Sprite character. */
  rig?: RigArchetype;
  /** Engine detail level used by the generator's ornament layer. */
  detail?: ModelDetail;
}

export interface ModelStats {
  vertices: number;
  triangles: number;
  materials: number;
  meshes: number;
}

export interface User {
  name: string;
  email: string;
}

export interface CommunityPost {
  id: string;
  title: string;
  author: string;
  image: string;
  likes: number;
  remixes: number;
  category: 'Characters' | 'Creatures' | 'Props' | 'Architecture';
  prompt: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'default' | 'success' | 'error';
}
