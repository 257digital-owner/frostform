import type { CommunityPost, ModelSpec, ModelStyle, ShapeFamily } from './types';

export const FACTORY_MODELS: ModelSpec[] = [
  {
    id: 'factory-dragon',
    title: 'Ember Dragon',
    prompt:
      'A fierce ember dragon with molten gold horns, spread wings and glowing scales, stylized collectible figure',
    family: 'dragon',
    seed: 1042,
    style: 'realistic',
    colors: ['#e65437', '#7c2118', '#ffc54d'],
    texture: true,
    createdAt: 1766791000000,
    source: 'factory',
  },
  {
    id: 'factory-robot',
    title: 'Astro Bot',
    prompt:
      'Cute retro astronaut robot with a glossy visor, glowing chest core, antenna and jetpack, toy figure',
    family: 'robot',
    seed: 2218,
    style: 'cute',
    colors: ['#f1efe8', '#ff765e', '#56e5dc'],
    texture: true,
    createdAt: 1766791100000,
    source: 'factory',
  },
  {
    id: 'factory-relic',
    title: 'Crystal Guardian',
    prompt:
      'Floating aqua crystal artifact with orbiting golden rings and glowing runes on an ancient stone pedestal',
    family: 'relic',
    seed: 3311,
    style: 'realistic',
    colors: ['#27c8bf', '#0e6873', '#ffd36b'],
    texture: true,
    createdAt: 1766791200000,
    source: 'factory',
  },
  {
    id: 'factory-golem',
    title: 'Moss Golem',
    prompt:
      'Gentle forest golem made of stacked stones, covered in lush moss with tiny glowing mushrooms and flowers',
    family: 'golem',
    seed: 4477,
    style: 'lowpoly',
    colors: ['#7e8877', '#4b7a3a', '#d8ff6a'],
    texture: true,
    createdAt: 1766791300000,
    source: 'factory',
  },
  {
    id: 'factory-blade',
    title: 'Rune Blade',
    prompt:
      'Ancient rune sword with glowing cyan runes resting in a mossy stone, polished steel and ornate golden guard',
    family: 'blade',
    seed: 5109,
    style: 'realistic',
    colors: ['#cfd9e4', '#25324b', '#7af3ff'],
    texture: true,
    createdAt: 1766791400000,
    source: 'factory',
  },
  {
    id: 'factory-rocket',
    title: 'Star Hopper',
    prompt:
      'Retro toy rocket with red fins, round porthole and a bright engine flame, launching from a small moon pad',
    family: 'rocket',
    seed: 6214,
    style: 'cute',
    colors: ['#f3efe3', '#e8523f', '#ffb84d'],
    texture: true,
    createdAt: 1766791500000,
    source: 'factory',
  },
  {
    id: 'factory-critter',
    title: 'Mochi Cat',
    prompt:
      'Cute chubby orange cat with a teal scarf and round tail sitting on a toy plinth, kawaii collectible',
    family: 'critter',
    seed: 7331,
    style: 'cute',
    colors: ['#f4a04e', '#fff1d7', '#2a9d9a'],
    texture: true,
    createdAt: 1766791600000,
    source: 'factory',
  },
  {
    id: 'factory-mushroom',
    title: 'Mushroom Cottage',
    prompt:
      'Cozy red mushroom house with a rounded door, glowing windows, crooked chimney and tiny garden on a mossy island',
    family: 'mushroom',
    seed: 8112,
    style: 'cute',
    colors: ['#e65b4a', '#fff0d2', '#ffd166'],
    texture: true,
    createdAt: 1766791700000,
    source: 'factory',
  },
  {
    id: 'factory-tower',
    title: 'Moonlit Tower',
    prompt:
      'Crooked wizard tower on a floating island with glowing amber windows, a purple roof and waving flag',
    family: 'tower',
    seed: 9021,
    style: 'realistic',
    colors: ['#eadfc9', '#7250c9', '#ffd36b'],
    texture: true,
    createdAt: 1766791800000,
    source: 'factory',
  },
  {
    id: 'factory-character',
    title: 'Sage of Dawn',
    prompt:
      'Chibi forest wizard with a pointed hat, flowing cape, white beard and a glowing crystal staff, collectible figure',
    family: 'character',
    seed: 9633,
    style: 'cute',
    colors: ['#3f76e8', '#2a3270', '#ffd35c'],
    texture: true,
    createdAt: 1766791900000,
    source: 'factory',
  },
  {
    id: 'factory-vehicle',
    title: 'Harvest Rover',
    prompt:
      'Chunky explorer rover with oversized wheels, roof rack, spare tire and warm headlights, toy off-road buggy',
    family: 'vehicle',
    seed: 10555,
    style: 'lowpoly',
    colors: ['#f28a3a', '#2f3b42', '#f8e7c2'],
    texture: true,
    createdAt: 1766792000000,
    source: 'factory',
  },
  {
    id: 'factory-potion',
    title: 'Ember Tonic',
    prompt:
      'Round glass potion bottle filled with glowing amber elixir, cork stopper, golden collar and parchment label',
    family: 'potion',
    seed: 11777,
    style: 'realistic',
    colors: ['#f59e2f', '#7a2f16', '#ffe6a3'],
    texture: true,
    createdAt: 1766792100000,
    source: 'factory',
  },
];

export const PROMPT_SUGGESTIONS = [
  {
    label: 'Ember dragon',
    prompt: 'A fierce ember dragon with molten gold horns and spread wings, collectible figure',
  },
  {
    label: 'Astro robot',
    prompt: 'Cute retro astronaut robot with a glossy visor, antenna and jetpack',
  },
  {
    label: 'Mushroom cottage',
    prompt: 'Cozy red mushroom cottage with a round door, glowing windows and a tiny garden',
  },
  {
    label: 'Crystal artifact',
    prompt: 'Ancient floating crystal artifact with golden rings and glowing runes on a stone pedestal',
  },
  {
    label: 'Forest wizard',
    prompt: 'Chibi forest wizard with a pointed hat, flowing cape and glowing crystal staff',
  },
  {
    label: 'Retro rocket',
    prompt: 'Retro toy rocket with red fins, a round porthole and bright engine flame',
  },
];

export const STYLE_OPTIONS: { id: ModelStyle; label: string; note: string }[] = [
  { id: 'realistic', label: 'Realistic', note: 'PBR detail' },
  { id: 'cute', label: 'Cute', note: 'Soft shapes' },
  { id: 'lowpoly', label: 'Low Poly', note: 'Game ready' },
  { id: 'clay', label: 'Clay', note: 'Sculpt look' },
  { id: 'scifi', label: 'Sci-Fi', note: 'Hard surface' },
];

export const ENGINE_OPTIONS = [
  {
    id: 'flagship',
    name: 'Frostform Detail',
    badge: 'Flagship',
    note: 'Highest detail geometry and 4K PBR textures',
    quality: 'High Detail',
  },
  {
    id: 'balanced',
    name: 'Frostform Swift',
    badge: 'Balanced',
    note: 'Fast generation for everyday assets',
    quality: 'High Detail',
  },
  {
    id: 'lowpoly',
    name: 'Frostform Low',
    badge: 'Smart Topology',
    note: 'Clean, light meshes for real-time engines',
    quality: 'Smart Topology',
  },
];

export const AGENT_SHORTCUTS = [
  { label: 'Design a gift', prompt: 'A thoughtful 3D-printed gift for a plant lover, cute desk planter', icon: 'gift' },
  { label: 'Sketch to toy', prompt: 'Turn a playful sketch into a chunky vinyl toy with soft rounded shapes', icon: 'toy' },
  { label: 'Batch concepts', prompt: 'Design a family of three matching forest creatures for a mobile game', icon: 'batch' },
  { label: 'Print basics', prompt: 'A watertight low-poly dice tower for tabletop printing', icon: 'print' },
];

/** Highlight carousel on the homepage. Each item describes the project itself. */
export const HIGHLIGHTS = [
  {
    quote:
      'Every model is built by code in your browser. No account, no API key, and nothing leaves your machine.',
    name: 'Local-first engine',
    role: 'Procedural 3D with Three.js',
    initials: 'LF',
    color: '#6fe3d8',
  },
  {
    quote:
      'Sprite Studio rigs each character with 20 joints, bakes 6 clips and renders 48-frame sprite sheets plus an animated GLB.',
    name: 'Sprite & Rig Studio',
    role: 'Sheets, turnarounds and rigged GLB',
    initials: 'SR',
    color: '#b6ff68',
  },
  {
    quote:
      'The whole codebase is MIT licensed. Read it, fork it, change it, and ship your own version.',
    name: 'Open source',
    role: 'MIT License',
    initials: 'OS',
    color: '#ffc857',
  },
  {
    quote:
      'A holiday homepage, a 3D workspace, a sample gallery and a procedural model engine, all in one small React project.',
    name: 'One small repo',
    role: 'React · TypeScript · Vite · Three.js',
    initials: 'OR',
    color: '#ff9bbd',
  },
];

/** Sample gallery entries. Every image is rendered from this project's own engine. */
export const COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 'c01',
    title: 'Mushroom Cottage',
    author: 'demo.snowlab',
    image: '/assets/community/c01.webp',
    likes: 42,
    remixes: 11,
    category: 'Architecture',
    prompt: 'Cozy red mushroom house with a rounded door, glowing windows, crooked chimney and tiny garden on a mossy island',
  },
  {
    id: 'c02',
    title: 'Ember Dragon',
    author: 'demo.ember',
    image: '/assets/community/c02.webp',
    likes: 58,
    remixes: 14,
    category: 'Creatures',
    prompt: 'A fierce ember dragon with molten gold horns, spread wings and glowing scales, stylized collectible figure',
  },
  {
    id: 'c03',
    title: 'Frost Knight',
    author: 'demo.frost',
    image: '/assets/community/c03.webp',
    likes: 67,
    remixes: 19,
    category: 'Characters',
    prompt: 'Frost knight in silver armor with a crystal sword and kite shield',
  },
  {
    id: 'c04',
    title: 'Crystal Guardian',
    author: 'demo.relic',
    image: '/assets/community/c04.webp',
    likes: 35,
    remixes: 8,
    category: 'Props',
    prompt: 'Floating aqua crystal artifact with orbiting golden rings and glowing runes on an ancient stone pedestal',
  },
  {
    id: 'c05',
    title: 'Mochi Cat',
    author: 'demo.mochi',
    image: '/assets/community/c05.webp',
    likes: 51,
    remixes: 12,
    category: 'Creatures',
    prompt: 'Cute chubby orange cat with a teal scarf and round tail sitting on a toy plinth, kawaii collectible',
  },
  {
    id: 'c06',
    title: 'Sage of Dawn',
    author: 'demo.sage',
    image: '/assets/community/c06.webp',
    likes: 39,
    remixes: 9,
    category: 'Characters',
    prompt: 'Chibi forest wizard with a pointed hat, flowing cape, white beard and a glowing crystal staff, collectible figure',
  },
  {
    id: 'c07',
    title: 'Moonlit Tower',
    author: 'demo.moon',
    image: '/assets/community/c07.webp',
    likes: 44,
    remixes: 10,
    category: 'Architecture',
    prompt: 'Crooked wizard tower on a floating island with glowing amber windows, a purple roof and waving flag',
  },
  {
    id: 'c08',
    title: 'Ember Tonic',
    author: 'demo.alchemy',
    image: '/assets/community/c08.webp',
    likes: 31,
    remixes: 7,
    category: 'Props',
    prompt: 'Round glass potion bottle filled with glowing amber elixir, cork stopper, golden collar and parchment label',
  },
];

export const COMMUNITY_CATEGORIES = ['All', 'Characters', 'Creatures', 'Props', 'Architecture'] as const;

/** Tech and tool names for the homepage marquee. */
export const BUILT_WITH_ROW_ONE = ['Three.js', 'React', 'TypeScript', 'Vite', 'WebGL', 'glTF 2.0'];

export const BUILT_WITH_ROW_TWO = [
  'Blender',
  'Unity',
  'Godot',
  'Unreal Engine',
  'Maya',
  'OrcaSlicer',
  'Bambu Studio',
  'PrusaSlicer',
];

export const FOOTER_GROUPS = [
  {
    title: 'CREATE',
    links: [
      { label: 'Text to 3D Model', to: '/workspace' },
      { label: 'Image to 3D Model', to: '/workspace?mode=image' },
      { label: 'Sprite & Rig Studio', to: '/workspace?mode=sprite' },
      { label: 'Sample Gallery', to: '/discover' },
    ],
  },
  {
    title: 'EXPLORE',
    links: [
      { label: 'Image-guided 3D', to: '/#image-to-3d' },
      { label: 'Print preview', to: '/#3d-printing' },
      { label: 'Game assets', to: '/#game-dev' },
      { label: 'Holiday homepage', to: '/' },
    ],
  },
  {
    title: 'TOOLS',
    links: [
      { label: 'GLB export', to: '/workspace' },
      { label: 'Sprite sheets', to: '/workspace?mode=sprite' },
      { label: 'Animation clips', to: '/workspace?mode=sprite' },
      { label: 'Print checklist', to: '/#3d-printing' },
      { label: 'API & MCP for agents', to: '/agents' },
    ],
  },
];

export const FAMILY_LABEL: Record<ShapeFamily, string> = {
  dragon: 'Creature',
  robot: 'Character',
  rocket: 'Vehicle',
  blade: 'Weapon',
  mushroom: 'Diorama',
  golem: 'Creature',
  relic: 'Artifact',
  character: 'Character',
  vehicle: 'Vehicle',
  tower: 'Architecture',
  potion: 'Prop',
  critter: 'Creature',
  ship: 'Vehicle',
  tree: 'Nature',
  relief: 'Image relief',
  food: 'Food',
  plant: 'Plant',
  aquatic: 'Sea life',
  object: 'Object',
  train: 'Vehicle',
  plane: 'Vehicle',
};
