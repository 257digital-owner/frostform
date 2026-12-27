import { ArrowUpRight, Check, Download, Images, LoaderCircle, PersonStanding, Trash2, X } from 'lucide-react';
import type { ModelSpec, ModelStats } from '../../types';
import { FamilyGlyph } from '../../components/Brand';
import { RIG_CLIP_INFO, RIG_JOINTS } from '../../three/rig';

interface WorkspaceHistoryProps {
  models: ModelSpec[];
  selectedId: string;
  selectedModel: ModelSpec;
  stats: ModelStats | null;
  exporting: boolean;
  exportingFormat: string | null;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: (format: string) => void;
  onOpenSprites: () => void;
}

const numberFormatter = new Intl.NumberFormat('en-US');

function sourceLabel(model: ModelSpec): string {
  if (model.source === 'factory') return 'Starter';
  if (model.source === 'image') return 'Image to 3D';
  if (model.source === 'agent') return 'Agent';
  if (model.source === 'sprite') return 'Sprite & Rig';
  return 'Text to 3D';
}

export function WorkspaceHistory({
  models, selectedId, selectedModel, stats, exporting, exportingFormat, open, onClose, onSelect, onDelete, onExport, onOpenSprites,
}: WorkspaceHistoryProps) {
  return (
    <>
      {open && <button type="button" className="ws-history-scrim" aria-label="Close history" onClick={onClose} />}
      <aside className={`ws-history${open ? ' is-open' : ''}`} aria-label="Generation history and model details">
        <div className="ws-history__head">
          <div>
            <h2>History</h2>
            <span>{models.length} models · saved locally</span>
          </div>
          <button type="button" className="ws-icon-btn ws-history__close" aria-label="Close history" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="ws-history__list">
          {models.map((model) => {
            const selected = model.id === selectedId;
            return (
              <div key={model.id} className={`ws-history-item${selected ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="ws-history-item__main"
                  onClick={() => {
                    onSelect(model.id);
                    onClose();
                  }}
                  aria-pressed={selected}
                >
                  <span className={`ws-history-item__thumb ws-thumb--${model.family}`}>
                    <FamilyGlyph family={model.family} size={27} />
                    {model.source !== 'factory' && <i>New</i>}
                  </span>
                  <span className="ws-history-item__meta">
                    <strong>{model.title}</strong>
                    <small>{sourceLabel(model)} · {model.rig ? `${RIG_JOINTS} joints` : model.style}</small>
                  </span>
                  {selected && <span className="ws-history-item__selected"><Check size={12} /></span>}
                </button>
                {model.source !== 'factory' && (
                  <button
                    type="button"
                    className="ws-history-item__delete"
                    aria-label={`Delete ${model.title}`}
                    title="Remove from library"
                    onClick={() => onDelete(model.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="ws-history__details">
          <div className="ws-detail-head">
            <span>Selected model</span>
            <span className="ws-detail-badge"><i /> {selectedModel.rig ? `Rigged · ${RIG_CLIP_INFO.length} clips` : 'Ready to export'}</span>
          </div>
          <h3>{selectedModel.title}</h3>
          <p className="ws-detail-prompt">“{selectedModel.prompt}”</p>
          {selectedModel.imageDataUrl && (
            <div className="ws-detail-ref">
              <img src={selectedModel.imageDataUrl} alt="Reference used for this model" />
              <span>Reference image · shape and colors applied</span>
            </div>
          )}

          <div className="ws-detail-stats">
            <div><span>Triangles</span><strong>{stats ? numberFormatter.format(stats.triangles) : '—'}</strong></div>
            <div><span>Vertices</span><strong>{stats ? numberFormatter.format(stats.vertices) : '—'}</strong></div>
            <div><span>Materials</span><strong>{stats ? stats.materials : '—'}</strong></div>
            <div>
              <span>{selectedModel.rig ? 'Clips' : 'Textures'}</span>
              <strong>{selectedModel.rig ? RIG_CLIP_INFO.length : selectedModel.texture ? (selectedModel.style === 'lowpoly' ? '2K PBR' : '4K PBR') : 'None'}</strong>
            </div>
          </div>

          {selectedModel.rig ? (
            <div className="ws-detail-rig">
              <div className="ws-detail-rig__row">
                <PersonStanding size={14} /> {RIG_JOINTS} joints · shoulders, elbows, hips and knees
              </div>
              <div className="ws-detail-rig__clips">
                {RIG_CLIP_INFO.map((info) => <span key={info.name}>{info.label}</span>)}
              </div>
              <button type="button" className="ws-sheet-btn" onClick={onOpenSprites}>
                <Images size={15} /> Sprite sheets & turnaround <ArrowUpRight size={14} />
              </button>
            </div>
          ) : (
            <div className="ws-detail-maps" aria-label="Texture maps">
              <span><i style={{ background: '#b8ff5c' }} /> Albedo</span>
              <span><i style={{ background: '#ffc857' }} /> Normal</span>
              <span><i style={{ background: '#6fe3d8' }} /> Roughness</span>
              <span><i style={{ background: '#9b8cff' }} /> Metallic</span>
            </div>
          )}

          <button type="button" className="ws-export-btn" onClick={() => onExport('GLB')} disabled={exporting}>
            {exporting ? <LoaderCircle size={17} className="spin" /> : <Download size={17} />}
            {exporting
              ? `Packing ${exportingFormat ?? 'GLB'}…`
              : selectedModel.rig ? 'Download rigged .GLB' : 'Download .GLB'}
          </button>
          <div className="ws-detail-formats ws-detail-formats--cad">
            <span>CAD &amp; printing</span>
            <div>
              {['STL', '3MF', 'OBJ'].map((format) => (
                <button key={format} type="button" onClick={() => onExport(format)} disabled={exporting}>{format}</button>
              ))}
            </div>
          </div>
          <p className="ws-cad-note">CAD files use millimeters, Z-up, base at 0, longest side 100 mm.</p>
          <div className="ws-cad-links">
            <span>Open in CAD</span>
            <div>
              <a href="https://www.tinkercad.com/dashboard" target="_blank" rel="noreferrer">Tinkercad <ArrowUpRight size={11} /></a>
              <a href="https://cad.onshape.com/" target="_blank" rel="noreferrer">Onshape <ArrowUpRight size={11} /></a>
              <a href="https://www.freecad.org/" target="_blank" rel="noreferrer">FreeCAD <ArrowUpRight size={11} /></a>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
