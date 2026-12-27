# Frostform

![Frostform characters rendered by the project's own 3D engine](public/assets/game/banner.webp)

**Open-source, local-first 3D model and sprite studio that runs in your browser.**

Frostform turns text prompts and images into 3D models you can orbit, shade and
export as GLB. It also includes **Sprite Studio**, which rigs stylized characters,
renders sprite sheets and turnarounds, and exports rigged GLB files with baked
animation clips.

Everything runs on your device. There is no server, no account requirement, no
API key, and no paid plan.

**Live app:** <https://257digital-owner.github.io/frostform/>

## Screenshots

| Sprite Studio | Sample gallery |
| --- | --- |
| ![Frostform Studio with a rigged Crystal Knight, character controls and history](docs/screenshot-studio.webp) | ![Frostform sample gallery with engine-rendered builds](docs/screenshot-gallery.webp) |

![Sprite sheet dialog with clip tabs, export buttons and rig details for Crystal Knight](docs/screenshot-sprite-sheet.webp)

*Taken from the local app: Sprite Studio, the sample gallery, and the sprite sheet exports.*

## Features

- **Text to 3D**: describe a character, prop or scene and the procedural engine
  builds a real mesh with materials.
- **Image to 3D**: upload a PNG, JPG or WebP image. Its colors guide the palette
  of the generated model.
- **Agent**: a guided brief form with starter ideas that turns a short brief
  into a model.
- **One studio for 3D models and sprites**: switch between 3D Model, Image,
  Sprites and Agent modes from the left rail.
- **Style presets**: Realistic, Cute, Low Poly, Clay and Sci-Fi.
- **Engine levels**: Frostform Detail, Frostform Swift and Frostform Low.
- **Live preview**: orbit, turntable spin, grid, motion, and Textured, Clay,
  Wire and Normals shading.
- **GLB export**: download the mesh with materials and any baked animation.
  Other format buttons (FBX, OBJ, STL, 3MF) are shown for layout only and fall
  back to a GLB download.
- **Sprite Studio**: 5 character classes (Knight, Mage, Ranger, Hero, Bot), a
  20-joint rig and 6 clips (Idle, Walk, Run, Jump, Wave, Attack). Exports a
  2048 x 1536 sprite sheet, a 3072 x 384 turnaround sheet, and a rigged GLB
  with all 6 clips.
- **Sample gallery**: eight sample builds rendered by the engine, with prompts
  you can copy and use as a starting point.
- **Local history**: models you generate are saved in your browser's local
  storage. The first launch includes a set of sample models.

## Quick start

Requirements: [Node.js](https://nodejs.org/) 20.19+ (or 22.12+) and npm.

```bash
git clone <your-fork-url> frostform
cd frostform
npm install
npm run dev
```

Open <http://localhost:3000>.

To make a production build:

```bash
npm run build
npm run preview
```

`npm run build` runs the TypeScript check and then builds the site into `dist/`.
`npm run preview` serves that build on port 3000.

No environment variables, API keys or external services are needed.

## Deployment

The live app is published with GitHub Pages. Every push to `main` runs the
workflow in `.github/workflows/deploy.yml`: it installs the locked
dependencies, builds the app for the `/<repository-name>/` path, copies
`index.html` to `404.html` so client-side routes work on reload, and deploys
`dist/` to Pages.

To publish a fork, open **Settings → Pages → Build and deployment** and set
**Source** to **GitHub Actions**, then push to `main`.

## How it works

Frostform does not call an AI service or a backend. The engine in `src/three`
is written in TypeScript on top of [Three.js](https://threejs.org/) and runs
fully in the browser:

1. The prompt is parsed into a model description (subject, palette, style and
   detail level). Uploaded images are sampled for their color palette.
2. Geometry generators build the subject from primitives and custom parts, then
   apply the selected style and engine level.
3. Textures and materials are painted on canvas and shown with WebGL.
4. For sprites, the rig builder dresses the selected archetype, a 20-joint
   skeleton drives 6 animation clips, and an offscreen renderer bakes the sprite
   sheet and turnaround.
5. Export encodes the model (and clips) as binary glTF (`.glb`) with Three.js'
   `GLTFExporter`.

The interface is React + TypeScript, bundled with Vite. Routing uses React
Router. All state (local profile, saved models, open dialogs) lives in the
browser; `localStorage` key: `frostform-v1`.

## Project structure

```text
docs/                  screenshots used in this README
.github/workflows/     GitHub Pages deploy workflow
public/
  assets/              original artwork: hero pictures, engine renders, gallery art
  favicon.svg          Frostform mark
src/
  App.tsx              routes: home, gallery, workspace
  data.ts              engine options, style presets, gallery posts, footer links
  components/          header, footer, brand mark, dialogs, viewer, snow effect
  context/             app state (local profile, models, history, dialogs)
  pages/
    Home.tsx           landing page
    Discover.tsx       sample gallery with search, filters and detail dialog
    Workspace.tsx      studio: 3D generation, preview, export, history, sprites
    home/              landing page sections
    workspace/         studio controls, sprite modal, history list
  styles/              plain CSS, one file per area
  three/               procedural engine, rigs, sprite renderer, GLB export
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload on port 3000 |
| `npm run build` | Type-check with `tsc --noEmit` and build to `dist/` |
| `npm run preview` | Serve the production build on port 3000 |

## Artwork and assets

- All artwork in `public/assets/` was made for Frostform. Most of it is rendered
  by the project's own engine (models, rigs, gallery entries and the game banner).
  The three hero pictures (snowman, rabbit, market stall) were generated for this
  project.
- Fonts: **Barlow** and **Inter** are loaded from Google Fonts under the SIL Open
  Font License. System fallbacks are used when the network is unavailable.
- Frostform is an independent project. It is not affiliated with Meshy or any
  other 3D service.

The source code and the original artwork in this repository are released under
the MIT License (see [LICENSE](LICENSE)).

## Contributing

Contributions are welcome: bug reports, fixes, docs, new model generators, new
sprite prompts and accessibility improvements. Read
[CONTRIBUTING.md](CONTRIBUTING.md) for setup steps, coding conventions and pull
request tips, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community
expectations.

## License

[MIT](LICENSE) © 2026 Frostform contributors.
