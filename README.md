# Frostform

![Frostform characters rendered by the project's own 3D engine](public/assets/game/banner.webp)

**Open-source, local-first 3D model and sprite studio that runs in your browser.**

Frostform turns text prompts and images into 3D models you can orbit, shade and
export as GLB. It also includes **Sprite Studio**, which rigs stylized characters,
renders sprite sheets and turnarounds, and exports rigged GLB files with baked
animation clips.

Everything runs on your device. There is no server, no account requirement, no
API key, and no paid plan.

**Live app:** <https://frostform.onrender.com/>

## Screenshots

| Sprite Studio | Sample gallery |
| --- | --- |
| ![Frostform Studio with a rigged Crystal Knight, character controls and history](docs/screenshot-studio.webp) | ![Frostform sample gallery with engine-rendered builds](docs/screenshot-gallery.webp) |

![Sprite sheet dialog with clip tabs, export buttons and rig details for Crystal Knight](docs/screenshot-sprite-sheet.webp)

*Taken from the local app: Sprite Studio, the sample gallery, and the sprite sheet exports.*

## Features

- **Text to 3D**: describe a character, prop or scene and the procedural engine
  builds a real mesh with materials.
- **Image to 3D**: upload a PNG, JPG, WebP or HEIC image. Frostform removes a plain
  background (or keeps the full frame), then builds a solid 3D relief in the image's
  shape and colors. Choose **Sculpted** for a deep dome or **Flat plaque** for a thin
  keychain-style relief, and set the depth. Print files (STL, 3MF, OBJ) lie flat on the bed.
- **Print zone and rescale**: the studio shows a 100 mm print-zone box around the
  model. Set the longest side in millimeters (default 100 mm) and stretch X, Y and Z.
  The preview, the CAD note and every STL, 3MF and OBJ export use the chosen size.
- **Agent**: a guided brief form with starter ideas that turns a short brief
  into a model.
- **One studio for 3D models and sprites**: switch between 3D Model, Image,
  Sprites and Agent modes from the left rail.
- **Style presets**: Realistic, Cute, Low Poly, Clay and Sci-Fi.
- **Engine levels**: Frostform Detail, Frostform Swift and Frostform Low.
- **Live preview**: orbit, turntable spin, grid, motion, and Textured, Clay,
  Wire and Normals shading.
- **GLB export**: download the mesh with materials and any baked animation,
  plus STL, OBJ and 3MF files for CAD and 3D printing.
- **Game-ready GLB**: merge all parts into one static mesh, weld vertices, cut
  triangles to a budget (10k in the studio; set `polys` in the API from 100 to
  200000), merge materials into vertex colours, and add box UVs and crease-aware
  normals. Game GLB is static: for rigged characters, the rigged GLB keeps the
  6 clips.
- **Sprite Studio**: 5 character classes (Knight, Mage, Ranger, Hero, Bot), a
  20-joint rig and 6 clips (Idle, Walk, Run, Jump, Wave, Attack). Exports a
  2048 x 1536 sprite sheet, a 3072 x 384 turnaround sheet, and a rigged GLB
  with all 6 clips.
- **Sample gallery**: eight sample builds rendered by the engine, with prompts
  you can copy and use as a starting point.
- **Local history**: models you generate are saved in your browser's local
  storage. The first launch includes a set of sample models.
- **REST API and MCP server**: agents and scripts can build the same models
  from a text prompt. See [API and MCP server](#api-and-mcp-server).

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

No environment variables, API keys or external services are needed for the
studio.

## API and MCP server

The repository includes a small Node.js server that wraps the same procedural
engine: a REST API and a [Model Context Protocol](https://modelcontextprotocol.io/)
(MCP) server. Both are open source and use no AI service. Full setup steps are
also on the **API & MCP** page of the site (`/agents`).

```bash
npm install
npm start          # REST API + remote MCP on http://localhost:8787
npm run mcp        # local MCP server on stdio (for agent clients)
npm run api        # same as npm start
```

### REST API

| Method | Path | Use |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. Always open. |
| `GET` | `/api/families` | Model types, example prompts, styles, engines and formats. |
| `POST` | `/api/generate` | JSON body with `prompt` or `image`, plus optional `format`, `style`, `engine`, `detail`, `title`, `colors`, `seed`, `polys`, `relief_style`, `relief_depth`, `remove_background`, `size_mm`, `stretch`. |
| `GET` | `/api/generate` | Same result with query parameters, handy as a direct file link. |
| `GET` | `/api/openapi.json` | OpenAPI 3.1 description of the API. |
| `POST` | `/mcp` | MCP Streamable HTTP endpoint for remote agents. |

`format` is `json` (default: model details only), `glb`, `game`, `stl`, `obj` or
`3mf`. `game` returns a game-ready static GLB: one merged mesh, welded vertices,
materials merged into vertex colours, UVs, crease-aware normals, and a triangle
count set by `polys` in the POST body or the GET query (100 to 200000, default
10000). `game` is a static mesh, so use `glb` to keep a rig and its animation
clips. Binary formats return the file with `Content-Disposition`. Example:

```bash
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_KEY" \
  -d '{"prompt":"a golden retriever"}'

curl -L "http://localhost:8787/api/generate?prompt=a%20golden%20retriever&format=glb" \
  -H "Authorization: Bearer YOUR_KEY" \
  -o golden-retriever.glb
```

Omit the `Authorization` header when the server has no `FROSTFORM_API_KEY` set.

Image to 3D uses the same endpoint. Send `image` as a data URL
(`data:image/png;base64,...`) or raw base64 (PNG, JPG, WebP, GIF or AVIF, up to
10 MB). `prompt` is then optional. The relief options match the studio:

- `relief_style`: `sculpted` (default) or `flat`
- `relief_depth`: `0.4` to `2` (default `1`)
- `remove_background`: `true` (default) or `false`
- `size_mm`: longest side of STL, OBJ and 3MF exports, `10` to `400` (default `100`)
- `stretch`: `[x, y, z]`, each `0.25` to `4`

```bash
IMAGE=$(base64 -w0 logo.png)
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_KEY" \
  -d "{\"image\":\"data:image/png;base64,$IMAGE\",\"relief_style\":\"flat\",\"size_mm\":120,\"format\":\"stl\"}" \
  -o logo-relief.stl
```

MCP download links (`/api/files/...`) are signed and carry the build recipe for
the file in the link (`r=...`). When `FROSTFORM_API_KEY` is set, the link works
without the header until it expires after 1 hour. If the server restarts, sleeps
or drops the file from memory, it rebuilds the file from the signed recipe on
download, so the link keeps working. Image links store the analyzed pixel grid:
the depth grid is lossless (STL, OBJ and 3MF match the original bytes), and GLB
and game GLB links also store a compact color palette. Without a valid token, the file link
needs the key like any other `/api/*` path.

### MCP server

Tools exposed by both the stdio and HTTP servers:

- `frostform_generate_model`: build a model from a prompt or a reference image
  and save it as GLB, game-ready GLB, STL, OBJ or 3MF. Image input takes a data
  URL or base64 string and supports `relief_style`, `relief_depth`,
  `remove_background`, `size_mm`, `stretch` and `polys` (game triangle budget). Local stdio mode writes the file to disk; remote HTTP
  mode returns a signed download link that works without a key for 1 hour and
  rebuilds the file from its signed recipe after a restart or sleep.
- `frostform_preview_model`: return the title, family, style, colors and
  triangle count for a prompt or an image without making a file.
- `frostform_list_families`: list model types, example prompts, styles, engines
  and formats.

Local MCP client config (after `npm install` in your clone):

```json
{
  "mcpServers": {
    "frostform": {
      "command": "node",
      "args": ["/absolute/path/to/frostform/server/mcp-stdio.mjs"],
      "env": { "FROSTFORM_OUTPUT_DIR": "/absolute/path/to/models" }
    }
  }
}
```

Use the full path to `server/mcp-stdio.mjs`. The launcher loads the `tsx` and
packages that `npm install` put in the clone, so the MCP client can start in any
folder.

Remote MCP client config (hosted endpoint, requires your key):

```json
{
  "mcpServers": {
    "frostform": {
      "type": "http",
      "url": "https://frostform-api.onrender.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_KEY"
      }
    }
  }
}
```

Replace `YOUR_KEY` with your `FROSTFORM_API_KEY`. If you self-host without a key,
remove the `headers` block and replace the URL with your own server.

### Hosting and settings

- **Render**: [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/257digital-owner/frostform)
  One click creates a Blueprint from `render.yaml` on Render's free instance type.
  Or create a **New > Blueprint** in the Render Dashboard and pick the repo.
  `render.yaml` defines two services:
  - `frostform` is the studio, a static site at `https://frostform.onrender.com`.
    Render runs `npm ci && npm run build`, publishes `dist/`, rewrites every
    path to `/index.html` so deep links and reloads work, caches `/assets/*`,
    and sets `VITE_API_URL` to the API service.
  - `frostform-api` is the REST API and remote MCP server at
    `https://frostform-api.onrender.com`. Render runs `npm ci` and `npm start`,
    checks `/api/health`, sets Node.js 26 (`NODE_VERSION`), and sets
    `FROSTFORM_SITE_URL` to the studio URL.
  For a service created before Node.js 26 was set in `render.yaml`, open the
  service in Render, go to **Environment**, set `NODE_VERSION` to `26`, save,
  then click **Manual Deploy > Deploy latest commit**. Blueprint sync also
  applies the new value.
  After the redeploy, check that `/api/health` returns `200` and its `node`
  field starts with `v26.`.
  The API service requires `FROSTFORM_API_KEY` for `/api/*` and `/mcp`.
  Blueprint sync does not set this key; add it in the Render dashboard.
  `/api/health` and `/api/openapi.json` stay open.
- **Docker**: `docker build -t frostform-api .` then
  `docker run -p 8787:8787 frostform-api`.

| Variable | Default | Use |
| --- | --- | --- |
| `PORT` | `8787` | HTTP port. |
| `HOST` | `0.0.0.0` | Interface to listen on. |
| `FROSTFORM_API_KEY` | not set | Optional. When set, `/api/*` and `/mcp` require `Authorization: Bearer <key>` or `X-API-Key: <key>`. |
| `VITE_API_URL` | `http://localhost:8787` (in the studio code) | Studio build: API base URL for the API & MCP page. `render.yaml` sets it to `https://frostform-api.onrender.com` for the Render static site; the GitHub Pages workflow sets the same value. |
| `FROSTFORM_SITE_URL` | `https://257digital-owner.github.io/frostform` | Studio URL used in links returned to agents. `render.yaml` sets it to `https://frostform.onrender.com` for the API service. |
| `FROSTFORM_CORS_ORIGIN` | `*` | Browser origin allowed to call the API. |
| `FROSTFORM_OUTPUT_DIR` | system temp folder `frostform` | Local stdio MCP: folder for saved files. |
| `NODE_VERSION` | `26` (Render Blueprint) | Node.js version that Render installs for both services in `render.yaml`: the studio static site and the API service. `render.yaml` sets `26`; for an existing service set it in the Render dashboard and redeploy. |

Server code lives in `server/`: `engine.ts` (Node wrapper around `src/three`),
`image.ts` (headless image decoding with Sharp), `recipe.ts` (compact build
recipes for download links), `mcp.ts` (tool definitions), `mcp-stdio.ts` (local
stdio entry), `mcp-stdio.mjs` (launcher for MCP client configs) and `http.ts`
(REST API plus remote MCP). Browser and server share the image grid rules in
`src/three/imageGrid.ts`.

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
   detail level). Uploaded images become a pixel grid (shape, colors and depth)
   that is lifted into one solid relief mesh.
2. Geometry generators build the subject from primitives and custom parts, then
   apply the selected style and engine level.
3. Textures and materials are painted on canvas and shown with WebGL.
4. For sprites, the rig builder dresses the selected archetype, a 20-joint
   skeleton drives 6 animation clips, and an offscreen renderer bakes the sprite
   sheet and turnaround.
5. Export compiles the model (and clips) to binary glTF (`.glb`) with Frostform's
   own encoder in `src/three/glb/`: it flattens the scene graph, converts
   colour-only PBR materials, packs geometry and animation data into aligned
   buffer views, and writes the JSON and BIN chunks.
6. Game-ready export first runs the model through `src/three/gameMesh.ts`: it
   bakes every part into world space, merges materials into vertex colours,
   welds vertices, reduces triangles with a quadric error simplifier
   (`src/three/gameDecimate.ts`), and rebuilds crease-angle normals and box UVs.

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
    Agents.tsx         API and MCP setup page
    Workspace.tsx      studio: 3D generation, preview, export, history, sprites
    home/              landing page sections
    workspace/         studio controls, sprite modal, history list
  styles/              plain CSS, one file per area
  three/               procedural engine, rigs, sprite renderer, GLB export, game mesh
server/                Node REST API and MCP server (stdio and HTTP)
scripts/api-check.mjs  Self-contained REST API and MCP checks (npm test)
render.yaml            Render Blueprint for the studio static site and the API service
Dockerfile             Container image for the API service
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload on port 3000 |
| `npm run build` | Type-check with `tsc --noEmit` and build to `dist/` |
| `npm run preview` | Serve the production build on port 3000 |
| `npm run api` | Start the REST API and remote MCP server on port 8787 |
| `npm run mcp` | Start the local MCP server on stdio for agent clients |
| `npm start` | Same as `npm run api` (used by Render and Docker) |
| `npm test` | Start a local API on a free port and run REST and MCP checks: image input, relief options, `size_mm`, signed download links, and the local stdio MCP server. Set `API_CHECK_URL` and `API_CHECK_KEY` to run the checks against a running server, such as the Docker image |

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
