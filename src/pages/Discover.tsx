import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, Clock, Copy, Heart, Layers, Search, Sparkles, X,
} from 'lucide-react';
import { COMMUNITY_CATEGORIES, COMMUNITY_POSTS } from '../data';
import type { CommunityPost } from '../types';
import { useApp } from '../context/AppContext';
import { SnowField } from '../components/SnowField';
import { FrostformLogo } from '../components/Brand';
import { onTabListKeyDown, useFocusTrap } from '../components/a11y';

type SortMode = 'trending' | 'newest';

export default function Discover() {
  const { isLiked, toggleLike, showToast, openAbout } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof COMMUNITY_CATEGORIES)[number]>('All');
  const [sort, setSort] = useState<SortMode>('trending');
  const [active, setActive] = useState<CommunityPost | null>(null);
  const [copied, setCopied] = useState(false);
  const modalRef = useFocusTrap<HTMLDivElement>(Boolean(active));

  const posts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = COMMUNITY_POSTS
      .map((post, index) => ({ post, index }))
      .filter(({ post }) => category === 'All' || post.category === category)
      .filter(({ post }) => !q
        || post.title.toLowerCase().includes(q)
        || post.author.toLowerCase().includes(q)
        || post.prompt.toLowerCase().includes(q))
      .sort((a, b) => (sort === 'trending' ? b.post.likes - a.post.likes : b.index - a.index));
    return list.map(({ post }) => post);
  }, [query, category, sort]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActive(null);
    };
    document.body.classList.add('no-scroll');
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', onKey);
    };
  }, [active]);

  useEffect(() => {
    setCopied(false);
  }, [active]);

  const remix = (post: CommunityPost) => {
    const prompt = `${post.prompt}, richly detailed 3D collectible with studio lighting`;
    navigate(`/workspace?prompt=${encodeURIComponent(prompt)}`);
  };

  const copyPrompt = async (post: CommunityPost) => {
    try {
      await navigator.clipboard.writeText(post.prompt);
      setCopied(true);
      showToast('Prompt copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard is blocked. Select and copy the prompt manually.', 'error');
    }
  };

  const likedCount = (post: CommunityPost) => post.likes + (isLiked(post.id) ? 1 : 0);

  return (
    <>
    <main id="main-content" tabIndex={-1} className="discover-page">
      <section className="discover-hero">
        <div className="discover-hero__glow" aria-hidden="true" />
        <div className="discover-hero__dots" aria-hidden="true" />
        <SnowField count={22} className="discover-hero__snow" />
        <div className="container discover-hero__inner">
          <span className="eyebrow eyebrow--lime"><Sparkles size={13} /> Sample gallery</span>
          <h1>Explore Sample Builds</h1>
          <p>
            Every model here is rendered from Frostform&apos;s own procedural engine. Open a prompt
            in the studio to build your own version, or use one as a starting point.
          </p>
          <div className="discover-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search models, creators or prompts…"
              aria-label="Search community models"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            )}
          </div>
          <div className="discover-hero__stats">
            <span><strong>{COMMUNITY_POSTS.length}</strong> sample builds</span>
            <span><strong>4</strong> categories</span>
            <span><strong>MIT</strong> licensed</span>
          </div>
        </div>
      </section>

      <section className="discover-gallery">
        <div className="container">
          <div className="discover-toolbar">
            <div className="discover-filters" role="tablist" aria-label="Filter by category" onKeyDown={onTabListKeyDown}>
              {COMMUNITY_CATEGORIES.map((item, i) => (
                <button
                  key={item}
                  id={`discover-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={category === item}
                  aria-controls="discover-results"
                  className={category === item ? 'is-active' : ''}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="discover-toolbar__right">
              <span className="discover-count">{posts.length} {posts.length === 1 ? 'model' : 'models'}</span>
              <div className="discover-sort" role="group" aria-label="Sort models">
                <button
                  type="button"
                  className={sort === 'trending' ? 'is-active' : ''}
                  onClick={() => setSort('trending')}
                >
                  <Heart size={13} /> Trending
                </button>
                <button
                  type="button"
                  className={sort === 'newest' ? 'is-active' : ''}
                  onClick={() => setSort('newest')}
                >
                  <Clock size={13} /> Newest
                </button>
              </div>
            </div>
          </div>

          <div
            id="discover-results"
            role="tabpanel"
            aria-labelledby={`discover-tab-${Math.max(0, COMMUNITY_CATEGORIES.indexOf(category))}`}
          >
          {posts.length === 0 ? (
            <div className="discover-empty">
              <span><Search size={26} /></span>
              <h3>No models match that search</h3>
              <p>Try a different keyword or clear the filters to see the whole gallery.</p>
              <button
                type="button"
                className="btn btn--lime"
                onClick={() => { setQuery(''); setCategory('All'); }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="gallery-grid">
              {posts.map((post) => {
                const liked = isLiked(post.id);
                return (
                  <article className="gallery-card" key={post.id}>
                    <button
                      type="button"
                      className="gallery-card__main"
                      aria-label={`Open details for ${post.title} by ${post.author}`}
                      onClick={() => setActive(post)}
                    >
                      <div className="gallery-card__image">
                        <img src={post.image} alt={post.title} loading="lazy" decoding="async" />
                      </div>
                      <div className="gallery-card__meta">
                        <strong>{post.title}</strong>
                        <span>@{post.author}</span>
                      </div>
                    </button>
                    <span className="gallery-card__tag">{post.category}</span>
                    <button
                      type="button"
                      className={`gallery-card__like${liked ? ' is-liked' : ''}`}
                      aria-label={liked ? `Unlike ${post.title}` : `Like ${post.title}`}
                      aria-pressed={liked}
                      onClick={() => toggleLike(post.id)}
                    >
                      <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
                      {likedCount(post)}
                    </button>
                    <div className="gallery-card__stats" aria-hidden="true">
                      <span><Layers size={13} /> {post.remixes}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          </div>

          <div className="discover-cta">
            <div>
              <span className="eyebrow eyebrow--lime"><Sparkles size={13} /> Your turn</span>
              <h2>Have an idea? Turn it into 3D.</h2>
              <p>Start from a prompt or a photo. It is free, open source and needs no account.</p>
            </div>
            <Link to="/workspace" className="btn btn--lime btn--lg">
              Start Creating <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {active && (
        <div
          className="discover-modal"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActive(null);
          }}
        >
          <div ref={modalRef} className="discover-modal__card" role="dialog" aria-modal="true" aria-label={active.title}>
            <button type="button" className="discover-modal__close" aria-label="Close model details" onClick={() => setActive(null)}>
              <X size={19} />
            </button>
            <div className="discover-modal__visual">
              <img src={active.image} alt={active.title} decoding="async" />
              <span className="discover-modal__tag">{active.category}</span>
            </div>
            <div className="discover-modal__info">
              <span className="eyebrow eyebrow--lime">Sample model</span>
              <h2>{active.title}</h2>
              <div className="discover-modal__author">
                <span className="highlight-avatar" style={{ background: '#b8ff5c' }}>
                  {active.author.charAt(0).toUpperCase()}
                </span>
                <div>
                  <strong>@{active.author}</strong>
                  <span>Demo gallery entry</span>
                </div>
              </div>
              <div className="discover-modal__stats">
                <span><Heart size={15} /> {likedCount(active)} likes</span>
                <span><Layers size={15} /> {active.remixes} remixes</span>
                <span><Sparkles size={15} /> 3D model</span>
              </div>
              <div className="discover-modal__prompt">
                <div>
                  <span>Prompt</span>
                  <button type="button" aria-label="Copy prompt" onClick={() => copyPrompt(active)}>
                    {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p>{active.prompt}</p>
              </div>
              <div className="discover-modal__actions">
                <button type="button" className="btn btn--lime" onClick={() => remix(active)}>
                  Remix in Workspace <ArrowUpRight size={17} />
                </button>
                <button
                  type="button"
                  className={`btn btn--ghost${isLiked(active.id) ? ' is-liked' : ''}`}
                  aria-pressed={isLiked(active.id)}
                  aria-label={`Like ${active.title}`}
                  onClick={() => toggleLike(active.id)}
                >
                  <Heart size={16} fill={isLiked(active.id) ? 'currentColor' : 'none'} />
                  {isLiked(active.id) ? 'Liked' : 'Like'}
                </button>
              </div>
              <p className="discover-modal__note">
                Remixing opens the workspace with this prompt ready to generate. Frostform will
                build its own procedural interpretation of the idea.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
    <footer className="page-footer">
      <div className="container page-footer__inner">
        <Link to="/" aria-label="Frostform home"><FrostformLogo variant="light" /></Link>
        <div>
          <Link to="/">Home</Link>
          <Link to="/discover">Gallery</Link>
          <button type="button" className="page-footer__linkbtn" onClick={openAbout}>Open source</button>
          <Link to="/workspace">Workspace</Link>
        </div>
        <span>© 2026 Frostform contributors · MIT License</span>
      </div>
    </footer>
    </>
  );
}
