import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Box, Check, Play, Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { onTabListKeyDown } from '../../components/a11y';

const TOOLS = [
  { name: 'Blender', mark: 'B', tone: 'bambu' },
  { name: 'Unity', mark: 'U', tone: 'creality' },
  { name: 'Godot', mark: 'G', tone: 'orca' },
  { name: 'Unreal Engine', mark: 'U', tone: 'cura' },
  { name: 'Maya', mark: 'M', tone: 'snapmaker' },
  { name: 'OrcaSlicer', mark: 'O', tone: 'flash' },
  { name: 'Bambu Studio', mark: 'B', tone: 'elegoo' },
  { name: 'PrusaSlicer', mark: 'P', tone: 'lychee' },
];

export function PrintingSection() {
  const navigate = useNavigate();

  const checks: [string, string][] = [
    ['Closed primitives', 'Yes'],
    ['Loose planes', 'None'],
    ['Export format', 'GLB'],
    ['Cost', 'Free'],
  ];

  return (
    <section id="3d-printing" className="section section--print" data-surface="light">
      <div className="print__dots" aria-hidden="true" />
      <div className="container">
        <div className="print__head">
          <div className="print__headline reveal">
            <div className="segmented">
              <a href="#3d-printing" className="is-active">Print Preview</a>
              <Link to="/#game-dev">Game Assets</Link>
            </div>
            <h2 className="section-title">
              Print-ready shapes,
              <br />
              checked before export
            </h2>
            <p className="section-lead">
              Frostform builds every model from solid 3D primitives, then hands you a GLB you can
              refine in Blender or your favorite slicer.
            </p>
            <Link to="/workspace" className="btn btn--dark">
              Open the Studio <ArrowRight size={17} />
            </Link>
          </div>
          <div className="print__stats reveal">
            <div><strong>Closed</strong><span>solid shapes, not loose planes</span></div>
            <div><strong>GLB</strong><span>open format, free to export</span></div>
            <div><strong>0</strong><span>credits, accounts or paywalls</span></div>
          </div>
        </div>

        <div className="print-lab reveal" aria-label="Sample models rendered by the Frostform engine">
          <div className="print-lab__floor" aria-hidden="true" />
          <div className="print-lab__glow" aria-hidden="true" />
          <div className="print-lab__status">
            <span className="pulse-dot" /> Sample models rendered live by the engine
            <span className="print-lab__status-sep">·</span>
            <span>Every part is named and editable</span>
          </div>

          <figure className="print-fig print-fig--couple">
            <img src="/assets/renders/model-critter.webp" alt="Mochi Cat, a chubby orange cat model" loading="lazy" decoding="async" />
            <figcaption>Mochi Cat</figcaption>
          </figure>
          <figure className="print-fig print-fig--dog">
            <img src="/assets/renders/model-relic.webp" alt="Crystal Guardian, a floating crystal artifact" loading="lazy" decoding="async" />
            <span className="print-fig__flag is-ok"><Check size={12} /> Solid parts</span>
          </figure>
          <figure className="print-fig print-fig--santa">
            <img src="/assets/renders/model-character.webp" alt="Sage of Dawn, a chibi forest wizard" loading="lazy" decoding="async" />
            <figcaption>Sage of Dawn</figcaption>
          </figure>
          <figure className="print-fig print-fig--girl">
            <img src="/assets/renders/model-rocket.webp" alt="Star Hopper, a retro toy rocket" loading="lazy" decoding="async" />
            <figcaption>Star Hopper</figcaption>
          </figure>
          <figure className="print-fig print-fig--goat">
            <img src="/assets/renders/model-mushroom.webp" alt="Mushroom Cottage, a cozy mushroom house diorama" loading="lazy" decoding="async" />
            <figcaption><Box size={12} /> Mushroom Cottage</figcaption>
          </figure>
          <figure className="print-fig print-fig--rabbit">
            <img src="/assets/renders/model-potion.webp" alt="Ember Tonic, a glowing potion bottle" loading="lazy" decoding="async" />
            <figcaption>Ember Tonic</figcaption>
          </figure>

          <div className="print-lab__legend" aria-hidden="true">
            <span><i style={{ background: '#39b54a' }} /> Solid mesh parts</span>
            <span><i style={{ background: '#ffd166' }} /> GLB ready</span>
          </div>
        </div>

        <div className="print-grid">
          <article className="glass-card print-card reveal">
            <div className="print-card__head">
              <span className="chip chip--dark">Mesh preview</span>
              <span className="chip chip--soft">Step inside</span>
            </div>
            <div className="repair-panel">
              <div className="repair-panel__model">
                <img src="/assets/renders/model-golem.webp" alt="Moss Golem mesh preview" loading="lazy" decoding="async" />
                <span className="repair-state is-ok">✓ Solid parts · ready to export</span>
              </div>
              <dl className="printability-table">
                {checks.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className="is-ok">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <h3>Built from solid parts</h3>
            <p>
              Every model is assembled from closed 3D shapes in your browser. Preview the mesh,
              then export STL, 3MF or OBJ in millimeters for your slicer or CAD tool, or a GLB
              for Blender and game engines.
            </p>
          </article>

          <article className="glass-card print-card print-card--split-card reveal">
            <div className="print-card__head">
              <span className="chip chip--dark">Named parts</span>
              <span className="chip chip--soft">Remix ready</span>
            </div>
            <div className="split-panel">
              <div className="split-panel__halo" aria-hidden="true" />
              <img src="/assets/renders/model-vehicle.webp" alt="Harvest Rover, a toy off-road buggy built from named parts" loading="lazy" decoding="async" />
              <div className="split-panel__tags" aria-hidden="true">
                <span style={{ '--x': '8%', '--y': '20%' } as React.CSSProperties}>Body<div style={{ background: '#ff7a66' }} /></span>
                <span style={{ '--x': '64%', '--y': '12%' } as React.CSSProperties}>Wheels<div style={{ background: '#ffd166' }} /></span>
                <span style={{ '--x': '72%', '--y': '66%' } as React.CSSProperties}>Roof rack<div style={{ background: '#7d8ef5' }} /></span>
                <span style={{ '--x': '22%', '--y': '72%' } as React.CSSProperties}>Spare tire<div style={{ background: '#6fe3c4' }} /></span>
              </div>
            </div>
            <h3>One model, many parts</h3>
            <p>
              Each build is assembled from separate, named parts. Swap colors, hide a part or
              combine models in your own pipeline after export. The GLB keeps every part as its
              own named node.
            </p>
          </article>
        </div>

        <article className="glass-card slicer-card reveal">
          <div className="slicer-card__copy">
            <span className="chip chip--dark">Next steps</span>
            <h3>Take it into your own tools</h3>
            <p>
              Download a GLB for any glTF-ready 3D program. For CAD and slicers, export STL,
              3MF or OBJ directly in millimeters. Frostform itself stays free and local.
            </p>
            <div className="slicer-card__formats">
              <span>GLB</span><span>STL</span><span>3MF</span><span>OBJ</span><span>PNG sprites</span>
              <i>CAD-ready · millimeters · Z-up</i>
              <em>No upload needed · files stay on your device</em>
            </div>
          </div>
          <div className="slicer-logos">
            {TOOLS.map((tool) => (
              <button
                key={tool.name}
                type="button"
                className={`slicer-tile slicer-tile--${tool.tone}`}
                onClick={() => navigate('/workspace')}
                title={`Export a CAD file for ${tool.name}`}
              >
                <span className="slicer-tile__mark">{tool.mark}</span>
                <span>{tool.name}</span>
              </button>
            ))}
          </div>
        </article>

        <div className="ship-banner reveal">
          <div className="ship-banner__icon" aria-hidden="true"><Box size={26} /></div>
          <div className="ship-banner__copy">
            <span className="eyebrow eyebrow--ink">Open source</span>
            <h3>No paywall. No credits. Free to self-host.</h3>
          </div>
          <button type="button" className="btn btn--dark" onClick={() => navigate('/workspace')}>
            Open the Studio <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Game dev section                                                    */
/* ------------------------------------------------------------------ */
const MATERIAL_TABS = [
  { id: 'FullQuality', label: 'FullQuality', filter: 'none' },
  { id: 'Albedo', label: 'Albedo', filter: 'saturate(.8) contrast(.95)' },
  { id: 'Metalness', label: 'Metalness', filter: 'grayscale(1) contrast(1.6) brightness(1.12)' },
  { id: 'Roughness', label: 'Roughness', filter: 'grayscale(1) brightness(1.25) contrast(.78)' },
  { id: 'Normals', label: 'Normals', filter: 'hue-rotate(175deg) saturate(2) contrast(1.2)' },
];

const MOTIONS = [
  { id: 'Idle', label: 'Idle' },
  { id: 'Walk', label: 'Walk' },
  { id: 'Run', label: 'Run' },
  { id: 'Jump', label: 'Jump' },
];

export function GameDevSection() {
  const { showToast } = useApp();
  const [matTab, setMatTab] = useState(MATERIAL_TABS[0]);
  const [motion, setMotion] = useState('Idle');
  const [lowView, setLowView] = useState<'clay' | 'textured'>('clay');

  return (
    <section id="game-dev" className="section section--game" data-surface="light">
      <div className="game__blob game__blob--1" aria-hidden="true" />
      <div className="game__blob game__blob--2" aria-hidden="true" />
      <div className="game__dots" aria-hidden="true" />

      <div className="container">
        <div className="game__head reveal">
          <span className="eyebrow eyebrow--purple">Sprite &amp; Rig Studio</span>
          <h2 className="section-title">
            Rigged characters,
            <br />
            ready for your engine
          </h2>
          <p className="section-lead">
            Generate a playable cast right in your browser. Every character has working arms and
            legs, six baked clips, sprite sheets and an animated GLB.
          </p>
          <Link to="/workspace?mode=sprite" className="btn btn--dark">
            Open Sprite Studio <ArrowRight size={17} />
          </Link>
        </div>

        <Link to="/discover" className="game-banner reveal">
          <img src="/assets/game/banner.webp" alt="Frostform characters and models together in a winter scene" loading="lazy" decoding="async" />
          <div className="game-banner__shade" />
          <div className="game-banner__copy">
            <span className="game-banner__tag"><Sparkles size={13} /> Sample gallery</span>
            <h3>Meet the models built by the engine.</h3>
            <p>Cottages, dragons, knights and robots. Open any prompt to make your own version.</p>
            <span className="game-banner__link">Explore the gallery <ArrowUpRight size={16} /></span>
          </div>
        </Link>

        <div className="game-grid">
          <article className="game-card game-card--pbr reveal">
            <div className="game-visual game-visual--pbr">
              <img
                src="/assets/game/pbr.webp"
                alt="Astro Bot displayed with full PBR materials"
                loading="lazy"
                decoding="async"
                style={{ filter: matTab.filter }}
              />
              <div className="material-tabs" role="tablist" aria-label="Preview material channels" onKeyDown={onTabListKeyDown}>
                {MATERIAL_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={matTab.id === tab.id}
                    className={matTab.id === tab.id ? 'is-active' : ''}
                    onClick={() => setMatTab(tab)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="game-card__body">
              <span className="eyebrow eyebrow--purple">Shading modes</span>
              <h3>Inspect every material</h3>
              <p>
                Try clay, wireframe and normal views while you orbit a model. PBR shading shows
                how each surface reacts to light before you export.
              </p>
            </div>
          </article>

          <article className="game-card game-card--rig reveal">
            <div className="game-visual game-visual--rig">
              <div className={`rig-stage rig-stage--${motion.toLowerCase()}`}>
                <div className="rig-stage__halo" aria-hidden="true" />
                <img src="/assets/renders/rig-knight.webp" alt="Frost Knight, a rigged Frostform character" loading="lazy" decoding="async" />
                <svg className="rig-skeleton" viewBox="0 0 200 260" aria-hidden="true">
                  <g stroke="rgba(255,255,255,.9)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 4">
                    <line x1="100" y1="70" x2="100" y2="142" />
                    <line x1="100" y1="142" x2="76" y2="184" />
                    <line x1="76" y1="184" x2="72" y2="226" />
                    <line x1="100" y1="142" x2="124" y2="184" />
                    <line x1="124" y1="184" x2="128" y2="226" />
                    <line x1="100" y1="92" x2="62" y2="112" />
                    <line x1="62" y1="112" x2="56" y2="148" />
                    <line x1="100" y1="92" x2="140" y2="108" />
                    <line x1="140" y1="108" x2="152" y2="78" />
                  </g>
                  <g fill="#b8ff5c" stroke="#1d1730" strokeWidth="1.6">
                    <circle cx="100" cy="70" r="5" />
                    <circle cx="100" cy="92" r="4" />
                    <circle cx="100" cy="142" r="4.5" />
                    <circle cx="76" cy="184" r="4" />
                    <circle cx="72" cy="226" r="4" />
                    <circle cx="124" cy="184" r="4" />
                    <circle cx="128" cy="226" r="4" />
                    <circle cx="62" cy="112" r="4" />
                    <circle cx="56" cy="148" r="4" />
                    <circle cx="140" cy="108" r="4" />
                    <circle cx="152" cy="78" r="4" />
                  </g>
                </svg>
              </div>
              <div className="motion-picker" role="group" aria-label="Preview bobbing motion">
                <span className="motion-picker__icon"><Play size={12} /></span>
                {MOTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={motion === item.id ? 'is-active' : ''}
                    onClick={() => setMotion(item.id)}
                    aria-pressed={motion === item.id}
                  >
                    {item.label}
                  </button>
                ))}
                <span className="motion-picker__count">20 joints · 6 clips</span>
              </div>
            </div>
            <div className="game-card__body">
              <span className="eyebrow eyebrow--purple">Rigging &amp; animation</span>
              <h3>Rig once, animate everything</h3>
              <p>
                Characters share a 20-joint rig with shoulders, elbows, hips, knees and a cape.
                Pick a clip, watch it move, then download a rigged GLB or a 48-frame sprite sheet.
              </p>
            </div>
          </article>

          <article className="game-card game-card--low reveal">
            <div className="game-visual game-visual--low">
              <div className="low-stage">
                <img
                  src="/assets/game/clay.webp"
                  alt="Untextured clay-style render of the Mochi Cat model"
                  loading="lazy"
                  decoding="async"
                  className={lowView === 'clay' ? 'is-visible' : ''}
                />
                <img
                  src="/assets/game/textured.webp"
                  alt="Textured render of the Mochi Cat model"
                  loading="lazy"
                  decoding="async"
                  className={lowView === 'textured' ? 'is-visible' : ''}
                />
                <div className="low-grid" aria-hidden="true" />
              </div>
              <div className="low-toggle" role="group" aria-label="Preview shading">
                <button
                  type="button"
                  className={lowView === 'clay' ? 'is-active' : ''}
                  onClick={() => setLowView('clay')}
                >
                  Clay
                </button>
                <button
                  type="button"
                  className={lowView === 'textured' ? 'is-active' : ''}
                  onClick={() => setLowView('textured')}
                >
                  Textured
                </button>
              </div>
              <span className="low-poly-badge">Procedural · low poly</span>
            </div>
            <div className="game-card__body">
              <span className="eyebrow eyebrow--purple">Low Poly mode</span>
              <h3>Light meshes for real-time scenes</h3>
              <p>
                Choose Frostform Low in the Engine list to build shorter, cleaner geometry for
                games and quick previews. Toggle Clay to compare shapes before texturing.
              </p>
            </div>
          </article>
        </div>

        <div className="game-compat reveal">
          <div className="game-compat__block">
            <span className="game-compat__label">GLB opens in</span>
            <div className="game-compat__chips">
              {['Unity', 'Unreal Engine', 'Godot', 'Blender', 'Maya'].map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => showToast(`${name} can open the exported GLB. CAD tools can open the STL, OBJ and 3MF files from the Studio.`)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="game-compat__block">
            <span className="game-compat__label">Export formats</span>
            <div className="game-compat__chips game-compat__chips--formats">
              {['GLB', 'STL', 'OBJ', '3MF', 'PNG sprites'].map((name) => <span key={name}>{name}</span>)}
            </div>
          </div>
        </div>

        <div className="game-usecases reveal">
          <span>More ways to use it</span>
          <div>
            {[
              ['Product mockups', '#image-to-3d'],
              ['Tabletop minis', '#3d-printing'],
              ['Game jams', '#game-dev'],
              ['Classroom demos', '#community'],
              ['Learning WebGL', '#image-to-3d'],
            ].map(([label, href]) => (
              <a key={label} href={href}>{label} <ArrowUpRight size={13} /></a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
