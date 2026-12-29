import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Box, Check, Copy, Download, Layers, Lock, Share2, Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SnowField } from '../components/SnowField';
import { Footer } from '../components/Footer';
import { onTabListKeyDown } from '../components/a11y';

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, '')) || 'http://localhost:8787';
const REPO_URL = 'https://github.com/257digital-owner/frostform';

const CLONE_SNIPPET = `git clone ${REPO_URL}.git
cd frostform
npm install`;

const MCP_LOCAL_CONFIG = `{
  "mcpServers": {
    "frostform": {
      "command": "node",
      "args": ["/absolute/path/to/frostform/server/mcp-stdio.mjs"],
      "env": {
        "FROSTFORM_OUTPUT_DIR": "/absolute/path/to/models"
      }
    }
  }
}`;

const MCP_REMOTE_CONFIG = `{
  "mcpServers": {
    "frostform": {
      "type": "http",
      "url": "${API_BASE}/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_KEY"
      }
    }
  }
}`;

const AGENT_PROMPT = 'Use Frostform to build a golden retriever as a GLB for Godot, then tell me where the file is saved.';

const RUN_LOCAL = `npm install
npm start

# REST API:  http://localhost:8787/api
# MCP:       http://localhost:8787/mcp
# OpenAPI:   http://localhost:8787/api/openapi.json`;

const DEPLOY_RENDER = `# Push your fork to GitHub, then in Render:
# New > Blueprint > pick the repo. render.yaml sets Node.js 26 (NODE_VERSION),
# the build, start command, free plan and /api/health check for you.
#
# Optional environment variables:
# FROSTFORM_API_KEY=your-secret-key
#
# Existing service on an older Node.js? In Render: Environment >
# NODE_VERSION = 26 > Save, then Manual Deploy > Deploy latest commit.`;

const RENDER_DEPLOY_URL = `https://render.com/deploy?repo=${REPO_URL}`;

const DEPLOY_DOCKER = `docker build -t frostform-api .
docker run -p 8787:8787 -e FROSTFORM_API_KEY=your-secret-key frostform-api`;

const CURL_PREVIEW = `API_BASE=${API_BASE}
API_KEY=YOUR_KEY

curl -s -X POST "$API_BASE/api/generate" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $API_KEY" \\
  -d '{"prompt":"a golden retriever"}'`;

const CURL_GLB = `curl -L "${API_BASE}/api/generate?prompt=a%20golden%20retriever&format=glb" \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -o golden-retriever.glb`;

const CURL_GAME = `# One static, merged, lower-poly mesh for a game engine. polys sets the
# triangle budget (100 to 200000, default 10000). It works in POST and GET.
curl -s -X POST "${API_BASE}/api/generate" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -d '{"prompt":"a race car","format":"game","polys":10000}' \\
  -o race-car-game.glb`;

const CURL_STL = `curl -s -X POST "${API_BASE}/api/generate" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -d '{"prompt":"a green dragon","format":"stl","colors":["#22aa55","#114422","#ffee88"]}' \\
  -o forest-dragon.stl`;

const CURL_IMAGE = `# Add a reference image as a base64 data URL and build a printable relief.
# On macOS use: IMAGE=$(base64 -i logo.png)
IMAGE=$(base64 -w0 logo.png)
curl -s -X POST "${API_BASE}/api/generate" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -d "{\\"image\\":\\"data:image/png;base64,$IMAGE\\",\\"relief_style\\":\\"flat\\",\\"relief_depth\\":1,\\"size_mm\\":120,\\"format\\":\\"stl\\"}" \\
  -o logo-relief.stl`;

const SAMPLE_RESPONSE = `{
  "title": "Golden Retriever",
  "prompt": "a golden retriever",
  "family": "critter",
  "familyLabel": "Creature",
  "style": "cute",
  "engine": "flagship",
  "colors": ["#f2b33d", "#8f5518", "#fff1b8"],
  "stats": { "triangles": 16024, "vertices": 12849, "materials": 14, "meshes": 46 },
  "workspaceUrl": "https://257digital-owner.github.io/frostform/workspace?prompt=a%20golden%20retriever",
  "links": {
    "glb": "${API_BASE}/api/generate?prompt=a+golden+retriever&format=glb",
    "stl": "${API_BASE}/api/generate?prompt=a+golden+retriever&format=stl"
  }
}`;

const TOOLS = [
  {
    name: 'frostform_generate_model',
    note: 'Builds a model from a prompt or a reference image and saves it as GLB, game-ready GLB, STL, OBJ or 3MF. Set format to game and polys (100 to 200000, default 10000) to get one static merged mesh with vertex colours, UVs and crease-aware normals. Image input takes a base64 data URL and builds a relief; use relief_style, relief_depth, remove_background, size_mm and stretch to tune it. Local mode writes the file to disk. Remote mode returns a signed download link that works for 1 hour without a key, and the file is rebuilt from the signed recipe in the link if the server restarts.',
  },
  {
    name: 'frostform_preview_model',
    note: 'Checks the title, model type, style, colors and triangle count for a prompt or a reference image before exporting. Makes no file.',
  },
  {
    name: 'frostform_list_families',
    note: 'Lists the 20 model types with example prompts, plus styles, engines and output formats.',
  },
];

const ENDPOINTS = [
  { method: 'GET', path: '/api/health', note: 'Health check. Always open, no key needed.' },
  { method: 'GET', path: '/api/families', note: 'Model types, example prompts, styles, engines and formats.' },
  { method: 'POST', path: '/api/generate', note: 'JSON body: prompt or image (data URL or base64), format (json, glb, game, stl, obj, 3mf), style, engine, detail, title, colors, seed, polys (game triangle budget, 100 to 200000, default 10000), relief_style, relief_depth, remove_background, size_mm, stretch. Returns JSON details or the model file.' },
  { method: 'GET', path: '/api/generate', note: 'Direct file link with query parameters: prompt, format (json, glb, game, stl, obj, 3mf), style, engine, title, colors, seed, polys (100 to 200000, default 10000), size_mm, stretch.' },
  { method: 'GET', path: '/api/openapi.json', note: 'OpenAPI 3.1 description of the API.' },
  { method: 'POST', path: '/mcp', note: 'MCP Streamable HTTP endpoint for agents.' },
];

const ENV_VARS: [string, string, string][] = [
  ['PORT', '8787', 'Port for the HTTP server.'],
  ['HOST', '0.0.0.0', 'Network interface to listen on.'],
  ['FROSTFORM_API_KEY', 'not set', 'Optional. When set, /api/* and /mcp need Authorization: Bearer <key> or X-API-Key: <key>. MCP download links are signed and work without the key for 1 hour.'],
  ['FROSTFORM_SITE_URL', 'https://257digital-owner.github.io/frostform', 'Studio URL used in links returned to agents.'],
  ['FROSTFORM_CORS_ORIGIN', '*', 'Browser origin allowed to call the API. Set one origin to limit access.'],
  ['FROSTFORM_OUTPUT_DIR', 'system temp folder/frostform', 'Local stdio MCP only: folder for saved model files.'],
];

function CodeBlock({
  id, title, code, copiedKey, onCopy,
}: {
  id: string;
  title: string;
  code: string;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}) {
  const copied = copiedKey === id;
  return (
    <div className="agents-code">
      <div className="agents-code__head">
        <span><i /> {title}</span>
        <button type="button" onClick={() => onCopy(id, code)} aria-label={`Copy ${title}`}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function Agents() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'local' | 'remote'>('local');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast('Copied to clipboard.', 'success');
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      showToast('Clipboard is blocked. Select and copy the text manually.', 'error');
    }
  };

  const codeProps = { copiedKey, onCopy: copy };

  return (
    <>
    <main className="agents-page" id="main-content" tabIndex={-1}>
      <section className="agents-hero">
        <div className="agents-hero__glow" aria-hidden="true" />
        <SnowField count={20} className="agents-hero__snow" />
        <div className="container agents-hero__inner">
          <span className="eyebrow eyebrow--lime"><Sparkles size={13} /> API &amp; MCP for agents</span>
          <h1>Put Frostform in your agent</h1>
          <p>
            Frostform now ships with a Model Context Protocol (MCP) server and a REST API. They use the
            same procedural engine as the studio, so your agent can turn a text prompt into a GLB, STL,
            OBJ or 3MF file. No AI service or API key is needed.
          </p>
          <div className="agents-hero__actions">
            <a className="btn btn--lime" href="#mcp">MCP setup <ArrowRight size={17} /></a>
            <a className="btn btn--outline" href="#api">REST API <ArrowUpRight size={16} /></a>
          </div>
          <div className="agents-hero__chips">
            <span><Box size={13} /> 20 model types</span>
            <span><Download size={13} /> GLB, game GLB, STL, OBJ, 3MF</span>
            <span><Layers size={13} /> 3 MCP tools</span>
            <span><Lock size={13} /> Optional API key</span>
          </div>
        </div>
      </section>

      <section className="agents-section" id="mcp">
        <div className="container">
          <div className="agents-section__head">
            <span className="eyebrow eyebrow--lime">For agent clients</span>
            <h2>MCP server</h2>
            <p>
              Add Frostform as an MCP server in Claude Desktop, Cursor, VS Code, Windsurf or any other
              MCP client. Your agent then gets three tools it can call on its own.
            </p>
          </div>

          <div className="agents-card agents-mcp">
            <div className="agents-tabs" role="tablist" aria-label="MCP connection type" onKeyDown={onTabListKeyDown}>
              <button
                type="button"
                id="mcp-tab-local"
                role="tab"
                aria-selected={tab === 'local'}
                aria-controls="mcp-panel"
                className={tab === 'local' ? 'is-active' : ''}
                onClick={() => setTab('local')}
              >
                Local (stdio)
              </button>
              <button
                type="button"
                id="mcp-tab-remote"
                role="tab"
                aria-selected={tab === 'remote'}
                aria-controls="mcp-panel"
                className={tab === 'remote' ? 'is-active' : ''}
                onClick={() => setTab('remote')}
              >
                Remote (HTTP)
              </button>
            </div>

            {tab === 'local' ? (
              <div className="agents-panel" id="mcp-panel" role="tabpanel" aria-labelledby="mcp-tab-local">
                <ol className="agents-steps">
                  <li>
                    <strong>Get the code and install the packages.</strong>
                    <span>Needs Node.js 20.19+ or 22.12+. You only do this once.</span>
                    <CodeBlock id="clone" title="bash" code={CLONE_SNIPPET} {...codeProps} />
                  </li>
                  <li>
                    <strong>Add Frostform to your MCP client config.</strong>
                    <span>
                      Replace <code className="agents-inline">/absolute/path/to/frostform</code> with the full folder
                      path of your clone. Keep the full path: the launcher uses the packages that{' '}
                      <code className="agents-inline">npm install</code> put in the clone, so your MCP client can start in
                      any folder. The optional <code className="agents-inline">FROSTFORM_OUTPUT_DIR</code> sets where
                      model files are saved (default: a <code className="agents-inline">frostform</code> folder in
                      your system temp folder).
                    </span>
                    <CodeBlock id="local-config" title="mcp config (JSON)" code={MCP_LOCAL_CONFIG} {...codeProps} />
                  </li>
                  <li>
                    <strong>Ask your agent.</strong>
                    <div className="agents-quote">
                      <p>“{AGENT_PROMPT}”</p>
                      <button type="button" onClick={() => copy('agent-prompt', AGENT_PROMPT)} aria-label="Copy example prompt">
                        {copiedKey === 'agent-prompt' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === 'agent-prompt' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <span>
                      The tool returns the saved file path, triangle count, colors and a link that opens the same
                      prompt in the Frostform Studio.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="agents-panel" id="mcp-panel" role="tabpanel" aria-labelledby="mcp-tab-remote">
                <ol className="agents-steps">
                  <li>
                    <strong>Host the server.</strong>
                    <span>
                      Run <code className="agents-inline">npm start</code> on a machine or host, or deploy it with the
                      included <code className="agents-inline">render.yaml</code> or <code className="agents-inline">Dockerfile</code>.
                      See <a href="#host">Run or host it yourself</a> below.
                    </span>
                  </li>
                  <li>
                    <strong>Point your agent at your server URL.</strong>
                    <span>
                      The hosted endpoint requires your <code className="agents-inline">FROSTFORM_API_KEY</code>. Replace{' '}
                      <code className="agents-inline">YOUR_KEY</code> in the header below. If you self-host without a key,
                      remove the <code className="agents-inline">headers</code> block. Some MCP clients call the transport{' '}
                      <code className="agents-inline">streamable-http</code> or <code className="agents-inline">streamableHttp</code>{' '}
                      instead of <code className="agents-inline">http</code>.
                    </span>
                    <CodeBlock id="remote-config" title="mcp config (JSON)" code={MCP_REMOTE_CONFIG} {...codeProps} />
                    <span>
                      If the server has <code className="agents-inline">FROSTFORM_API_KEY</code> set, add the header{' '}
                      <code className="agents-inline">"Authorization": "Bearer YOUR_KEY"</code> in the same server entry.
                      The agent gets a signed download link for each model. The link works without a key and stays valid for 1 hour.
                      It carries the build recipe, so if the server restarts or sleeps, it rebuilds the file on download.
                    </span>
                  </li>
                </ol>
              </div>
            )}
          </div>

          <div className="agents-tools">
            {TOOLS.map((tool) => (
              <article className="agents-tool" key={tool.name}>
                <span className="agents-tool__badge"><Share2 size={14} /></span>
                <h3><code>{tool.name}</code></h3>
                <p>{tool.note}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="agents-section agents-section--alt" id="api">
        <div className="container">
          <div className="agents-section__head">
            <span className="eyebrow eyebrow--lime">For any script or agent</span>
            <h2>REST API</h2>
            <p>
              Every MCP tool is also a plain HTTP endpoint. Use it from a shell script, a game tool, a
              workflow builder or an agent that speaks HTTP. These examples use{' '}
              <code className="agents-inline">{API_BASE}</code>; change it to your hosted URL.
            </p>
          </div>

          <div className="agents-api-grid">
            <div className="agents-card">
              <h3>Endpoints</h3>
              <ul className="agents-endpoints">
                {ENDPOINTS.map((endpoint) => (
                  <li key={`${endpoint.method} ${endpoint.path}`}>
                    <div>
                      <span className={`agents-method agents-method--${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
                      <code>{endpoint.path}</code>
                    </div>
                    <p>{endpoint.note}</p>
                  </li>
                ))}
              </ul>
              <p className="agents-note">
                <strong>Body fields:</strong> <code className="agents-inline">prompt</code> (1 to 1200 characters),{' '}
                <code className="agents-inline">format</code> (<code className="agents-inline">json</code> is the default;{' '}
                <code className="agents-inline">game</code> returns a game-ready GLB),{' '}
                <code className="agents-inline">style</code> (realistic, cute, lowpoly, clay, scifi),{' '}
                <code className="agents-inline">engine</code> (flagship, balanced, lowpoly),{' '}
                <code className="agents-inline">detail</code> (high, medium, low),{' '}
                <code className="agents-inline">title</code>, <code className="agents-inline">colors</code> (three hex
                values) and <code className="agents-inline">seed</code>. The same prompt and seed always build the same
                model.
              </p>
              <p className="agents-note">
                <strong>Game-ready GLB:</strong> set <code className="agents-inline">format</code> to{' '}
                <code className="agents-inline">game</code> to get one static merged mesh with welded vertices, vertex
                colours, box UVs and crease-aware normals. Set <code className="agents-inline">polys</code> from 100 to
                200000 to choose the triangle budget (default 10000). It works in the POST body and in the GET query.
                Game GLB is static: use <code className="agents-inline">glb</code> to keep a rig and its animation clips.
              </p>
              <p className="agents-note">
                <strong>Image to 3D:</strong> send <code className="agents-inline">image</code> as a data URL
                (<code className="agents-inline">data:image/png;base64,...</code>) or raw base64 (PNG, JPG, WebP, GIF or
                AVIF, up to 10 MB). <code className="agents-inline">prompt</code> becomes optional. Tune the relief with{' '}
                <code className="agents-inline">relief_style</code> (sculpted, flat),{' '}
                <code className="agents-inline">relief_depth</code> (0.4 to 2) and{' '}
                <code className="agents-inline">remove_background</code> (true or false). Set{' '}
                <code className="agents-inline">size_mm</code> (10 to 400) for the longest side of CAD exports and{' '}
                <code className="agents-inline">stretch</code> for per-axis scale: <code className="agents-inline">[x, y, z]</code>.
              </p>
              <p className="agents-note">
                <strong>Responses:</strong> JSON previews include <code className="agents-inline">title</code>,{' '}
                <code className="agents-inline">family</code>, <code className="agents-inline">colors</code>,{' '}
                <code className="agents-inline">stats</code>, a <code className="agents-inline">workspaceUrl</code> and ready-made{' '}
                <code className="agents-inline">links</code> for each file format. File responses set{' '}
                <code className="agents-inline">Content-Disposition</code> with the file name.
              </p>
            </div>

            <div className="agents-api-examples">
              <CodeBlock id="curl-preview" title="1 · Preview a prompt (JSON)" code={CURL_PREVIEW} {...codeProps} />
              <CodeBlock id="curl-glb" title="2 · Download a GLB" code={CURL_GLB} {...codeProps} />
              <CodeBlock id="curl-game" title="3 · Game-ready GLB with a poly budget" code={CURL_GAME} {...codeProps} />
              <CodeBlock id="curl-stl" title="4 · Printable STL with your own colors" code={CURL_STL} {...codeProps} />
              <CodeBlock id="curl-image" title="5 · Image to 3D relief (STL)" code={CURL_IMAGE} {...codeProps} />
              <CodeBlock id="sample-response" title="Example JSON response" code={SAMPLE_RESPONSE} {...codeProps} />
            </div>
          </div>
        </div>
      </section>

      <section className="agents-section" id="host">
        <div className="container">
          <div className="agents-section__head">
            <span className="eyebrow eyebrow--lime">Self-host</span>
            <h2>Run or host it yourself</h2>
            <p>
              One Node.js service serves the REST API and the remote MCP endpoint. It is open source under
              the MIT License, so you can run it on your own machine or a free host.
            </p>
          </div>

          <div className="agents-host-grid">
            <article className="agents-card">
              <h3><Box size={16} /> On your machine</h3>
              <p>Starts the REST API and MCP on port 8787. Set <code className="agents-inline">PORT</code> to change it.</p>
              <CodeBlock id="run-local" title="bash" code={RUN_LOCAL} {...codeProps} />
            </article>
            <article className="agents-card">
              <h3><Sparkles size={16} /> Render</h3>
              <p>
                The repo includes <code className="agents-inline">render.yaml</code>. Connect the repo in Render and
                pick <strong>New &gt; Blueprint</strong>; it sets Node.js 26, the build, the start command and the{' '}
                <code className="agents-inline">/api/health</code> check. The Blueprint uses Render&apos;s free instance type.
                Existing services on an older Node.js: set <code className="agents-inline">NODE_VERSION</code> to{' '}
                <code className="agents-inline">26</code> in the Render dashboard, then redeploy.
              </p>
              <a className="btn btn--outline" href={RENDER_DEPLOY_URL} target="_blank" rel="noreferrer">
                Deploy to Render <ArrowUpRight size={15} />
              </a>
              <CodeBlock id="deploy-render" title="render" code={DEPLOY_RENDER} {...codeProps} />
            </article>
            <article className="agents-card">
              <h3><Layers size={16} /> Docker</h3>
              <p>Builds a small Node image with the API and MCP server. The container listens on port 8787.</p>
              <CodeBlock id="deploy-docker" title="bash" code={DEPLOY_DOCKER} {...codeProps} />
            </article>
          </div>

          <div className="agents-card agents-env">
            <h3>Environment variables</h3>
            <div className="agents-env__table-wrap">
              <table>
                <thead>
                  <tr><th>Name</th><th>Default</th><th>Use</th></tr>
                </thead>
                <tbody>
                  {ENV_VARS.map(([name, fallback, use]) => (
                    <tr key={name}>
                      <td><code>{name}</code></td>
                      <td>{fallback}</td>
                      <td>{use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="agents-note">
              <Lock size={13} /> A public server with no key lets anyone generate models. Set{' '}
              <code className="agents-inline">FROSTFORM_API_KEY</code> to protect <code className="agents-inline">/api/*</code>{' '}
              and <code className="agents-inline">/mcp</code>. <code className="agents-inline">/api/health</code> and{' '}
              <code className="agents-inline">/api/openapi.json</code> stay open.
            </p>
          </div>

          <div className="agents-cta">
            <div>
              <strong>Try a prompt without an agent</strong>
              <span>Open the Studio to build, view and download models in your browser.</span>
            </div>
            <div className="agents-cta__actions">
              <Link className="btn btn--lime" to="/workspace">Open Studio <ArrowRight size={16} /></Link>
              <a className="btn btn--outline" href={REPO_URL} target="_blank" rel="noreferrer">
                Source &amp; README <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
    <Footer />
    </>
  );
}
