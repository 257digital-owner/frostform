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
  | 'tree';

export type ModelStyle = 'realistic' | 'clay' | 'lowpoly' | 'cute' | 'scifi';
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
