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

// GitHub Pages project sites are served from /<repository-name>/.
// The deploy workflow sets VITE_BASE_PATH; local dev and preview stay at /.
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [publicAssets(base), react()],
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
