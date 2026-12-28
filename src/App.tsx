import { useEffect, useRef } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { GlobalOverlays } from './components/Modals';
import Home from './pages/Home';
import Workspace from './pages/Workspace';
import Discover from './pages/Discover';
import Agents from './pages/Agents';

const PAGE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Frostform — Open-source 3D model & sprite studio',
    description: 'Frostform is an open-source, local-first 3D model and sprite studio. Turn prompts into procedural 3D models, rigged characters, sprite sheets and animated GLB files.',
  },
  '/discover': {
    title: 'Sample Gallery — Frostform',
    description: 'Browse sample 3D models built by the Frostform procedural engine. Open any prompt in the studio to build your own version.',
  },
  '/agents': {
    title: 'API & MCP for Agents — Frostform',
    description: 'Set up the Frostform REST API and MCP server so agents can turn text prompts into GLB, STL, OBJ or 3MF files locally.',
  },
  '/workspace': {
    title: 'Studio — Frostform',
    description: 'Build 3D models, image-to-3D forms and rigged sprites in your browser. Orbit, shade and export GLB, STL, 3MF or OBJ.',
  },
};

function RouteEffects() {
  const { pathname, hash } = useLocation();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    const key = pathname.startsWith('/workspace') ? '/workspace' : pathname;
    const meta = PAGE_META[key] ?? PAGE_META['/'];
    document.title = meta.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', meta.description);
    if (lastPath.current !== null && lastPath.current !== pathname) {
      const main = document.getElementById('main-content');
      if (main) main.focus({ preventScroll: true });
    }
    lastPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const timer = window.setTimeout(() => {
        const target = document.getElementById(id);
        if (!target) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }, 100);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);
  return null;
}

function HomeLayout() {
  return (
    <>
      <Header />
      <Outlet />
    </>
  );
}

function LightPageLayout() {
  return (
    <>
      <Header forceSurface="dark" solid />
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <>
      <RouteEffects />
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Routes>
        <Route element={<HomeLayout />}>
          <Route path="/" element={<Home />} />
        </Route>
        <Route element={<LightPageLayout />}>
          <Route path="/discover" element={<Discover />} />
          <Route path="/agents" element={<Agents />} />
        </Route>
        <Route path="/workspace" element={<Workspace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <GlobalOverlays />
    </>
  );
}
