import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Box, Check, CheckCircle2, Copy, Film, Image as ImageIcon,
  Printer, Sparkles, Users, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useFocusTrap } from './a11y';
import { FrostformLogo } from './Brand';

let lockCount = 0;

function useBodyLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockCount += 1;
    document.body.classList.add('no-scroll');
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) document.body.classList.remove('no-scroll');
    };
  }, [locked]);
}

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, onClose]);
}

function ModalShell({
  title, subtitle, onClose, children, size = 'md',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm' | 'md';
}) {
  useEscape(true, onClose);
  useBodyLock(true);
  const cardRef = useFocusTrap<HTMLDivElement>(true);
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={cardRef} className={`modal-card modal-card--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="modal-card__close" aria-label="Close dialog" onClick={onClose}>
          <X size={18} />
        </button>
        <h2>{title}</h2>
        {subtitle && <p className="modal-card__subtitle">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Slide-out navigation menu                                           */
/* ------------------------------------------------------------------ */
export function MenuDrawer() {
  const { menuOpen, closeMenu, openAuth, user, signOut, openAbout, showToast } = useApp();
  const navigate = useNavigate();
  useEscape(menuOpen, closeMenu);
  useBodyLock(menuOpen);
  const drawerRef = useFocusTrap<HTMLElement>(menuOpen);
  if (!menuOpen) return null;

  const go = (to: string) => {
    closeMenu();
    navigate(to);
  };

  const productLinks = [
    { label: '3D Agent', note: 'Chat from idea, photo, or sketch', icon: <Sparkles size={18} />, to: '/workspace?mode=agent' },
    { label: 'Image to 3D', note: 'Turn colors and shapes into a 3D model', icon: <ImageIcon size={18} />, to: '/workspace?mode=image' },
    { label: 'Text to 3D', note: 'Describe it, generate it', icon: <Box size={18} />, to: '/workspace' },
    { label: 'Sprite & Rig Studio', note: 'Rigged characters, sprite sheets and GLB', icon: <Film size={18} />, to: '/workspace?mode=sprite' },
    { label: 'Print preview', note: 'Mesh checklist and export tips', icon: <Printer size={18} />, to: '/#3d-printing' },
  ];
  const exploreLinks = [
    { label: 'Sample Gallery', icon: <Users size={17} />, to: '/discover' },
    { label: 'Sprite sheets', icon: <Film size={17} />, to: '/workspace?mode=sprite' },
    { label: 'Open source', icon: <Sparkles size={17} />, to: '@about' },
  ];

  return (
    <div className="drawer-layer">
      <button type="button" className="drawer-scrim" aria-label="Close menu" tabIndex={-1} aria-hidden="true" onClick={closeMenu} />
      <aside ref={drawerRef} className="menu-drawer" role="dialog" aria-modal="true" aria-label="Site navigation">
        <h2 className="sr-only">Site navigation</h2>
        <div className="menu-drawer__head">
          <Link to="/" onClick={closeMenu} aria-label="Frostform home">
            <FrostformLogo variant="light" festive />
          </Link>
          <button type="button" className="menu-drawer__close" aria-label="Close menu" onClick={closeMenu}>
            <X size={19} />
          </button>
        </div>

        <div className="menu-drawer__body">
          <div className="menu-drawer__section">
            <span className="menu-drawer__eyebrow">Create</span>
            {productLinks.map((item) => {
              const isHash = item.to.startsWith('/#');
              return isHash ? (
                <Link key={item.label} to={item.to} className="menu-drawer__product" onClick={closeMenu}>
                  <span className="menu-drawer__icon">{item.icon}</span>
                  <span><strong>{item.label}</strong><small>{item.note}</small></span>
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <button key={item.label} type="button" className="menu-drawer__product" onClick={() => go(item.to)}>
                  <span className="menu-drawer__icon">{item.icon}</span>
                  <span><strong>{item.label}</strong><small>{item.note}</small></span>
                  <ArrowRight size={16} />
                </button>
              );
            })}
          </div>

          <div className="menu-drawer__section">
            <span className="menu-drawer__eyebrow">Explore</span>
            <div className="menu-drawer__grid">
              {exploreLinks.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => (item.to === '@about' ? openAbout() : go(item.to))}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="menu-drawer__note">
            <span className="menu-drawer__note-icon"><Sparkles size={16} /></span>
            <div>
              <strong>Open source · MIT License</strong>
              <p>No pricing, no credits. Self-host it, fork it, or help make it better.</p>
              <button type="button" onClick={openAbout}>
                Read more <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="menu-drawer__foot">
          {user ? (
            <>
              <button type="button" className="btn btn--lime btn--block" onClick={() => go('/workspace')}>
                Open workspace <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={() => { signOut(); }}>
                Log out ({user.name})
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--lime btn--block" onClick={() => openAuth('signup')}>
                Sign Up Free <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={() => openAuth('login')}>
                Log In
              </button>
            </>
          )}
          <div className="menu-drawer__mini-links">
            <button type="button" onClick={openAbout}>Open source</button>
            <button type="button" onClick={() => go('/discover')}>Sample gallery</button>
            <button type="button" onClick={() => showToast('Language: English (US)')}>English</button>
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Local profile modal                                                 */
/* ------------------------------------------------------------------ */
export function AuthModal() {
  const { authMode, closeAuth, openAuth, signIn, showToast } = useApp();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setPassword('');
    setName('');
  }, [authMode]);

  if (!authMode) return null;
  const isSignup = authMode === 'signup';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Your password needs at least 6 characters.');
      return;
    }
    if (isSignup && name.trim().length < 2) {
      setError('Tell us what to call you.');
      return;
    }
    const displayName = name.trim() || email.trim().split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    signIn({ name: displayName, email: email.trim() });
    showToast(isSignup ? `Welcome, ${displayName}! Your local profile is ready.` : `Welcome back, ${displayName}.`, 'success');
    navigate('/workspace');
  };

  const handleDemo = () => {
    signIn({ name: 'Demo Maker', email: 'demo@localhost' });
    showToast('Signed in with the demo profile.', 'success');
    navigate('/workspace');
  };

  return (
    <ModalShell
      title={isSignup ? 'Create your local profile' : 'Welcome back to Frostform'}
      subtitle={isSignup
        ? 'Start generating 3D models in under a minute. No email is sent and no server account is created.'
        : 'Log in to pick up where your models left off.'}
      onClose={closeAuth}
      size="sm"
    >
      <button type="button" className="oauth-btn" onClick={handleDemo}>
        <span className="oauth-btn__g" aria-hidden="true">✦</span>
        Continue with demo profile
      </button>
      <div className="modal-divider"><span>or continue with email</span></div>
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        {isSignup && (
          <label>
            <span>Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" autoComplete="name" />
          </label>
        )}
        <label>
          <span>Email (local only)</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>
        <label>
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--lime btn--block">
          {isSignup ? 'Create local profile' : 'Log in'} <ArrowRight size={16} />
        </button>
      </form>
      <p className="modal-switch">
        {isSignup ? 'Already have an account?' : 'New to Frostform?'}{' '}
        <button type="button" onClick={() => openAuth(isSignup ? 'login' : 'signup')}>
          {isSignup ? 'Log in' : 'Sign up free'}
        </button>
      </p>
      <p className="modal-fineprint">
        Frostform is open source and local-first. This profile is stored only in this browser.
      </p>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Open source modal                                                   */
/* ------------------------------------------------------------------ */
export function AboutModal() {
  const { aboutOpen, closeAbout, showToast } = useApp();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const setupCommand = 'npm install && npm run dev';

  useEffect(() => {
    if (aboutOpen) setCopied(false);
  }, [aboutOpen]);

  if (!aboutOpen) return null;

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(setupCommand);
      setCopied(true);
      showToast('Setup command copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard is blocked. Select and copy the command manually.', 'error');
    }
  };

  const go = (to: string) => {
    closeAbout();
    navigate(to);
  };

  return (
    <ModalShell
      title="Open source, MIT licensed"
      subtitle="Frostform is free software: run it, read it, change it and share it."
      onClose={closeAbout}
    >
      <div className="about-grid">
        <section className="about-card">
          <h3>MIT License</h3>
          <p>Use Frostform for personal or commercial work, modify it, and share copies. Keep the copyright and license notice.</p>
        </section>
        <section className="about-card">
          <h3>Runs locally</h3>
          <p>All 3D generation happens in your browser. There is no server, no tracking and no API key. Your models stay in local storage.</p>
        </section>
        <section className="about-card">
          <h3>Contributing</h3>
          <p>Read README.md for the project tour and CONTRIBUTING.md for setup, coding style and pull request tips. Issues and ideas are welcome.</p>
        </section>
        <section className="about-card">
          <h3>Artwork and code</h3>
          <p>The code is MIT licensed. Homepage artwork is rendered from Frostform&apos;s own engine or generated for this project. Built with React, Three.js and Vite.</p>
        </section>
      </div>
      <div className="about-command">
        <code><span>$</span> {setupCommand}</code>
        <button type="button" onClick={copyCommand}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="about-actions">
        <button type="button" className="btn btn--lime btn--block" onClick={() => go('/workspace')}>
          Open the Studio <ArrowRight size={16} />
        </button>
        <button type="button" className="btn btn--outline btn--block" onClick={() => go('/workspace?mode=sprite')}>
          Try Sprite Studio
        </button>
      </div>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Global layer                                                        */
/* ------------------------------------------------------------------ */
export function GlobalOverlays() {
  const { toast } = useApp();
  return (
    <>
      <MenuDrawer />
      <AuthModal />
      <AboutModal />
      {toast && (
        <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite" aria-atomic="true" key={toast.id}>
          {toast.tone === 'success' ? <CheckCircle2 size={17} /> : toast.tone === 'error' ? <X size={17} /> : <Sparkles size={16} />}
          <span>{toast.text}</span>
        </div>
      )}
    </>
  );
}
