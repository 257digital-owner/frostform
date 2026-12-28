import { useRef, useState, type DragEvent } from 'react';
import {
  Box, Check, Film, Image as ImageIcon, ImagePlus, Images, Layers, LoaderCircle, Lock,
  PersonStanding, Sparkles, Upload, X,
} from 'lucide-react';
import {
  AGENT_SHORTCUTS, ENGINE_OPTIONS, PROMPT_SUGGESTIONS, STYLE_OPTIONS,
} from '../../data';
import type { ModelStyle, ReliefStyle, RigArchetype } from '../../types';
import { RIG_ARCHETYPES } from '../../three/rig';
import { formatBytes, isLikelyImage, type ImageInput } from './imagePalette';

export type GenMode = 'text' | 'image' | 'agent' | 'sprite';

const SPRITE_PROMPTS = [
  { label: 'Frost knight', prompt: 'Frost knight in silver armor with a crystal sword and kite shield' },
  { label: 'Ember mage', prompt: 'Ember mage with a pointed hat, long white beard and glowing staff' },
  { label: 'Forest ranger', prompt: 'Forest ranger elf with a hooded cloak, quiver and longbow' },
  { label: 'Cozy hero', prompt: 'Cozy winter hero in a blue coat and beanie holding a glowing lantern' },
  { label: 'Neon bot', prompt: 'Neon arc bot with a glowing visor, jetpack and armored limbs' },
];

const MODE_COPY: Record<GenMode, { title: string; badge: string; note: string }> = {
  text: { title: '3D Model', badge: 'Frostform Detail', note: 'Turn a prompt or image into a textured, export-ready 3D asset.' },
  image: { title: '3D Model', badge: 'Frostform Detail', note: 'Turn your image into a solid 3D relief in its shape and colors. Pick a relief look, cut the background out or keep the full frame, and set the print size.' },
  agent: { title: '3D Model', badge: 'Frostform Detail', note: 'Turn a prompt or image into a textured, export-ready 3D asset.' },
  sprite: { title: 'Sprite Studio', badge: 'Rig v1', note: 'Generate a rigged character with working arms and legs. Export sprite sheets and animated GLB.' },
};

interface WorkspacePanelProps {
  mode: GenMode;
  onModeChange: (mode: GenMode) => void;
  prompt: string;
  onPromptChange: (value: string) => void;
  style: ModelStyle;
  onStyleChange: (style: ModelStyle) => void;
  engine: string;
  onEngineChange: (engine: string) => void;
  texture: boolean;
  onTextureChange: (value: boolean) => void;
  hd: boolean;
  onHdChange: (value: boolean) => void;
  imageInput: ImageInput | null;
  imageLoading: boolean;
  onImageFile: (file: File) => void;
  onClearImage: () => void;
  imageOptions: { style: ReliefStyle; depth: number; removeBackground: boolean };
  onImageOptionsChange: (patch: Partial<{ style: ReliefStyle; depth: number; removeBackground: boolean }>) => void;
  rigType: 'auto' | RigArchetype;
  onRigTypeChange: (value: 'auto' | RigArchetype) => void;
  generating: boolean;
  onGenerate: () => void;
}

function ToggleRow({
  title, note, checked, onChange, disabled = false,
}: {
  title: string;
  note: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={`ws-toggle-row${disabled ? ' is-disabled' : ''}`}>
      <div>
        <strong>{title}</strong>
        <span>{note}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        className={`ws-switch${checked ? ' is-on' : ''}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <i />
      </button>
    </div>
  );
}

export function WorkspacePanel({
  mode, onModeChange, prompt, onPromptChange, style, onStyleChange,
  engine, onEngineChange, texture, onTextureChange, hd, onHdChange,
  imageInput, imageLoading, onImageFile, onClearImage, imageOptions, onImageOptionsChange,
  rigType, onRigTypeChange, generating, onGenerate,
}: WorkspacePanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const activeEngine = ENGINE_OPTIONS.find((e) => e.id === engine) ?? ENGINE_OPTIONS[0];
  const copy = MODE_COPY[mode];

  const handleFiles = (files: FileList | null) => {
    const list = Array.from(files ?? []);
    const file = list.find(isLikelyImage) ?? list[0];
    if (file) onImageFile(file);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragOver(false);
    handleFiles(event.dataTransfer.files);
  };

  const surprise = () => {
    const list = mode === 'sprite' ? SPRITE_PROMPTS : PROMPT_SUGGESTIONS;
    const pick = list[Math.floor(Math.random() * list.length)];
    onPromptChange(pick.prompt);
  };

  return (
    <aside className="ws-panel" aria-label="Generation settings">
      <div className="ws-panel__head">
        <div className="ws-panel__title">
          <h2>{copy.title}</h2>
          <span className="ws-panel__version">{copy.badge}</span>
        </div>
        <p>{copy.note}</p>
      </div>

      <div className="ws-panel__modes" role="tablist" aria-label="Generation mode">
        {([
          { id: 'text', label: 'Text to 3D', icon: <Box size={14} /> },
          { id: 'image', label: 'Image to 3D', icon: <ImageIcon size={14} /> },
          { id: 'agent', label: 'Agent', icon: <Sparkles size={14} /> },
          { id: 'sprite', label: 'Sprites', icon: <PersonStanding size={14} /> },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            className={mode === tab.id ? 'is-active' : ''}
            onClick={() => onModeChange(tab.id)}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="ws-panel__scroll">
        {mode === 'text' && (
          <>
            <section className="ws-field">
              <div className="ws-field__label">
                <span>Prompt</span>
                <small>{prompt.length}/1200</small>
              </div>
              <div className="ws-textarea-wrap">
                <textarea
                  value={prompt}
                  maxLength={1200}
                  onChange={(event) => onPromptChange(event.target.value)}
                  placeholder="Describe your 3D model in detail. Mention the shape, materials, colors and mood…"
                  rows={5}
                  aria-label="Model prompt"
                />
                <button type="button" className="ws-surprise" onClick={surprise}>
                  <Sparkles size={13} /> Surprise me
                </button>
              </div>
              <div className="ws-chips">
                {PROMPT_SUGGESTIONS.slice(0, 4).map((item) => (
                  <button key={item.label} type="button" onClick={() => onPromptChange(item.prompt)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {mode === 'image' && (
          <section className="ws-field">
            <div className="ws-field__label">
              <span>Reference image</span>
              <small>PNG · JPG · WebP · HEIC</small>
            </div>
            {imageLoading ? (
              <div className="ws-dropzone is-loading" role="status" aria-live="polite">
                <span className="ws-dropzone__icon"><LoaderCircle size={20} className="ws-spin" /></span>
                <strong>Reading image…</strong>
                <small>Converting HEIC photos and reading the image shape</small>
              </div>
            ) : imageInput ? (
              <div className="ws-upload-preview">
                <button
                  type="button"
                  className="ws-upload-preview__img"
                  onClick={() => fileRef.current?.click()}
                  title="Click to replace image"
                  aria-label="Replace image"
                >
                  <img src={imageInput.dataUrl} alt="Uploaded reference" />
                </button>
                <div className="ws-upload-preview__meta">
                  <strong title={imageInput.name}>{imageInput.name}</strong>
                  <small>{formatBytes(imageInput.size)} · {imageInput.width} × {imageInput.height}</small>
                  <div className="ws-palette" aria-label="Extracted color palette">
                    {imageInput.colors.map((color, i) => (
                      <span key={`${color}-${i}`} style={{ background: color }} title={color} />
                    ))}
                    <em>Palette locked</em>
                  </div>
                </div>
                <button type="button" className="ws-upload-preview__remove" aria-label="Remove image" onClick={onClearImage}>
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div
                className={`ws-dropzone${dragOver ? ' is-dragover' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    fileRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
                }}
                onDrop={onDrop}
              >
                <span className="ws-dropzone__icon"><Upload size={20} /></span>
                <strong>Drop an image here, or click to upload</strong>
                <small>Solid 3D model from the image shape and colors · max 20 MB</small>
                <small className="ws-dropzone__hint">Tip: drop an image anywhere in Studio, or paste with Ctrl+V</small>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp,.heic,.heif"
              hidden
              onChange={(event) => {
                handleFiles(event.target.files);
                event.target.value = '';
              }}
            />
            {imageInput && (
              <div className="ws-field ws-field--sub">
                <div className="ws-field__label">
                  <span>Relief look</span>
                  <small>{imageOptions.style === 'flat' ? 'Thin plaque' : 'Deep sculpt'}</small>
                </div>
                <div className="ws-segment" role="group" aria-label="Relief style">
                  <button
                    type="button"
                    className={imageOptions.style === 'sculpted' ? 'is-active' : ''}
                    aria-pressed={imageOptions.style === 'sculpted'}
                    onClick={() => onImageOptionsChange({ style: 'sculpted' })}
                  >
                    Sculpted
                  </button>
                  <button
                    type="button"
                    className={imageOptions.style === 'flat' ? 'is-active' : ''}
                    aria-pressed={imageOptions.style === 'flat'}
                    onClick={() => onImageOptionsChange({ style: 'flat' })}
                  >
                    Flat plaque
                  </button>
                </div>
                <label className="ws-range">
                  <span>Depth</span>
                  <input
                    type="range"
                    min={0.4}
                    max={2}
                    step={0.1}
                    value={imageOptions.depth}
                    disabled={imageOptions.style === 'flat'}
                    onChange={(event) => onImageOptionsChange({ depth: Number(event.target.value) })}
                    aria-label="Relief depth"
                  />
                  <em>{imageOptions.depth.toFixed(1)}×</em>
                </label>
                <div className="ws-toggles">
                  <ToggleRow
                    title="Remove background"
                    note="Cut the subject out; turn off to keep the whole frame"
                    checked={imageOptions.removeBackground}
                    onChange={(value) => onImageOptionsChange({ removeBackground: value })}
                  />
                </div>
              </div>
            )}
            <div className="ws-field ws-field--sub">
              <div className="ws-field__label">
                <span>Prompt <em>optional</em></span>
                <small>{prompt.length}/1200</small>
              </div>
              <textarea
                className="ws-textarea-simple"
                value={prompt}
                maxLength={1200}
                rows={3}
                onChange={(event) => onPromptChange(event.target.value)}
                placeholder="Name or note for this model, e.g. “team logo mascot”…"
                aria-label="Optional image note"
              />
            </div>
          </section>
        )}

        {mode === 'agent' && (
          <>
            <section className="ws-agent-intro">
              <span className="ws-agent-intro__icon"><Sparkles size={18} /></span>
              <div>
                <strong>Chat with the 3D Agent</strong>
                <p>Describe the run once. The agent plans concepts, holds your style, and hands back editable models.</p>
              </div>
            </section>
            <section className="ws-field">
              <div className="ws-field__label">
                <span>Quick briefs</span>
                <small>Tap to start</small>
              </div>
              <div className="ws-agent-grid">
                {AGENT_SHORTCUTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className={prompt === item.prompt ? 'is-active' : ''}
                    onClick={() => onPromptChange(item.prompt)}
                  >
                    <span>
                      {item.icon === 'gift' ? <Box size={14} /> : item.icon === 'toy' ? <Sparkles size={14} /> : item.icon === 'batch' ? <Layers size={14} /> : <ImagePlus size={14} />}
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
            <section className="ws-field">
              <div className="ws-field__label">
                <span>Brief the agent</span>
                <small>{prompt.length}/1200</small>
              </div>
              <div className="ws-textarea-wrap">
                <textarea
                  value={prompt}
                  maxLength={1200}
                  rows={5}
                  onChange={(event) => onPromptChange(event.target.value)}
                  placeholder="e.g. Design a family of three cozy forest creatures for a mobile game. Keep them round, friendly and toy-like…"
                  aria-label="Agent brief"
                />
                <button type="button" className="ws-surprise" onClick={surprise}>
                  <Sparkles size={13} /> Surprise me
                </button>
              </div>
            </section>
          </>
        )}

        {mode === 'sprite' && (
          <>
            <section className="ws-field">
              <div className="ws-field__label">
                <span>Character brief</span>
                <small>{prompt.length}/1200</small>
              </div>
              <div className="ws-textarea-wrap">
                <textarea
                  value={prompt}
                  maxLength={1200}
                  onChange={(event) => onPromptChange(event.target.value)}
                  placeholder="Describe your character… e.g. “Frost knight with a crystal sword and shield”"
                  rows={4}
                  aria-label="Sprite character prompt"
                />
                <button type="button" className="ws-surprise" onClick={surprise}>
                  <Sparkles size={13} /> Surprise me
                </button>
              </div>
              <div className="ws-chips">
                {SPRITE_PROMPTS.map((item) => (
                  <button key={item.label} type="button" onClick={() => onPromptChange(item.prompt)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="ws-field">
              <div className="ws-field__label">
                <span>Character class</span>
                <small>{rigType === 'auto' ? 'Auto from brief' : 'Manual'}</small>
              </div>
              <div className="ws-rig-types">
                <button
                  type="button"
                  className={rigType === 'auto' ? 'is-active' : ''}
                  onClick={() => onRigTypeChange('auto')}
                  aria-pressed={rigType === 'auto'}
                >
                  <span><Sparkles size={14} /></span>
                  <strong>Auto</strong>
                  <small>Pick from brief</small>
                </button>
                {RIG_ARCHETYPES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={rigType === item.id ? 'is-active' : ''}
                    onClick={() => onRigTypeChange(item.id)}
                    aria-pressed={rigType === item.id}
                  >
                    <span><PersonStanding size={14} /></span>
                    <strong>{item.label}</strong>
                    <small>{item.note}</small>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        <section className="ws-field">
          <div className="ws-field__label">
            <span>Style</span>
            <small>5 presets</small>
          </div>
          <div className="ws-styles">
            {STYLE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`ws-style ws-style--${option.id}${style === option.id ? ' is-active' : ''}`}
                onClick={() => onStyleChange(option.id)}
                aria-pressed={style === option.id}
              >
                <span className="ws-style__orb" />
                <strong>{option.label}</strong>
                <small>{option.note}</small>
                {style === option.id && <span className="ws-style__check"><Check size={11} /></span>}
              </button>
            ))}
          </div>
        </section>

        {mode !== 'sprite' && (
          <>
        <section className="ws-field">
          <div className="ws-field__label">
            <span>Engine</span>
            <small>{activeEngine.quality}</small>
          </div>
          <div className="ws-engines">
            {ENGINE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={engine === item.id ? 'is-active' : ''}
                onClick={() => onEngineChange(item.id)}
                aria-pressed={engine === item.id}
              >
                <strong>{item.name}</strong>
                <span>{item.badge}</span>
              </button>
            ))}
          </div>
          <p className="ws-engine-note">{activeEngine.note}</p>
        </section>

        <section className="ws-field">
          <div className="ws-field__label">
            <span>Output</span>
            <small>PBR pipeline</small>
          </div>
          <div className="ws-toggles">
            <ToggleRow
              title="PBR Texture"
              note="Albedo, normal, metallic and roughness maps"
              checked={texture}
              onChange={onTextureChange}
            />
            <ToggleRow
              title="HD Texture · 4K"
              note="Crisp detail for close-up renders and print"
              checked={hd && texture}
              onChange={onHdChange}
              disabled={!texture}
            />
            {engine === 'lowpoly' && (
              <div className="ws-locked-row"><Lock size={13} /> Quad topology is locked to Smart Topology.</div>
            )}
          </div>
        </section>
          </>
        )}

        {mode === 'sprite' && (
          <section className="ws-field">
            <div className="ws-field__label">
              <span>Rig & animation pack</span>
              <small>Included</small>
            </div>
            <div className="ws-rig-pack">
              <div className="ws-rig-pack__row">
                <PersonStanding size={15} />
                <span><strong>20 joints</strong>Shoulders, elbows, hips, knees, spine and cape</span>
              </div>
              <div className="ws-rig-pack__row">
                <Film size={15} />
                <span><strong>6 animation clips</strong>Idle, Walk, Run, Jump, Wave and Attack</span>
              </div>
              <div className="ws-rig-pack__row">
                <Images size={15} />
                <span><strong>Sprite sheets</strong>48 animation frames + 8-view turnaround, transparent PNG</span>
              </div>
            </div>
          </section>
        )}
      </div>

      <div className="ws-panel__foot">
        <button
          type="button"
          className="ws-generate"
          disabled={generating}
          onClick={onGenerate}
        >
          {generating ? (
            <>{mode === 'sprite' ? 'Rigging character…' : 'Generating model…'}</>
          ) : (
            <><Sparkles size={16} /> {mode === 'sprite' ? 'Generate rig' : 'Generate'}</>
          )}
        </button>
        <p className="ws-panel__note">
          {mode === 'sprite'
            ? '20-joint rig, 6 clips, PNG sheets + GLB · free & open source.'
            : 'Procedural engine · runs in your browser · free & open source.'}
        </p>
      </div>
    </aside>
  );
}
