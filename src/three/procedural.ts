import * as THREE from 'three';
import type { ModelSpec, ModelStats, ModelStyle, RigArchetype, ShapeFamily, SourceType } from '../types';
import { creatureBuilders } from './creatures';
import { techBuilders } from './tech';
import { worldBuilders } from './world';
import { characterBuilders } from './characters';
import { buildRiggedCharacter } from './rigBuilder';
import { makeRigClips } from './rig';

type Builder = (spec: ModelSpec) => THREE.Group;
type Palette = [string, string, string];

const BUILDERS = {
  ...creatureBuilders,
  ...techBuilders,
  ...worldBuilders,
  ...characterBuilders,
} as Record<ShapeFamily, Builder>;

/* ------------------------------------------------------------------ */
/* Prompt understanding                                                */
/* ------------------------------------------------------------------ */
export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function detectFamily(raw: string): ShapeFamily {
  const p = raw.toLowerCase();
  if (/(dragon|wyvern|drake|reptile|lizard|dino|serpent)/.test(p)) return 'dragon';
  if (/(golem|forest spirit|treant|\bent\b|rock monster|moss giant)/.test(p)) return 'golem';
  if (/(robot|mech|droid|android|cyborg|astronaut|\bbot\b)/.test(p)) return 'robot';
  if (/(rocket|spaceship|spacecraft|starship|shuttle|space ship)/.test(p)) return 'rocket';
  if (/(sword|blade|dagger|katana|knife|axe|halberd|weapon)/.test(p)) return 'blade';
  if (/(mushroom|toadstool|fungus)/.test(p)) return 'mushroom';
  if (/(potion|bottle|elixir|flask|tonic|vial)/.test(p)) return 'potion';
  if (/(castle|tower|palace|lighthouse|temple|citadel|chapel|cottage|house|cabin|hut|\bshop\b|building|shrine)/.test(p)) return 'tower';
  if (/(car|truck|vehicle|buggy|rover|racer|race car|tank|van|bike|motorcycle|jeep|pickup)/.test(p)) return 'vehicle';
  if (/(wizard|mage|sorcer|witch|sage|knight|paladin|warrior|hero|character|girl|boy|elf|ranger|adventurer|prince|princess|king|queen|santa|fighter|person|human|warlock)/.test(p)) return 'character';
  if (/(cat|kitten|dog|puppy|fox|bunny|rabbit|hare|bear|panda|pet|animal|owl|penguin|hamster|mouse|creature|critter|monster|bird|chick|reindeer|snowman)/.test(p)) return 'critter';
  return 'relic';
}

const COLOR_RULES: { re: RegExp; c: Palette }[] = [
  { re: /\b(red|crimson|scarlet|ember|fire|flame|molten|lava|volcano|inferno)\b/, c: ['#e8523f', '#86251d', '#ffd166'] },
  { re: /\b(orange|tangerine|autumn|pumpkin|copper)\b/, c: ['#f28a3a', '#8a3d1c', '#ffe0a3'] },
  { re: /\b(gold|golden|yellow|amber|honey|sun|solar|harvest)\b/, c: ['#f2b33d', '#8f5518', '#fff1b8'] },
  { re: /\b(aqua|teal|cyan|turquoise|lagoon|crystal|glacier)\b/, c: ['#23c8c0', '#0e6873', '#ffd36b'] },
  { re: /\b(ice|icy|frost|frozen|sapphire|azure|blue|cobalt|ocean|wave)\b/, c: ['#4aa8ff', '#194b9d', '#bfefff'] },
  { re: /\b(green|forest|emerald|moss|jade|nature|leaf|jungle|mint)\b/, c: ['#4fae6b', '#215d3e', '#d8ef7e'] },
  { re: /\b(purple|violet|lavender|arcane|magic|mystic|magical|amethyst|midnight)\b/, c: ['#8e63e8', '#45288f', '#ffd36b'] },
  { re: /\b(pink|rose|blossom|blush|watermelon|cute|candy|pastel)\b/, c: ['#ff86ab', '#a93b63', '#fff0b8'] },
  { re: /\b(white|snow|ivory|pearl|cloud|frosted)\b/, c: ['#eef1f2', '#8ea6bd', '#ffcf6b'] },
  { re: /\b(black|shadow|dark|night|obsidian|void|onyx|stealth)\b/, c: ['#3d3f59', '#171724', '#b8ff5c'] },
  { re: /\b(brown|wood|wooden|rust|rusty|earth|clay|terracotta|chocolate)\b/, c: ['#b77a4c', '#633c24', '#ffd27a'] },
  { re: /\b(silver|steel|chrome|iron|metallic|metal|titanium)\b/, c: ['#cbd5e0', '#56657a', '#7af3ff'] },
  { re: /\b(rainbow|holographic|holo|iridescent|prism)\b/, c: ['#7b6cff', '#20b8b2', '#ffd166'] },
];

const DEFAULT_PALETTES: Record<ShapeFamily, Palette[]> = {
  dragon: [['#2fbf9a', '#0d5b59', '#ffcd5c'], ['#e8523f', '#86251d', '#ffd166'], ['#4aa8ff', '#194b9d', '#d9f4ff']],
  robot: [['#f1efe8', '#ff765e', '#56e5dc'], ['#dfe8f5', '#2d5bd6', '#ffd45e'], ['#d9efe3', '#3b5c58', '#ffc857']],
  rocket: [['#f3efe3', '#e8523f', '#ffb84d'], ['#eaf2fb', '#3a67d8', '#4fe1e0'], ['#353a4d', '#b6ff5c', '#ffb84d']],
  blade: [['#cfd9e4', '#25324b', '#7af3ff'], ['#e7d6b4', '#4a3223', '#ffad4d'], ['#4a4d63', '#1d1834', '#b8ff5c']],
  mushroom: [['#e65b4a', '#fff0d2', '#ffd166'], ['#4a9ce8', '#e8f1f5', '#ffd166'], ['#9a6fe0', '#f1e0ee', '#ffb0d0']],
  golem: [['#7e8877', '#4b7a3a', '#d8ff6a'], ['#8b8299', '#5c4a8a', '#ffb8ff'], ['#4d5866', '#2a7a78', '#8ef5ff']],
  relic: [['#27c8bf', '#0e6873', '#ffd36b'], ['#8e63e8', '#45288f', '#ffd36b'], ['#4aa8ff', '#194b9d', '#d9f4ff']],
  character: [['#3f76e8', '#2a3270', '#ffd35c'], ['#7d58d6', '#38236b', '#ffd35c'], ['#3f9a6d', '#3d2c22', '#ffd35c']],
  vehicle: [['#f28a3a', '#2f3b42', '#f8e7c2'], ['#28a8a0', '#27343d', '#f6e1b0'], ['#d94a3e', '#2b2b34', '#ffe2a3']],
  tower: [['#eadfc9', '#7250c9', '#ffd36b'], ['#d8d4ca', '#2b8a89', '#ffd36b'], ['#e8d5c0', '#b84b47', '#ffd36b']],
  potion: [['#f59e2f', '#7a2f16', '#ffe6a3'], ['#2fc9d6', '#1f4a6e', '#d5fbff'], ['#b071e8', '#5a2f83', '#ffe0ff']],
  critter: [['#f4a04e', '#fff1d7', '#2a9d9a'], ['#f2ede5', '#b9c3d1', '#ff8fae'], ['#b67a4e', '#fff1d7', '#d9534f'], ['#ffd45c', '#fff4d6', '#4a8bd9']],
};

function parseColors(prompt: string, family: ShapeFamily, seed: number): Palette {
  const p = prompt.toLowerCase();
  for (const rule of COLOR_RULES) {
    if (rule.re.test(p)) return rule.c;
  }
  const options = DEFAULT_PALETTES[family];
  return options[seed % options.length];
}

function detectStyle(prompt: string, family: ShapeFamily): ModelStyle {
  const p = prompt.toLowerCase();
  if (/(low[\s-]*poly|lowpoly|game[\s-]*ready|pixel)/.test(p)) return 'lowpoly';
  if (/(clay|sculpt|matte)/.test(p)) return 'clay';
  if (/(sci[\s-]*fi|cyber|mech|futur|neon)/.test(p)) return 'scifi';
  if (/(cute|chibi|kawaii|toy|cartoon|cozy|pastel|baby|plush)/.test(p)) return 'cute';
  if (/(realistic|detailed|ancient|collectible|figure)/.test(p)) return 'realistic';
  if (family === 'dragon' || family === 'relic' || family === 'blade' || family === 'potion') return 'realistic';
  if (family === 'golem' || family === 'vehicle') return 'lowpoly';
  return 'cute';
}

const PREFIX_RULES: { re: RegExp; prefix: string }[] = [
  { re: /\b(crystal|aqua|teal|crystal)\b/, prefix: 'Crystal' },
  { re: /\b(frost|ice|icy|frozen|snow)\b/, prefix: 'Frost' },
  { re: /\b(ember|fire|flame|molten|lava|red)\b/, prefix: 'Ember' },
  { re: /\b(forest|moss|green|leaf|emerald|nature)\b/, prefix: 'Forest' },
  { re: /\b(storm|thunder|electric|lightning)\b/, prefix: 'Storm' },
  { re: /\b(shadow|dark|night|black|obsidian)\b/, prefix: 'Shadow' },
  { re: /\b(gold|golden|sun|solar|amber)\b/, prefix: 'Golden' },
  { re: /\b(moon|lunar|silver)\b/, prefix: 'Lunar' },
  { re: /\b(star|cosmic|space|galaxy|astro)\b/, prefix: 'Astral' },
  { re: /\b(royal|king|queen|prince|princess)\b/, prefix: 'Royal' },
  { re: /\b(purple|arcane|magic|mystic|magical)\b/, prefix: 'Mystic' },
  { re: /\b(pink|rose|candy|sweet|blossom)\b/, prefix: 'Candy' },
  { re: /\b(retro|vintage)\b/, prefix: 'Retro' },
  { re: /\b(neon|cyber|sci[\s-]*fi|futur)\b/, prefix: 'Neon' },
  { re: /\b(blue|ocean|azure|sapphire)\b/, prefix: 'Azure' },
  { re: /\b(orange|harvest|autumn|pumpkin)\b/, prefix: 'Harvest' },
  { re: /\b(cozy|warm)\b/, prefix: 'Cozy' },
];

const FALLBACK_PREFIXES: Record<ShapeFamily, string[]> = {
  dragon: ['Ember', 'Frost', 'Dusk', 'Storm', 'Jade', 'Solar'],
  robot: ['Astro', 'Nova', 'Pixel', 'Turbo', 'Bolt', 'Echo'],
  rocket: ['Star', 'Comet', 'Nova', 'Lunar', 'Orbit', 'Astro'],
  blade: ['Rune', 'Dawn', 'Dusk', 'Storm', 'Aegis', 'Oath'],
  mushroom: ['Cozy', 'Moss', 'Dew', 'Acorn', 'Clover', 'Hazel'],
  golem: ['Moss', 'Stone', 'Grove', 'Elder', 'Root', 'Boulder'],
  relic: ['Crystal', 'Astral', 'Aether', 'Mystic', 'Ancient', 'Celestial'],
  character: ['Brave', 'Sage', 'Little', 'Daring', 'Wise', 'Lucky'],
  vehicle: ['Dust', 'Trail', 'Turbo', 'Canyon', 'Ridge', 'Mud'],
  tower: ['Moonlit', 'Crooked', 'Amber', 'Cloud', 'Spire', 'Dream'],
  potion: ['Ember', 'Dew', 'Dream', 'Mystic', 'Honey', 'Frost'],
  critter: ['Mochi', 'Peach', 'Mochi', 'Bramble', 'Clover', 'Pip'],
};

function nounFor(prompt: string, family: ShapeFamily): string {
  const p = prompt.toLowerCase();
  switch (family) {
    case 'critter':
      if (/bunny|rabbit|hare/.test(p)) return 'Bunny';
      if (/bear|panda/.test(p)) return 'Bear';
      if (/fox/.test(p)) return 'Fox';
      if (/penguin|bird|owl|chick/.test(p)) return 'Bird';
      if (/dog|puppy/.test(p)) return 'Puppy';
      return 'Cat';
    case 'character':
      if (/robot|mech|bot|droid|android|cyborg/.test(p)) return 'Bot';
      if (/santa|claus/.test(p)) return 'Santa';
      if (/wizard|mage|sorcer|witch|sage|warlock/.test(p)) return 'Wizard';
      if (/knight|paladin|warrior/.test(p)) return 'Knight';
      if (/elf|ranger|archer/.test(p)) return 'Ranger';
      return 'Hero';
    case 'tower':
      if (/castle/.test(p)) return 'Citadel';
      if (/lighthouse/.test(p)) return 'Lighthouse';
      if (/house|cottage|cabin|hut|shop/.test(p)) return 'Cottage';
      return 'Tower';
    case 'mushroom':
      return /house|cottage|cabin|hut/.test(p) ? 'Cottage' : 'Shroom';
    case 'robot':
      return /mech/.test(p) ? 'Mech' : 'Bot';
    case 'golem':
      return 'Golem';
    case 'relic':
      return /crystal|gem/.test(p) ? 'Crystal' : /orb|sphere/.test(p) ? 'Orb' : 'Relic';
    case 'blade':
      return 'Blade';
    case 'rocket':
      return 'Rocket';
    case 'vehicle':
      return /buggy|car/.test(p) ? 'Buggy' : 'Rover';
    case 'potion':
      return 'Tonic';
    case 'dragon':
    default:
      return 'Dragon';
  }
}

export function makeTitle(prompt: string, family: ShapeFamily, seed: number): string {
  const p = prompt.toLowerCase();
  let prefix = '';
  for (const rule of PREFIX_RULES) {
    if (rule.re.test(p)) {
      prefix = rule.prefix;
      break;
    }
  }
  if (!prefix) {
    const list = FALLBACK_PREFIXES[family];
    prefix = list[seed % list.length];
  }
  return `${prefix} ${nounFor(p, family)}`;
}

/* ------------------------------------------------------------------ */
/* Spec creation                                                       */
/* ------------------------------------------------------------------ */
export interface GenerateOptions {
  source?: SourceType;
  style?: ModelStyle;
  colors?: Palette;
  family?: ShapeFamily;
  rig?: RigArchetype;
  imageDataUrl?: string;
  id?: string;
  generationMs?: number;
  seed?: number;
}

export function generateModelSpec(prompt: string, opts: GenerateOptions = {}): ModelSpec {
  const cleaned = prompt.trim() || 'A mysterious floating relic with golden rings and glowing runes';
  const baseSeed = opts.seed ?? hashString(cleaned);
  const seed = (baseSeed + Math.floor(Math.random() * 90000)) >>> 0;
  const family = opts.family ?? detectFamily(cleaned);
  const colors = opts.colors ?? parseColors(cleaned, family, seed);
  const style = opts.style ?? detectStyle(cleaned, family);
  const title = makeTitle(cleaned, family, baseSeed);
  return {
    id: opts.id ?? `model-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    title,
    prompt: cleaned,
    family,
    seed,
    style,
    colors,
    texture: true,
    createdAt: Date.now(),
    source: opts.source ?? 'text',
    imageDataUrl: opts.imageDataUrl,
    generationMs: opts.generationMs,
    rig: opts.rig,
  };
}

/* ------------------------------------------------------------------ */
/* Build, measure, dispose                                             */
/* ------------------------------------------------------------------ */
export function buildModel(spec: ModelSpec): THREE.Group {
  const builder = BUILDERS[spec.family] ?? BUILDERS.relic;
  const inner = spec.rig ? buildRiggedCharacter(spec) : builder(spec);
  inner.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(
    2.58 / Math.max(size.y, 0.01),
    3.2 / Math.max(size.x, size.z, 0.01),
  );
  inner.scale.multiplyScalar(scale);
  inner.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(inner);
  const center = box2.getCenter(new THREE.Vector3());
  inner.position.x -= center.x;
  inner.position.z -= center.z;
  inner.position.y -= box2.min.y;
  inner.updateMatrixWorld(true);

  const root = new THREE.Group();
  root.name = spec.title;
  root.add(inner);
  root.userData.spinParts = inner.userData.spinParts ?? [];
  root.userData.specId = spec.id;
  root.userData.rig = spec.rig ?? null;
  root.userData.animations = spec.rig ? makeRigClips(spec.rig) : [];
  return root;
}

export function computeStats(root: THREE.Object3D): ModelStats {
  let vertices = 0;
  let triangles = 0;
  let meshes = 0;
  const materials = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    if (pos) vertices += pos.count;
    if (geo.index) triangles += Math.floor(geo.index.count / 3);
    else if (pos) triangles += Math.floor(pos.count / 3);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m && materials.add(m));
  });
  return { vertices, triangles, materials: materials.size, meshes };
}

export function disposeModel(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m?.dispose());
  });
}
