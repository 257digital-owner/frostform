import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Prefix root-relative public asset URLs in source modules with the site base.
 * Source files keep the usual '/assets/...' paths, and the build rewrites them
 * to '/frostform/assets/...' so they work under a GitHub Pages subpath.
 */
function publicAssets(base: string): Plugin {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return {
    name: 'frostform-public-assets',
    enforce: 'pre',
    transform(code, id) {
      if (!/\.[cm]?[jt]sx?$/.test(id) || !id.includes('/src/') || !code.includes('/assets/')) {
        return null;
      }
      const next = code.replace(/(['"])\/assets\//g, `$1${prefix}assets/`);
      return next === code ? null : { code: next, map: null };
    },
  };
}

/**
 * The on-device subject cut-out needs the onnxruntime-web WASM runtime (MIT,
 * onnxruntime-web 1.31.1) and the U-2-Netp model (Apache-2.0, 4.6 MB). Neither
 * file is stored in this repository: they are fetched once from pinned public
 * URLs and cached under node_modules/.cache/frostform. Dev serves them from the
 * app's own origin; a build emits them into dist, so the deployed site serves
 * them itself. If a fetch fails, the studio keeps working with its colour mask.
 */
const SUBJECT_ASSETS: Record<string, string> = {
  'ort/ort-wasm-simd-threaded.mjs':
    'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.mjs',
  'ort/ort-wasm-simd-threaded.wasm':
    'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm',
  'ort/ort.wasm.min.mjs': 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.mjs',
  'models/u2netp.onnx':
    'https://huggingface.co/BritishWerewolf/U-2-Netp/resolve/7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8/onnx/model.onnx',
};

const ASSET_TYPES: Record<string, string> = {
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
};

let cacheDir = '';

function subjectAssetCacheDir(): string {
  if (!cacheDir) cacheDir = path.resolve('node_modules/.cache/frostform');
  return cacheDir;
}

async function subjectAsset(file: string): Promise<Buffer | null> {
  const cache = path.join(subjectAssetCacheDir(), path.basename(file));
  try {
    if (fs.existsSync(cache) && fs.statSync(cache).size > 20_000) return fs.readFileSync(cache);
    const res = await fetch(SUBJECT_ASSETS[file]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 20_000) throw new Error('the file is incomplete');
    fs.mkdirSync(path.dirname(cache), { recursive: true });
    fs.writeFileSync(cache, buf);
    return buf;
  } catch (error) {
    console.warn(
      `[frostform] Could not fetch ${file} (${(error as Error).message}). Image to 3D will carry on without the on-device subject cut-out.`,
    );
    return null;
  }
}

function subjectAssets(base: string): Plugin {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return {
    name: 'frostform-subject-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (!url.startsWith(prefix)) return next();
        const file = url.slice(prefix.length);
        if (!(file in SUBJECT_ASSETS)) return next();
        void subjectAsset(file).then((buf) => {
          if (!buf) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
          res.setHeader('Content-Type', ASSET_TYPES[path.extname(file)]);
          res.setHeader('Content-Length', String(buf.length));
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(buf);
        });
      });
    },
    async generateBundle() {
      for (const file of Object.keys(SUBJECT_ASSETS)) {
        const buf = await subjectAsset(file);
        if (buf) this.emitFile({ type: 'asset', fileName: file, source: buf });
      }
    },
  };
}

// GitHub Pages project sites are served from /<repository-name>/.
// The deploy workflow sets VITE_BASE_PATH; local dev and preview stay at /.
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [publicAssets(base), subjectAssets(base), react()],
  optimizeDeps: {
    include: ['heic2any'],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});
