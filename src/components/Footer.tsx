import { Link } from 'react-router-dom';
import { ArrowRight, Globe, Heart } from 'lucide-react';
import { FOOTER_GROUPS } from '../data';
import { useApp } from '../context/AppContext';
import { FrostformLogo } from './Brand';
import { SnowField } from './SnowField';

export function Footer() {
  const { showToast, openAbout } = useApp();

  return (
    <footer className="site-footer" data-surface="light">
      <SnowField count={16} className="site-footer__snow" />
      <div className="container site-footer__main">
        <div className="site-footer__brand">
          <Link to="/" aria-label="Frostform home">
            <FrostformLogo variant="light" festive />
          </Link>
          <p>An open-source 3D model and sprite studio that runs entirely in your browser.</p>
          <div className="site-footer__open-badge">
            <span><Heart size={13} /> Open source</span>
            <span>MIT License</span>
            <span>No accounts required</span>
          </div>
          <div className="site-footer__socials" aria-label="Project links">
            {[
              ['Source', 'Read the code and license details in the repository README.'],
              ['License', 'Frostform is released under the MIT License.'],
              ['Contribute', 'Issues and pull requests are welcome. See CONTRIBUTING.md.'],
            ].map(([label, message]) => (
              <button
                key={label}
                type="button"
                onClick={() => openAbout()}
                title={message}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="site-footer__links">
          {FOOTER_GROUPS.map((group) => (
            <div className="site-footer__col" key={group.title}>
              <h4>{group.title}</h4>
              <ul>
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="site-footer__col">
            <h4>PROJECT</h4>
            <ul>
              <li><button type="button" className="site-footer__col-btn" onClick={openAbout}>Open source info</button></li>
              <li><button type="button" className="site-footer__col-btn" onClick={openAbout}>MIT License</button></li>
              <li><button type="button" className="site-footer__col-btn" onClick={openAbout}>Contributing</button></li>
              <li><button type="button" className="site-footer__col-btn" onClick={openAbout}>How it works</button></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="container site-footer__cta-row">
        <div>
          <strong>Free to use, read and change</strong>
          <span>No pricing, no credits. Fork it, self-host it, or help make it better.</span>
        </div>
        <button type="button" className="footer-cta-btn" onClick={openAbout}>
          Open source details <ArrowRight size={16} />
        </button>
      </div>

      <div className="container site-footer__bottom">
        <span>© 2026 Frostform contributors · MIT License</span>
        <div className="site-footer__legal">
          {['MIT License', 'Contributing', 'Code of Conduct', 'Privacy: data stays in your browser'].map((item) => (
            <button key={item} type="button" onClick={openAbout}>
              {item}
            </button>
          ))}
        </div>
        <button type="button" className="site-footer__lang" onClick={() => showToast('Language: English (US)')}>
          <Globe size={14} /> English
        </button>
      </div>
    </footer>
  );
}
