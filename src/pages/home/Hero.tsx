import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, Image as ImageIcon, Layers, ScanLine, Sparkles,
} from 'lucide-react';
import { BUILT_WITH_ROW_ONE, BUILT_WITH_ROW_TWO } from '../../data';
import { useApp } from '../../context/AppContext';
import { SnowField } from '../../components/SnowField';
import { onTabListKeyDown } from '../../components/a11y';

type SlideId = 'quick' | 'print' | 'games';

const SLIDES: {
  id: SlideId;
  label: string;
  title: string;
  line1: string;
  line2: string;
}[] = [
  {
    id: 'quick',
    label: 'Quick Generate',
    title: 'Turn an idea into a 3D model.',
    line1: 'Describe a character, prop or scene. Frostform builds a real 3D mesh in your browser.',
    line2: 'Orbit it, switch shading, and export it as a GLB. No account or API key is needed.',
  },
  {
    id: 'print',
    label: 'Print Preview',
    title: 'Models built for the print bed.',
    line1: 'Every shape starts as a closed 3D primitive, ready for your printing workflow.',
    line2: 'Preview the parts, then export STL or 3MF for CAD and slicers, or a GLB for Blender and games.',
  },
  {
    id: 'games',
    label: 'Games & Sprites',
    title: 'Sprites and rigs for your next game.',
    line1: 'Generate rigged characters with working arms, legs and a cape.',
    line2: 'Download 48-frame sprite sheets, 8-view turnarounds and animated GLB files.',
  },
];

export function Hero() {
  const [slide, setSlide] = useState<SlideId>('quick');
  const { openAbout } = useApp();
  const active = SLIDES.find((s) => s.id === slide)!;

  return (
    <section className={`hero hero--${slide}`} data-surface="light" aria-label="Frostform highlights">
      <div className="hero__bg" aria-hidden="true">
        {slide === 'games' && <div className="hero__backdrop" />}
        <div className="hero__wash" />
        <div className="hero__dots" />
        <SnowField count={34} className="hero__snow" />
      </div>

      <div className="hero__content" id="hero-panel" role="tabpanel" aria-labelledby={`hero-tab-${slide}`}>
        <button
          type="button"
          className="hero__announce"
          onClick={openAbout}
        >
          <span className="hero__announce-tag">Open source</span>
          <span>Frostform is MIT licensed. Read it, run it, remix it.</span>
          <ArrowRight size={14} />
        </button>

        <div className="hero__copy" key={slide}>
          <h1>{active.title}</h1>
          <p className="hero__sub">
            {active.line1}
            <br />{' '}
            {active.line2}
          </p>
          <div className="hero__actions">
            <Link to="/workspace" className="hero__cta">
              <span className="hero__cta-spark"><Sparkles size={16} /></span>
              Open the Studio
              <ArrowRight size={18} />
            </Link>
            <span className="hero__note">Free &amp; open source · MIT</span>
          </div>
        </div>

        {/* Floating context cards */}
        <div className="hero__chips" aria-hidden="true">
          {slide === 'quick' && (
            <>
              <div className="hero-chip hero-chip--left">
                <span className="hero-chip__icon"><ImageIcon size={17} /></span>
                <div>
                  <strong>Upload Image</strong>
                  <small>PNG, JPG, WebP or HEIC · up to 20 MB</small>
                </div>
                <span className="hero-chip__badge">Image to 3D</span>
              </div>
              <div className="hero-chip hero-chip--right">
                <span className="hero-chip__ring"><Sparkles size={14} /></span>
                <div>
                  <strong>Procedural 3D engine</strong>
                  <small>Runs in your browser · no API key</small>
                </div>
              </div>
            </>
          )}
          {slide === 'print' && (
            <>
              <div className="hero-chip hero-chip--left hero-chip--list">
                <div className="hero-chip__head"><ScanLine size={15} /> Mesh preview</div>
                <ul>
                  <li><Check size={13} /> Closed primitives <b>Yes</b></li>
                  <li><Check size={13} /> Loose planes <b>None</b></li>
                  <li><Check size={13} /> Export <b>GLB · STL · 3MF</b></li>
                </ul>
              </div>
              <div className="hero-chip hero-chip--right hero-chip--split">
                <div className="hero-chip__head"><Layers size={15} /> Named parts</div>
                <div className="hero-chip__parts">
                  {['Body', 'Horn A', 'Horn B', 'Wing', 'Base'].map((part) => <span key={part}>{part}</span>)}
                </div>
              </div>
            </>
          )}
          {slide === 'games' && (
            <>
              <div className="hero-chip hero-chip--left">
                <span className="hero-chip__ring"><Sparkles size={14} /></span>
                <div>
                  <strong>Rigged characters</strong>
                  <small>20 joints · 6 baked clips</small>
                </div>
              </div>
              <div className="hero-chip hero-chip--right hero-chip--pbr">
                <div className="hero-chip__head">Shading modes</div>
                <div className="hero-chip__swatches">
                  {['#b8ff5c', '#ffc54d', '#6fe3d8', '#ff8fb3'].map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </div>
                <small>Textured · Clay · Wire · Normals</small>
              </div>
            </>
          )}
        </div>

        {/* Scene artwork: generated pieces and renders from this project's own engine */}
        <div className={`hero__scene hero__scene--${slide}`} aria-hidden="true">
          {slide === 'quick' && (
            <>
              <img className="hero-art hero-art--snowman" src="/assets/hero/snowman.webp" alt="" decoding="async" fetchPriority="high" />
              <img className="hero-art hero-art--shop" src="/assets/hero/shop.webp" alt="" decoding="async" />
              <img className="hero-art hero-art--rabbit" src="/assets/hero/rabbit.webp" alt="" decoding="async" />
            </>
          )}
          {slide === 'print' && (
            <>
              <img className="hero-art hero-art--cat" src="/assets/renders/model-critter.webp" alt="" />
              <img className="hero-art hero-art--dragon" src="/assets/renders/model-dragon.webp" alt="" />
              <img className="hero-art hero-art--mushroom" src="/assets/renders/model-mushroom.webp" alt="" />
              <img className="hero-art hero-art--rocket" src="/assets/renders/model-rocket.webp" alt="" />
              <img className="hero-art hero-art--relic" src="/assets/renders/model-relic.webp" alt="" />
            </>
          )}
          {slide === 'games' && (
            <>
              <img className="hero-art hero-art--mage" src="/assets/renders/rig-mage.webp" alt="" />
              <img className="hero-art hero-art--knight" src="/assets/renders/rig-knight.webp" alt="" />
              <img className="hero-art hero-art--bot" src="/assets/renders/rig-bot.webp" alt="" />
            </>
          )}
        </div>
      </div>

      <div className="hero__tabs" role="tablist" aria-label="Switch hero highlight" onKeyDown={onTabListKeyDown}>
        {SLIDES.map((s) => (
          <button
            key={s.id}
            id={`hero-tab-${s.id}`}
            type="button"
            role="tab"
            aria-selected={slide === s.id}
            aria-controls="hero-panel"
            className={slide === s.id ? 'is-active' : ''}
            onClick={() => setSlide(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <a className="hero__scroll-hint" href="#trusted" aria-label="Scroll to project highlights">
        <span>Scroll to explore</span>
        <ArrowUpRight size={15} />
      </a>
    </section>
  );
}

const TECH_STYLES: Record<string, string> = {
  'Three.js': 'trust-logo--lower',
  React: 'trust-logo--heavy',
  TypeScript: 'trust-logo--lower',
  Vite: 'trust-logo--heavy',
  WebGL: 'trust-logo--wide',
  'glTF 2.0': 'trust-logo--italic',
  Blender: 'trust-logo--lower',
  Unity: 'trust-logo--heavy',
  Godot: 'trust-logo--lower',
  'Unreal Engine': 'trust-logo--wide',
  Maya: 'trust-logo--italic',
  OrcaSlicer: 'trust-logo--lower',
  'Bambu Studio': 'trust-logo--wide',
  PrusaSlicer: 'trust-logo--lower',
};

function LogoTrack({ items, reverse = false }: { items: string[]; reverse?: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div className={`trust__marquee${reverse ? ' trust__marquee--reverse' : ''}`}>
      <div className="trust__track">
        {doubled.map((name, index) => (
          <span key={`${name}-${index}`} className={`trust__logo ${TECH_STYLES[name] ?? ''}`}>
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TrustStrip() {
  return (
    <section className="trust" id="trusted" data-surface="dark" aria-label="Open stack and compatible tools">
      <div className="container trust__head">
        <span className="trust__label">Open code, open formats · built with Three.js, React and Vite · GLB exports for the tools you use</span>
      </div>
      <LogoTrack items={BUILT_WITH_ROW_ONE} />
      <LogoTrack items={BUILT_WITH_ROW_TWO} reverse />
    </section>
  );
}
