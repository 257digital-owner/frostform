import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { GlobalOverlays } from './components/Modals';
import Home from './pages/Home';
import Workspace from './pages/Workspace';
import Discover from './pages/Discover';
import Agents from './pages/Agents';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const timer = window.setTimeout(() => {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      <ScrollManager />
      <Header />
      <Outlet />
    </>
  );
}

function LightPageLayout() {
  return (
    <>
      <ScrollManager />
      <Header forceSurface="dark" solid />
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <>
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
