import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Heart, Layers, Quote, Sparkles,
} from 'lucide-react';
import { COMMUNITY_POSTS, HIGHLIGHTS } from '../../data';
import { useApp } from '../../context/AppContext';
import { SnowField } from '../../components/SnowField';
import { onTabListKeyDown } from '../../components/a11y';

function useCountUp(target: number, active: boolean, duration = 1500) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, target, duration]);
  return value;
}

function Stat({ target, suffix, label, active }: { target: number; suffix: string; label: string; active: boolean }) {
  const value = useCountUp(target, active);
  return (
    <div className="stat">
      <strong>{value}{suffix}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Highlights() {
  const { openAbout } = useApp();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [statsActive, setStatsActive] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = statsRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setStatsActive(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStatsActive(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % HIGHLIGHTS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = HIGHLIGHTS[index];
  const previous = () => setIndex((i) => (i - 1 + HIGHLIGHTS.length) % HIGHLIGHTS.length);
  const next = () => setIndex((i) => (i + 1) % HIGHLIGHTS.length);

  return (
    <section className="section section--highlights" data-surface="dark" aria-label="Project highlights">
      <SnowField count={26} className="section__snow" />
      <div className="highlights__glow" aria-hidden="true" />
      <div className="container">
        <div className="highlights__head reveal">
          <span className="eyebrow eyebrow--lime">Why Frostform</span>
          <h2 className="section-title">Small engine, open rules</h2>
        </div>

        <div className="stats-row" ref={statsRef}>
          <Stat target={0} suffix="" label="API keys needed" active={statsActive} />
          <span className="stats-row__sep" aria-hidden="true" />
          <Stat target={20} suffix="" label="rig joints per character" active={statsActive} />
          <span className="stats-row__sep" aria-hidden="true" />
          <Stat target={6} suffix="" label="animation clips baked in" active={statsActive} />
        </div>

        <div
          className="highlight-card reveal"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="highlight-card__quote-mark" aria-hidden="true"><Quote size={26} /></div>
          <div className="highlight-card__content" key={index} id="highlight-panel" role="tabpanel" aria-labelledby={`highlight-tab-${index}`}>
            <blockquote>“{current.quote}”</blockquote>
            <div className="highlight-card__author">
              <span className="highlight-avatar" style={{ background: current.color }}>{current.initials}</span>
              <div>
                <strong>{current.name}</strong>
                <span>{current.role}</span>
              </div>
              <button
                type="button"
                className="link-arrow link-arrow--light highlight-card__story"
                onClick={openAbout}
              >
                Open source info <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
          <div className="highlight-card__controls">
            <div className="highlight-dots" role="tablist" aria-label="Choose a highlight" onKeyDown={onTabListKeyDown}>
              {HIGHLIGHTS.map((item, i) => (
                <button
                  key={item.name}
                  id={`highlight-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-label={`Highlight: ${item.name}`}
                  aria-selected={i === index}
                  aria-controls="highlight-panel"
                  className={i === index ? 'is-active' : ''}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            <div className="highlight-arrows">
              <button type="button" aria-label="Previous highlight" onClick={previous}><ChevronLeft size={19} /></button>
              <button type="button" aria-label="Next highlight" onClick={next}><ChevronRight size={19} /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const FEATURED_COMMUNITY_IDS = [0, 1, 2, 3, 4, 5, 6, 7];

export function CommunitySection() {
  const posts = FEATURED_COMMUNITY_IDS.map((i) => COMMUNITY_POSTS[i]).filter(Boolean);
  return (
    <section id="community" className="section section--community" data-surface="dark">
      <div className="container">
        <div className="community__head reveal">
          <div>
            <span className="eyebrow eyebrow--lime">Sample gallery</span>
            <h2 className="section-title">See what the engine can build</h2>
            <p className="community__lead">
              Every image here is rendered from Frostform&apos;s own procedural engine. Copy a prompt
              and make your own version.
            </p>
          </div>
          <Link to="/discover" className="btn btn--lime">
            Explore the Gallery <ArrowRight size={17} />
          </Link>
        </div>

        <div className="community-grid">
          {posts.map((post) => (
            <Link
              to="/discover"
              key={post.id}
              className="community-card reveal"
              aria-label={`${post.title} by ${post.author}`}
            >
              <span className="community-card__badge">{post.category}</span>
              <div className="community-card__image">
                <img src={post.image} alt={post.title} loading="lazy" decoding="async" />
              </div>
              <div className="community-card__meta">
                <div>
                  <strong>{post.title}</strong>
                  <span>@{post.author}</span>
                </div>
                <div className="community-card__stats">
                  <span><Heart size={13} /> {post.likes}</span>
                  <span><Layers size={13} /> {post.remixes}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="final-cta" data-surface="dark">
      <SnowField count={30} className="final-cta__snow" />
      <div className="final-cta__glow" aria-hidden="true" />
      <div className="final-cta__dots" aria-hidden="true" />
      <BellOrnament className="final-cta__bell final-cta__bell--left" />
      <BellOrnament className="final-cta__bell final-cta__bell--right" />
      <div className="container final-cta__content reveal">
        <span className="final-cta__pill"><Sparkles size={14} /> Your next model is one prompt away</span>
        <h2>Start Creating in 3D</h2>
        <p>Free and open source. No credits, no sign-up and no API key needed.</p>
        <Link to="/workspace" className="btn btn--lime btn--lg">
          Open the Studio <ArrowRight size={18} />
        </Link>
        <div className="final-cta__proof">
          <span><Heart size={13} /> MIT licensed</span>
          <span><Sparkles size={13} /> 20-joint character rigs</span>
          <span><Layers size={13} /> Runs in your browser</span>
        </div>
      </div>
    </section>
  );
}

function BellOrnament({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 156" fill="none" aria-hidden="true">
      <path d="M50 5c0-6.5 20-6.5 20 0v17H50V5z" fill="#ff8298" stroke="#cf4560" strokeWidth="2.5" />
      <circle cx="60" cy="25" r="7" fill="#ffd777" stroke="#a9651c" strokeWidth="2.5" />
      <path
        d="M60 32c-21 0-32 14-34 39-1.5 17-6 30-15 42-2.2 2.6 0 6.4 3.6 6.4h90.8c3.6 0 5.8-3.8 3.6-6.4-9-12-13.5-25-15-42-2-25-13-39-34-39z"
        fill="#f7c85a"
        stroke="#a45f18"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M62 36c17 2 26 15 28 37 1.2 14 4.4 25 11 36H72c10-12 10-28 7-44-2.5-13-8-22-17-29z"
        fill="#d9932e"
        opacity="0.55"
      />
      <path d="M38 66c1.5-15 8-22 17-25" stroke="rgba(255,255,255,.72)" strokeWidth="4" strokeLinecap="round" />
      <rect x="12" y="113" width="96" height="13" rx="6.5" fill="#e7a233" stroke="#a45f18" strokeWidth="2.6" />
      <path d="M24 116.5h34" stroke="rgba(255,255,255,.5)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="60" cy="138" r="10" fill="#ffe08a" stroke="#a45f18" strokeWidth="2.6" />
      <circle cx="57" cy="135" r="2.8" fill="rgba(255,255,255,.7)" />
      <path d="M80 26c7-13 21-17 31-12-4 11-16 18-31 12z" fill="#3fa15c" stroke="#1f6640" strokeWidth="2" />
      <path d="M84 30c11-2 22 3 27 11-9 6-21 2-27-11z" fill="#58bd72" stroke="#1f6640" strokeWidth="2" />
      <circle cx="84" cy="25" r="4.5" fill="#ff5d73" stroke="#b42c48" strokeWidth="1.6" />
      <circle cx="91" cy="33" r="4" fill="#ff7387" stroke="#b42c48" strokeWidth="1.6" />
    </svg>
  );
}
