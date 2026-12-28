import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, Copy, Sparkles,
} from 'lucide-react';
import { FACTORY_MODELS } from '../../data';
import { useApp } from '../../context/AppContext';
import { SnowField } from '../../components/SnowField';
import { ModelViewer } from '../../components/ModelViewer';
import { FamilyGlyph } from '../../components/Brand';

const SETUP_COMMAND = 'npm install && npm run dev';
const RELIC_MODEL = FACTORY_MODELS.find((m) => m.id === 'factory-relic')!;

export function ImageTo3DSection() {
  const { showToast, openAbout } = useApp();
  const [copied, setCopied] = useState(false);

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_COMMAND);
      setCopied(true);
      showToast('Setup command copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard is blocked. Select and copy the command manually.', 'error');
    }
  };

  return (
    <section id="image-to-3d" className="section section--dark img3d-section" data-surface="dark">
      <SnowField count={16} className="section__snow" />
      <div className="section-glow section-glow--teal" aria-hidden="true" />

      <div className="container img3d">
        <div className="img3d__copy reveal">
          <div className="eyebrow-row">
            <span className="eyebrow eyebrow--lime">Image to 3D</span>
            <span className="eyebrow eyebrow--muted">Local engine</span>
          </div>
          <h2 className="section-title">
            Image-guided
            <br />
            <span className="grad-text">3D models</span>
          </h2>
          <p className="section-lead">
            Upload one reference image for a solid 3D relief, or upload front, side and back
            views of a sprite to fuse into a true 3D form. Frostform reads the shape and colors,
            then builds an orbitable model you can inspect, export or refine.
          </p>
          <ul className="check-list">
            <li><Check size={15} /> Upload a photo, sketch or concept art</li>
            <li><Check size={15} /> Front, side and back views build a true 3D form</li>
            <li><Check size={15} /> Orbit, switch shading and export GLB, STL or 3MF</li>
            <li><Check size={15} /> Print files fill the full 100 mm and sit flat on the bed</li>
          </ul>
          <div className="section__actions">
            <Link to="/workspace?mode=image" className="btn btn--lime">
              Try Image to 3D <ArrowRight size={17} />
            </Link>
            <Link to="/discover" className="link-arrow">
              See sample builds <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        <div className="img3d__visual reveal">
          <div className="studio-mock">
            <div className="studio-mock__bar">
              <span className="studio-mock__dots"><i /><i /><i /></span>
              <span className="studio-mock__url">frostform.local/workspace</span>
              <span className="studio-mock__live"><i /> Live preview</span>
            </div>
            <div className="studio-mock__body">
              <div className="studio-mock__panel">
                <span className="mock-eyebrow">IMAGE TO 3D</span>
                <div className="mock-upload">
                  <div className="mock-upload__thumb"><FamilyGlyph family="relic" size={42} /></div>
                  <div>
                    <strong>concept_sketch.png</strong>
                    <small>2.4 MB · uploaded</small>
                  </div>
                  <span className="mock-upload__check"><Check size={12} /></span>
                </div>
                <div className="mock-field">
                  <span>Prompt</span>
                  <p>Floating aqua crystal artifact with golden rings and glowing runes</p>
                </div>
                <div className="mock-options">
                  <span><i /> Frostform Detail</span>
                  <span><i /> Image shape + palette</span>
                </div>
                <div className="mock-generate">
                  Generate <span>free</span>
                </div>
              </div>
              <div className="studio-mock__stage">
                <ModelViewer spec={RELIC_MODEL} interactive={false} autoRotate compact showGrid />
                <span className="mock-badge mock-badge--tl"><Sparkles size={13} /> Building geometry</span>
                <span className="mock-badge mock-badge--br">Preview updates live</span>
                <div className="mock-stage__meta">
                  <span>Live mesh</span>
                  <span>PBR shading</span>
                  <span>GLB ready</span>
                </div>
              </div>
            </div>
          </div>

          <div className="img3d__float img3d__float--top">
            <span className="img3d__float-dot" />
            <span>2D concept</span>
            <ArrowRight size={13} />
            <span>3D mesh</span>
          </div>
          <div className="img3d__float img3d__float--bottom">
            <strong>Local</strong>
            <span>runs in your browser</span>
          </div>
        </div>
      </div>

      <div className="container mcp-card">
        <div className="mcp-card__copy">
          <span className="eyebrow eyebrow--lime">OPEN SOURCE</span>
          <h3>Run the whole studio yourself</h3>
          <p>
            Frostform is a single React and Vite app powered by Three.js. Clone the repository,
            install the packages and start the dev server. Everything runs locally in your browser.
          </p>
          <div className="mcp-card__links">
            <button type="button" className="link-arrow link-arrow--light" onClick={openAbout}>
              Read the license &amp; README <ArrowUpRight size={15} />
            </button>
            <Link to="/discover" className="link-arrow link-arrow--light">
              Explore sample builds <ArrowUpRight size={15} />
            </Link>
            <Link to="/agents" className="link-arrow link-arrow--light">
              Agent setup: API &amp; MCP <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
        <div className="mcp-terminal">
          <div className="mcp-terminal__head">
            <span><i /> bash</span>
            <button type="button" onClick={copyCommand}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <code className="mcp-terminal__code">
            <span className="mcp-terminal__prompt">$</span>
            <span>npm install &amp;&amp; npm run dev</span>
          </code>
          <div className="mcp-terminal__foot">
            <span>Built with</span>
            <div>
              {['React', 'Vite', 'Three.js', 'TypeScript', 'MIT License'].map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => showToast(`${name} is part of the open Frostform stack.`)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
