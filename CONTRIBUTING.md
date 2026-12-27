# Contributing to Frostform

Thanks for your interest in Frostform. This guide covers how to run the project,
the rules that keep it open and local, and how to send a change.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Report bugs**: open an issue with your browser, operating system, the steps
  you took, what you expected and what happened. A screenshot or console message
  helps a lot.
- **Suggest features**: describe the problem you want to solve, not only the
  screen you have in mind.
- **Fix issues or build features**: see the workflow below.
- **Improve docs**: unclear steps in README or this guide are bugs too.
- **Add prompts or generators**: new ideas for the procedural engine, style
  presets and sprite characters are welcome.

## Development setup

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
git clone <your-fork-url> frostform
cd frostform
npm install
npm run dev
```

The dev server runs at <http://localhost:3000>.

Before you open a pull request, run the production check:

```bash
npm run build
```

This runs the TypeScript check (`tsc --noEmit`) and a Vite build. There is no
automated test suite yet, so also click through the area you changed in the
browser (desktop and a narrow window, if it is a UI change).

## Project rules

Frostform is free and local by design. Please keep these rules:

1. **No backend, no API keys, no telemetry.** Generation, rendering and storage
   happen in the browser. Do not add accounts on a server, analytics, ads or
   remote generation calls.
2. **No pricing, credits or paywalls.** Every feature stays free and open.
3. **Keep it offline-friendly.** The app must still work when external fonts or
   network requests fail.
4. **Stay original.** Use artwork and assets created for this project (engine
   renders are ideal). Do not add logos, images or text from other products.
5. **Follow the stack already here.** React + TypeScript + Vite, Three.js for
   3D, React Router for routes, plain CSS in `src/styles/`. Use a library only
   if the project already uses it.

## Where things live

| Area | Files |
| --- | --- |
| Procedural models, materials and styles | `src/three/procedural.ts`, `core.ts`, `characters.ts`, `creatures.ts`, `tech.ts`, `world.ts` |
| Sprite rig, parts and animation clips | `src/three/rig.ts`, `rigBuilder.ts`, `rigDress.ts`, `rigParts.ts` |
| Sprite sheet and turnaround rendering | `src/three/spriteRender.ts` |
| GLB export | `src/three/exportGlb.ts` |
| Studio UI and generation flow | `src/pages/Workspace.tsx`, `src/pages/workspace/` |
| Landing page sections | `src/pages/home/`, `src/pages/Home.tsx` |
| Gallery | `src/pages/Discover.tsx`, `src/data.ts` |
| Shared state | `src/context/AppContext.tsx` |
| Styles | `src/styles/*.css` (imported in `src/main.tsx`) |

## Coding style

- Use TypeScript with strict types; avoid `any` unless there is no practical
  alternative.
- Keep components small and put shared data in `src/data.ts` instead of
  duplicating lists.
- Put new CSS in the matching file in `src/styles/`. Reuse the existing color
  variables, buttons (`.btn`, `.btn--lime`, `.btn--outline`) and layout classes
  before adding new ones.
- Keep the class names and naming style that are already in the codebase
  (`hero__tabs`, `gallery-card`, `ws-topbar`, and so on).
- Do not rename the brand (Frostform) in user-facing text.
- Match the existing tone: short sentences, simple English, no hype.

## Pull requests

1. Fork the repository and create a topic branch.
2. Make one focused change per pull request. Update README.md when behavior,
   scripts or setup steps change.
3. Test the change with `npm run build` and a quick check in the browser. For UI
   changes, add before/after screenshots to the pull request description.
4. Write a clear title and say **why** the change is needed. Link related issues.
5. Keep commits clean and the history easy to read.

Small pull requests get reviewed faster. Draft pull requests are welcome if you
want early feedback.

## Artwork contributions

- Engine-rendered art can be produced with the project's own renders; add final
  images to `public/assets/` in WebP or SVG and keep file sizes small.
- If you add an image made outside the engine, say how it was made in the pull
  request so the project can track the origin and license of every file.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE), the same license as the rest of the project.
