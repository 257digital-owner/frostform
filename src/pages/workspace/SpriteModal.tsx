import { useEffect, useState } from 'react';
import { Download, Images, LoaderCircle, PersonStanding, Play, X } from 'lucide-react';
import type { ModelSpec } from '../../types';
import { RIG_JOINTS } from '../../three/rig';
import { exportModelToGLB, slugify } from '../../three/exportGlb';
import { useApp } from '../../context/AppContext';
import { onTabListKeyDown, useFocusTrap } from '../../components/a11y';
import {
  downloadSpritePng, renderSpriteSheet, renderTurnaround, TURNAROUND_LABELS, type SpriteSheetResult,
} from '../../three/spriteRender';

const PREVIEW_CELL = 150;
const CLIP_LABELS = ['Idle', 'Walk', 'Run', 'Jump', 'Wave', 'Attack'];

export function SpriteModal({ spec, onClose }: { spec: ModelSpec; onClose: () => void }) {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'anim' | 'turn'>('anim');
  const [row, setRow] = useState(0);
  const [sheet, setSheet] = useState<SpriteSheetResult | null>(null);
  const [turn, setTurn] = useState<SpriteSheetResult | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const modalRef = useFocusTrap<HTMLDivElement>(true);
  const base = slugify(spec.title);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    setLoadingSheet(true);
    setError(null);
    setSheet(null);
    setTurn(null);
    (async () => {
      try {
        const sheetResult = await renderSpriteSheet(spec);
        if (!alive) return;
        setSheet(sheetResult);
        setLoadingSheet(false);
        const turnResult = await renderTurnaround(spec);
        if (!alive) return;
        setTurn(turnResult);
      } catch {
        if (!alive) return;
        setError('Sprite rendering needs WebGL. Use a browser with WebGL enabled.');
        setLoadingSheet(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [spec]);

  const saveSheet = () => {
    if (!sheet) return;
    downloadSpritePng(sheet, `${base}-sprite-sheet.png`);
    showToast(`Saved ${base}-sprite-sheet.png (${sheet.width} × ${sheet.height}).`, 'success');
  };

  const saveTurnaround = () => {
    if (!turn) return;
    downloadSpritePng(turn, `${base}-turnaround.png`);
    showToast(`Saved ${base}-turnaround.png (8 directions).`, 'success');
  };

  const saveGlb = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportModelToGLB(spec);
      showToast(`Saved ${base}.glb with ${RIG_JOINTS} joints and 6 clips.`, 'success');
    } catch {
      showToast('Could not export this character. Try again.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="modal-backdrop sprite-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} className="modal-card sprite-modal" role="dialog" aria-modal="true" aria-label={`Sprite sheets for ${spec.title}`}>
        <button type="button" className="modal-card__close" aria-label="Close dialog" onClick={onClose}>
          <X size={18} />
        </button>
        <div className="sprite-modal__head">
          <span className="sprite-modal__eyebrow"><Images size={13} /> Sprite sheets & rig</span>
          <h2>{spec.title}</h2>
          <p>Transparent game-ready sprites rendered from every clip, plus the rigged GLB with all 6 animations.</p>
        </div>

        <div className="sprite-modal__tabs" role="tablist" aria-label="Sprite sheet type" onKeyDown={onTabListKeyDown}>
          <button
            type="button"
            id="sprite-tab-anim"
            role="tab"
            aria-selected={tab === 'anim'}
            aria-controls="sprite-panel"
            className={tab === 'anim' ? 'is-active' : ''}
            onClick={() => setTab('anim')}
          >
            Animation sheet · 48 frames
          </button>
          <button
            type="button"
            id="sprite-tab-turn"
            role="tab"
            aria-selected={tab === 'turn'}
            aria-controls="sprite-panel"
            className={tab === 'turn' ? 'is-active' : ''}
            onClick={() => setTab('turn')}
          >
            8-view turnaround
          </button>
        </div>

        <div className="sprite-modal__body" id="sprite-panel" role="tabpanel" aria-labelledby={tab === 'anim' ? 'sprite-tab-anim' : 'sprite-tab-turn'}>
          <div className="sprite-modal__preview">
            {tab === 'anim' && (
              <div className="sprite-rows" role="tablist" aria-label="Animation clip" onKeyDown={onTabListKeyDown}>
                {(sheet?.labels ?? CLIP_LABELS).map((label, index) => (
                  <button
                    key={label}
                    id={`sprite-row-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={row === index}
                    aria-controls="sprite-preview"
                    className={row === index ? 'is-active' : ''}
                    onClick={() => setRow(index)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div
              className="sprite-window"
              id="sprite-preview"
              role={tab === 'anim' ? 'tabpanel' : undefined}
              aria-labelledby={tab === 'anim' ? `sprite-row-tab-${row}` : undefined}
            >
              {error && <div className="sprite-window__loading"><span>{error}</span></div>}
              {!error && tab === 'anim' && loadingSheet && (
                <div className="sprite-window__loading">
                  <LoaderCircle size={22} className="spin" />
                  <span>Rendering 48 frames…</span>
                  <small>Posing the rig for each clip.</small>
                </div>
              )}
              {!error && tab === 'anim' && sheet && (
                <div className="sprite-window__scroll" style={{ height: PREVIEW_CELL }}>
                  <img
                    src={sheet.dataUrl}
                    alt={`Sprite sheet row for ${sheet.labels[row] ?? ''}`}
                    draggable={false}
                    style={{ width: sheet.cols * PREVIEW_CELL, transform: `translateY(-${row * PREVIEW_CELL}px)` }}
                  />
                </div>
              )}
              {!error && tab === 'turn' && !turn && (
                <div className="sprite-window__loading">
                  <LoaderCircle size={22} className="spin" />
                  <span>Rendering 8 views…</span>
                  <small>One pose, turned all the way around.</small>
                </div>
              )}
              {!error && tab === 'turn' && turn && (
                <div className="sprite-window__scroll" style={{ height: PREVIEW_CELL }}>
                  <img
                    src={turn.dataUrl}
                    alt="8-view turnaround of the character"
                    draggable={false}
                    style={{ width: turn.cols * PREVIEW_CELL }}
                  />
                </div>
              )}
            </div>

            <div className="sprite-window__caption">
              {tab === 'anim' ? (
                <>
                  <span><Play size={12} /> {sheet ? `${sheet.labels[row]} · 8 frames` : 'Loading…'}</span>
                  <span>Scroll sideways to see all 8 frames</span>
                </>
              ) : (
                <>
                  <span><PersonStanding size={12} /> {turn ? '8 directions · 384 px cells' : 'Loading…'}</span>
                  <span title={TURNAROUND_LABELS.join(' → ')}>Front → Back → Front-Right</span>
                </>
              )}
            </div>

            {!error && tab === 'anim' && sheet && (
              <p className="sprite-modal__meta">
                PNG · {sheet.width} × {sheet.height} px · 256 px cells · transparent background · rows: Idle, Walk, Run, Jump, Wave, Attack
              </p>
            )}
            {!error && tab === 'turn' && turn && (
              <p className="sprite-modal__meta">
                PNG · {turn.width} × {turn.height} px · 384 px cells · transparent background
              </p>
            )}
          </div>

          <aside className="sprite-modal__side">
            <div className="sprite-fact">
              <PersonStanding size={15} />
              <span><strong>{RIG_JOINTS} joints</strong>Shoulders, elbows, hips, knees and cape</span>
            </div>
            <div className="sprite-fact">
              <Play size={15} />
              <span><strong>6 baked clips</strong>Idle, Walk, Run, Jump, Wave and Attack</span>
            </div>
            <div className="sprite-fact">
              <Images size={15} />
              <span><strong>56 sprites</strong>48 animation frames + 8 turnaround views</span>
            </div>

            <button type="button" className="sprite-download sprite-download--lime" disabled={!sheet} onClick={saveSheet}>
              <Download size={15} /> Animation sheet .png
            </button>
            <button type="button" className="sprite-download sprite-download--soft" disabled={!turn} onClick={saveTurnaround}>
              <Download size={15} /> 8-view turnaround .png
            </button>
            <button type="button" className="sprite-download sprite-download--dark" disabled={exporting} onClick={saveGlb}>
              {exporting ? <LoaderCircle size={15} className="spin" /> : <Download size={15} />}
              {exporting ? 'Packing rigged GLB…' : 'Rigged .glb with 6 clips'}
            </button>
            <p className="sprite-modal__note">
              The GLB stores the 20-joint skeleton as nodes, so the arms, legs, head and cape stay animatable in Blender, Unity, Unreal, Godot or any glTF viewer.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
