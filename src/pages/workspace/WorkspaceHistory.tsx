import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download, Images, LoaderCircle, PersonStanding, Trash2, X } from 'lucide-react';
import type { ModelSpec, ModelStats } from '../../types';
import { FamilyGlyph } from '../../components/Brand';
import { useFocusTrap } from '../../components/a11y';
import { useApp } from '../../context/AppContext';
import { RIG_CLIP_INFO, RIG_JOINTS } from '../../three/rig';
import { exportModel, slugify } from '../../three/exportGlb';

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
  const { showToast } = useApp();
  const [gameBusy, setGameBusy] = useState(false);
  const [isOverlay, setIsOverlay] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1320px)').matches
  ));
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1320px)');
    const update = () => setIsOverlay(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const isDialog = isOverlay && open;
  const panelRef = useFocusTrap<HTMLElement>(isDialog);
  useEffect(() => {
    if (!isDialog) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDialog, onClose]);
  const isImage = selectedModel.family === 'relief' && Boolean(selectedModel.imageModel);
  const isTurnaround = Boolean(selectedModel.imageModel?.views?.side);
  const isImageRelief = isImage && !isTurnaround;
  const printMm = selectedModel.rescale?.sizeMm ?? 100;
  const godotFile = `res://${slugify(selectedModel.title)}.glb`;
  const godotScript = `extends Node3D

# Load the exported model when the scene starts (Godot 4.3 or newer).
func _ready() -> void:
\tvar gltf := GLTFDocument.new()
\tvar state := GLTFState.new()
\tif gltf.append_from_file("${godotFile}", state) == OK:
\t\tadd_child(gltf.generate_scene(state))
`;

  const copyGodotScript = async () => {
    try {
      await navigator.clipboard.writeText(godotScript);
      showToast(`Godot script copied. It loads ${godotFile} when the scene starts.`, 'success');
    } catch {
      showToast('Clipboard is blocked. Allow clipboard access, then try again.', 'error');
    }
  };

  const handleGameExport = async () => {
    if (gameBusy || exporting) return;
    setGameBusy(true);
    try {
      const { filename, triangles } = await exportModel(selectedModel, 'GAME');
      showToast(`Downloaded ${filename} (${numberFormatter.format(triangles ?? 0)} triangles, static game mesh).`, 'success');
    } catch {
      showToast('Could not build the game mesh. Try another model.', 'error');
    } finally {
      setGameBusy(false);
    }
  };

  return (
    <>
      {open && <button type="button" className="ws-history-scrim" aria-label="Close history" tabIndex={-1} aria-hidden="true" onClick={onClose} />}
      <aside
        ref={panelRef}
        id="ws-history"
        className={`ws-history${open ? ' is-open' : ''}`}
        aria-label="Generation history and model details"
        role={isDialog ? 'dialog' : undefined}
        aria-modal={isDialog ? true : undefined}
      >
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
              <span>{isTurnaround ? 'Front reference · fused into a 3D form' : 'Reference image · shape and colors applied'}</span>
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
            <span>Game ready</span>
            <div>
              <button type="button" onClick={handleGameExport} disabled={exporting || gameBusy}>
                {gameBusy ? 'Building…' : 'Game GLB · 10k'}
              </button>
            </div>
          </div>
          <p className="ws-cad-note">
            {selectedModel.rig
              ? 'Game GLB merges parts into one static, lower-poly mesh with UVs and drops the rig. Use the rigged .GLB to keep the 6 clips.'
              : 'Game GLB merges parts into one static mesh with a 10,000 triangle budget, vertex colours, UVs and crease-aware normals.'}
          </p>
          <div className="ws-detail-formats ws-detail-formats--cad">
            <span>CAD &amp; printing</span>
            <div>
              {['STL', '3MF', 'OBJ'].map((format) => (
                <button key={format} type="button" onClick={() => onExport(format)} disabled={exporting}>{format}</button>
              ))}
            </div>
          </div>
          <p className="ws-cad-note">
            {isImageRelief
              ? `Image models print flat: millimeters, Z-up, base at 0, image fills the ${printMm} mm longest side.`
              : `CAD files use millimeters, Z-up, base at 0, longest side ${printMm} mm.`}
          </p>
          <div className="ws-cad-links">
            <span>Open in CAD</span>
            <div>
              <a href="https://www.tinkercad.com/dashboard" target="_blank" rel="noreferrer">Tinkercad <ArrowUpRight size={11} /></a>
              <a href="https://cad.onshape.com/" target="_blank" rel="noreferrer">Onshape <ArrowUpRight size={11} /></a>
              <a href="https://www.freecad.org/" target="_blank" rel="noreferrer">FreeCAD <ArrowUpRight size={11} /></a>
            </div>
          </div>
          <div className="ws-godot">
            <div className="ws-cad-links">
              <span>Use in Godot</span>
              <div>
                <a href="https://godotengine.org/download/" target="_blank" rel="noreferrer">Get Godot <ArrowUpRight size={11} /></a>
                <a href="https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_3d_scenes/import_configuration.html" target="_blank" rel="noreferrer">GLB import guide <ArrowUpRight size={11} /></a>
              </div>
            </div>
            <button type="button" className="ws-godot__copy" onClick={copyGodotScript} title={`Copies a GDScript that loads ${godotFile}`}>
              <Copy size={12} /> Copy Godot script
            </button>
            <p className="ws-cad-note">Export .GLB, then drop the file into your Godot project. Or paste the script on a Node3D (Godot 4.3 or newer) to load it by code.</p>
          </div>
        </div>
      </aside>
    </>
  );
}
