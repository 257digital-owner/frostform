import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Globe, Languages, LogOut, Menu, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FrostformLogo } from './Brand';

interface HeaderProps {
  forceSurface?: 'light' | 'dark';
  solid?: boolean;
}

export function Header({ forceSurface, solid = false }: HeaderProps) {
  const {
    user, openAuth, signOut, openAbout, openMenu, showToast,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [surface, setSurface] = useState<'light' | 'dark'>(forceSurface ?? 'light');
  const [userMenu, setUserMenu] = useState(false);

  useEffect(() => {
    setUserMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24);
      if (forceSurface) {
        setSurface(forceSurface);
        return;
      }
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-surface]'));
      let next: 'light' | 'dark' = 'light';
      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= 36 && rect.bottom > 36) {
          next = section.dataset.surface === 'dark' ? 'dark' : 'light';
        }
      }
      setSurface(next);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const timer = window.setInterval(update, 500);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.clearInterval(timer);
    };
  }, [location.pathname, forceSurface]);

  const onLightSurface = surface === 'light';
  const initial = (user?.name || 'G').trim().charAt(0).toUpperCase();

  return (
    <header
      className={[
        'site-header',
        onLightSurface ? 'site-header--on-light' : 'site-header--on-dark',
        scrolled || solid ? 'is-scrolled' : '',
        solid ? 'is-solid' : '',
      ].join(' ')}
    >
      <div className="site-header__inner">
        <div className="site-header__left">
          <button type="button" className="header-icon-btn header-burger" aria-label="Open menu" onClick={openMenu}>
            <Menu size={21} strokeWidth={2} />
          </button>
          <Link to="/" className="site-header__logo" aria-label="Frostform home">
            <FrostformLogo variant={onLightSurface ? 'dark' : 'light'} festive />
          </Link>
        </div>

        <div className="site-header__right">
          <button
            type="button"
            className="header-icon-btn header-lang"
            aria-label="Language"
            title="Language: English"
            onClick={() => showToast('Language: English (US)')}
          >
            <Languages size={17} />
          </button>
          <button type="button" className="pill-btn pill-btn--contact" onClick={openAbout}>
            Open source
          </button>

          {user ? (
            <div className="user-chip-wrap">
              <button type="button" className="user-chip" onClick={() => setUserMenu((v) => !v)} aria-expanded={userMenu}>
                <span className="user-chip__avatar">{initial}</span>
                <span className="user-chip__meta">
                  <strong>{user.name}</strong>
                  <small>Local profile</small>
                </span>
                <ChevronDown size={14} />
              </button>
              {userMenu && (
                <>
                  <button type="button" className="user-menu-scrim" aria-label="Close account menu" onClick={() => setUserMenu(false)} />
                  <div className="user-menu">
                    <div className="user-menu__head">
                      <span className="user-chip__avatar">{initial}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                    <button type="button" onClick={() => { setUserMenu(false); navigate('/workspace'); }}>
                      <Sparkles size={15} /> Open workspace
                    </button>
                    <button type="button" onClick={() => { setUserMenu(false); openAbout(); }}>
                      <Sparkles size={15} /> Open source info
                    </button>
                    <button type="button" className="is-danger" onClick={() => { setUserMenu(false); signOut(); }}>
                      <LogOut size={15} /> Log out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <button type="button" className="pill-btn pill-btn--cta" onClick={() => openAuth('signup')}>
                Sign Up Free
              </button>
              <button type="button" className="site-header__login" onClick={() => openAuth('login')}>
                Log In
              </button>
            </>
          )}

          <button
            type="button"
            className="header-icon-btn header-globe"
            aria-label="Region"
            title="Region: Global"
            onClick={() => showToast('Region: Global · English (US)')}
          >
            <Globe size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}
