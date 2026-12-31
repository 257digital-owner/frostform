#!/usr/bin/env node
// Self-contained checks for the REST API and MCP tools.
// Starts server/http.ts on a free port with a temporary API key, runs the
// checks, then stops the server. Run with: npm test
// Set API_CHECK_URL and API_CHECK_KEY to run the same checks against an
// already running server (for example the Docker image in CI).
import { spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const externalUrl = (process.env.API_CHECK_URL ?? '').trim().replace(/\/+$/, '');
const key = externalUrl ? (process.env.API_CHECK_KEY ?? '') : `test-${randomBytes(8).toString('hex')}`;
if (externalUrl && !key) throw new Error('Set API_CHECK_KEY when API_CHECK_URL is set.');
const auth = { Authorization: `Bearer ${key}` };
const jsonHdr = { 'Content-Type': 'application/json' };

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const port = externalUrl ? 0 : await freePort();
const base = externalUrl || `http://127.0.0.1:${port}`;
const serverLog = [];
let server = null;
if (!externalUrl) {
  server = spawn(process.execPath, ['--import', 'tsx', 'server/http.ts'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', FROSTFORM_API_KEY: key },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => serverLog.push(String(d)));
  server.stderr.on('data', (d) => serverLog.push(String(d)));
}

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` :: ${detail}` : ''}`);
}

async function waitForHealth() {
  for (let i = 0; i < 300; i++) {
    if (server && server.exitCode !== null) return false;
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.status === 200) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

const req = (urlPath, init = {}) => fetch(base + urlPath, init);

// Same token format as the server: HMAC-SHA256(API key, id/name/expires/recipe).
function signFileToken(signingKey, id, encodedName, expiresAt, recipe) {
  const signature = createHmac('sha256', signingKey)
    .update(`${id}/${encodedName}/${expiresAt}/${recipe}`)
    .digest('base64url')
    .slice(0, 32);
  return `${expiresAt}.${signature}`;
}

/** Point a signed link at a new file id (not in server memory) with a fresh valid signature. */
function restartLink(urlString) {
  const u = new URL(urlString);
  const recipe = u.searchParams.get('r') ?? '';
  const expiresAt = (u.searchParams.get('t') ?? '').split('.')[0];
  const encodedName = u.pathname.split('/').pop();
  const id = randomBytes(12).toString('hex');
  const token = signFileToken(key, id, encodedName, expiresAt, recipe);
  const path = `/api/files/${id}/${encodedName}?r=${encodeURIComponent(recipe)}&t=${encodeURIComponent(token)}`;
  return { path, recipe, id, encodedName, expiresAt, token, u };
}
/** Reads the glTF JSON and binary chunks of a GLB to count triangles, meshes, attributes and duplicate faces. */
function parseGlbInfo(buf) {
  const info = { magic: buf.length > 20 && buf.subarray(0, 4).toString('latin1') === 'glTF', triangles: 0, meshes: 0, nodes: 0, materials: 0, attributes: [], duplicateFaces: 0, duplicateSamples: [] };
  if (!info.magic) return info;
  const jsonLength = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'));
  info.meshes = (doc.meshes ?? []).length;
  info.nodes = (doc.nodes ?? []).length;
  info.materials = (doc.materials ?? []).length;
  const attrs = new Set();
  for (const mesh of doc.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      for (const key of Object.keys(prim.attributes ?? {})) attrs.add(key);
      const indexAccessor = prim.indices !== undefined ? doc.accessors?.[prim.indices] : null;
      const positionAccessor = prim.attributes?.POSITION !== undefined ? doc.accessors?.[prim.attributes.POSITION] : null;
      if (indexAccessor) info.triangles += Math.floor(indexAccessor.count / 3);
      else if (positionAccessor) info.triangles += Math.floor(positionAccessor.count / 3);
    }
  }
  info.attributes = [...attrs];

  // Duplicate faces: two triangles on the same three corner positions, whatever their
  // order, winding, normal or UV. Corners are welded by position first, because a face
  // can be stored twice with split vertices (for example two different normals).
  let bin = null;
  for (let off = 20 + jsonLength; off + 8 <= buf.length; ) {
    const len = buf.readUInt32LE(off);
    if (buf.readUInt32LE(off + 4) === 0x004e4942) { bin = buf.subarray(off + 8, off + 8 + len); break; }
    off += 8 + len;
  }
  if (!bin) return info;
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const compSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const getters = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
  const ncomp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const readAccessor = (index) => {
    const acc = doc.accessors?.[index];
    const view = acc ? doc.bufferViews?.[acc.bufferView] : null;
    const n = acc ? ncomp[acc.type] : 0;
    const getter = acc ? getters[acc.componentType] : null;
    if (!view || !n || !getter) return null;
    const size = compSize[acc.componentType];
    const stride = view.byteStride || size * n;
    const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const values = new Float64Array(acc.count * n);
    for (let i = 0; i < acc.count; i++) {
      for (let c = 0; c < n; c++) {
        const o = base + i * stride + c * size;
        values[i * n + c] = o + size <= bin.length ? dv[getter](o, true) : NaN;
      }
    }
    return { values, count: acc.count, n };
  };
  const prims = [];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of doc.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const pos = prim.attributes?.POSITION !== undefined ? readAccessor(prim.attributes.POSITION) : null;
      const idx = prim.indices !== undefined ? readAccessor(prim.indices) : null;
      if (!pos || pos.n !== 3) continue;
      for (let i = 0; i < pos.count; i++) {
        for (let a = 0; a < 3; a++) {
          const v = pos.values[i * 3 + a];
          if (v < min[a]) min[a] = v;
          if (v > max[a]) max[a] = v;
        }
      }
      prims.push({ pos, idx: idx && idx.n === 1 ? idx : null, material: prim.material ?? -1 });
    }
  }
  const diag = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const quant = Math.max(diag, 1e-9) * 1e-5;
  const seen = new Map();
  for (const { pos, idx, material } of prims) {
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
    const materialName = doc.materials?.[material]?.name ?? String(material);
    for (let t = 0; t < triCount; t++) {
      const corners = [];
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx.values[t * 3 + k] : t * 3 + k;
        const x = vi >= 0 && vi < pos.count ? pos.values[vi * 3] : NaN;
        const y = vi >= 0 && vi < pos.count ? pos.values[vi * 3 + 1] : NaN;
        const z = vi >= 0 && vi < pos.count ? pos.values[vi * 3 + 2] : NaN;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) break;
        corners.push(`${Math.round(x / quant)},${Math.round(y / quant)},${Math.round(z / quant)}`);
      }
      if (corners.length !== 3) continue;
      const unique = new Set(corners);
      if (unique.size < 3) continue; // collapsed to an edge or a point: not a face
      const key = [...unique].sort().join('|');
      const prev = seen.get(key);
      if (prev !== undefined) {
        info.duplicateFaces++;
        if (info.duplicateSamples.length < 3) info.duplicateSamples.push({ material: materialName, otherMaterial: prev, corners });
      } else seen.set(key, materialName);
    }
  }
  return info;
}

const post = (urlPath, body, headers = {}) =>
  req(urlPath, { method: 'POST', headers: { ...jsonHdr, ...headers }, body: JSON.stringify(body) });

function stlBounds(buf) {
  const count = buf.readUInt32LE(80);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    const offset = 84 + i * 50 + 12;
    for (let v = 0; v < 3; v++) {
      for (let a = 0; a < 3; a++) {
        const value = buf.readFloatLE(offset + v * 12 + a * 4);
        if (value < min[a]) min[a] = value;
        if (value > max[a]) max[a] = value;
      }
    }
  }
  const round = (n) => Math.round(n * 100) / 100;
  return {
    triangles: count,
    minZ: round(min[2]),
    size: max.map((n, i) => round(n - min[i])),
  };
}

async function mcp(method, params, headers = auth) {
  const res = await post('/mcp', { jsonrpc: '2.0', id: 1, method, params }, {
    Accept: 'application/json, text/event-stream',
    ...headers,
  });
  if (!res.headers.get('content-type')?.includes('json') && !res.headers.get('content-type')?.includes('event-stream')) {
    return { status: res.status, data: null };
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    const line = text.split('\n').find((l) => l.startsWith('data: '));
    if (line) {
      try { data = JSON.parse(line.slice(6)); } catch {}
    }
  }
  return { status: res.status, data };
}

// Local stdio MCP server: preview and generate with an image, save files, check logs.
async function checkStdio({ opts, stlBuf, gen }) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'frostform-api-check-'));
  const realOutDir = fs.realpathSync(outDir);
  const env = { ...process.env, FROSTFORM_OUTPUT_DIR: outDir };
  delete env.FROSTFORM_API_KEY;
  const child = spawn(process.execPath, ['server/mcp-stdio.mjs'], {
    cwd: root,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const noise = [];
  const stderrLines = [];
  let stderrRest = '';
  const pending = new Map();
  let nextId = 1;
  const rl = readline.createInterface({ input: child.stdout });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      noise.push(line);
      return;
    }
    if (msg.id !== undefined && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
      else p.resolve(msg.result);
    }
  });
  child.stderr.on('data', (d) => {
    const parts = (stderrRest + String(d)).split('\n');
    stderrRest = parts.pop() ?? '';
    stderrLines.push(...parts.filter((l) => l.trim()));
  });
  const rpc = (method, params) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`stdio timeout: ${method}`));
      }
    }, 30000);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });

  try {
    await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'api-check', version: '1.0' },
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} })}\n`);

    const imageKeys = ['image', 'relief_style', 'relief_depth', 'remove_background', 'size_mm', 'stretch'];
    const list = await rpc('tools/list', {});
    const tools = list?.tools ?? [];
    const propsOf = (name) => Object.keys(tools.find((t) => t.name === name)?.inputSchema?.properties ?? {});
    const genProps = propsOf('frostform_generate_model');
    const prevProps = propsOf('frostform_preview_model');
    check(
      'stdio lists 3 tools with image and relief options',
      tools.length === 3 && imageKeys.every((k) => genProps.includes(k) && prevProps.includes(k)),
      tools.map((t) => t.name).join(', '),
    );

    const preview = await rpc('tools/call', { name: 'frostform_preview_model', arguments: opts });
    const previewText = preview?.content?.[0]?.text ?? '';
    check(
      'stdio preview works with an image',
      !preview?.isError && Boolean(gen) && previewText.includes(`"${gen.title}"`) && previewText.includes('Image relief') && previewText.includes(gen.stats.triangles.toLocaleString('en-US')),
      previewText.split('\n')[0],
    );

    const genStl = await rpc('tools/call', { name: 'frostform_generate_model', arguments: { ...opts, format: 'stl' } });
    const genStlLink = genStl?.content?.[1] ?? {};
    const stlPath = genStlLink.uri ? decodeURIComponent(new URL(genStlLink.uri).pathname) : '';
    const stlSaved = stlPath && fs.existsSync(stlPath) ? fs.readFileSync(stlPath) : Buffer.alloc(0);
    const savedInOutDir = Boolean(stlPath) && fs.existsSync(stlPath) && fs.realpathSync(path.dirname(stlPath)) === realOutDir;
    check('stdio generate saves an STL in the output folder', !genStl?.isError && savedInOutDir && stlSaved.length > 84, `${stlPath} (${stlSaved.length} bytes)`);
    check('stdio STL bytes equal the HTTP STL bytes', stlSaved.length === stlBuf.length && stlSaved.length > 0 && Buffer.compare(stlSaved, stlBuf) === 0, `${stlSaved.length} vs ${stlBuf.length}`);

    const nested = await rpc('tools/call', { name: 'frostform_generate_model', arguments: { ...opts, format: 'stl', output_path: 'nested/dir/custom.stl' } });
    const nestedLink = nested?.content?.[1] ?? {};
    const nestedPath = nestedLink.uri ? decodeURIComponent(new URL(nestedLink.uri).pathname) : '';
    const expectedNested = path.join(realOutDir, 'nested', 'dir', 'custom.stl');
    const nestedOk = Boolean(nestedPath) && fs.existsSync(nestedPath) && fs.realpathSync(nestedPath) === expectedNested;
    const nestedSaved = nestedOk ? fs.readFileSync(nestedPath) : Buffer.alloc(0);
    check('stdio output_path saves nested files', !nested?.isError && nestedOk && nestedSaved.length === stlBuf.length && Buffer.compare(nestedSaved, stlBuf) === 0, nestedPath);

    await new Promise((r) => setTimeout(r, 100));
    const allStderr = [...stderrLines, stderrRest.trim()].filter(Boolean);
    check('stdio server writes only JSON-RPC to stdout', noise.length === 0, noise.slice(0, 1).join(' | '));
    check(
      'stdio server logs only to stderr',
      allStderr.length > 0 && allStderr.every((line) => line.startsWith('Frostform MCP server is running on stdio.')),
      allStderr.join(' | ').slice(0, 140),
    );
  } finally {
    rl.close();
    child.stdin.end();
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once('exit', resolve);
      setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 3000).unref();
    });
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

let failedHard = false;
try {
  if (!(await waitForHealth())) {
    failedHard = true;
    if (externalUrl) {
      console.error(`Server at ${externalUrl} did not answer /api/health.`);
    } else {
      console.error('Server did not start. Log:');
      console.error(serverLog.join('').trim());
    }
  }

  if (!failedHard) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
  <rect width="320" height="240" fill="#f7f7f7"/>
  <circle cx="160" cy="120" r="86" fill="#e8523f"/>
  <circle cx="160" cy="120" r="58" fill="#f2b33d"/>
  <circle cx="160" cy="120" r="30" fill="#8f5518"/>
  <rect x="146" y="20" width="28" height="46" rx="8" fill="#22aa55"/>
  <rect x="60" y="200" width="200" height="16" rx="6" fill="#194b9d"/>
</svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const dataUrl = `data:image/png;base64,${png.toString('base64')}`;

    // ---- Auth and docs ----
    check('health is open without a key', (await req('/api/health')).status === 200);
    check('families needs a key', (await req('/api/families')).status === 401);
    check('families works with a key', (await req('/api/families', { headers: auth })).status === 200);
    const openapiRes = await req('/api/openapi.json');
    const openapiText = await openapiRes.text();
    check(
      'openapi lists image and relief fields',
      openapiRes.status === 200 && openapiText.includes('"image"') && openapiText.includes('relief_style') && openapiText.includes('size_mm'),
    );
    let openapiDoc = null;
    try { openapiDoc = JSON.parse(openapiText); } catch {}
    const postSchema = openapiDoc?.components?.schemas?.GenerateRequest?.properties ?? {};
    const getParams = openapiDoc?.paths?.['/api/generate']?.get?.parameters ?? [];
    const getPolys = getParams.find((p) => p.name === 'polys');
    const getFormat = getParams.find((p) => p.name === 'format');
    check(
      'openapi lists game and polys for POST and GET',
      postSchema.format?.enum?.includes('game')
        && postSchema.polys?.type === 'integer' && postSchema.polys?.minimum === 100 && postSchema.polys?.maximum === 200000
        && getFormat?.schema?.enum?.includes('game')
        && getPolys?.schema?.type === 'integer' && getPolys?.schema?.minimum === 100 && getPolys?.schema?.maximum === 200000,
      `POST polys: ${postSchema.polys ? 'yes' : 'no'}, GET polys: ${getPolys ? 'yes' : 'no'}`,
    );
    const familiesRes = await req('/api/families', { headers: auth });
    const families = await familiesRes.json().catch(() => null);
    check(
      '/api/families lists the game format',
      familiesRes.status === 200 && Array.isArray(families?.formats) && families.formats.some((f) => f.id === 'game' && f.mime === 'model/gltf-binary'),
      JSON.stringify(families?.formats?.map((f) => f.id) ?? null),
    );

    // ---- REST: image input and relief options ----
    const defaultRes = await post('/api/generate', { image: dataUrl }, auth);
    const defaultGen = await defaultRes.json().catch(() => null);
    check('image only builds a relief with the default title', defaultRes.status === 200 && defaultGen?.family === 'relief' && defaultGen?.title === 'Image Relief', `${defaultGen?.title} / ${defaultGen?.family}`);

    const opts = {
      image: dataUrl,
      prompt: 'Script relief check',
      relief_style: 'flat',
      relief_depth: 1.2,
      remove_background: true,
      size_mm: 150,
      title: 'Script Check',
    };
    const genRes = await post('/api/generate', opts, auth);
    const gen = await genRes.json().catch(() => null);
    check('REST image generate returns relief summary', genRes.status === 200 && gen?.title === 'Script Check' && gen?.family === 'relief', `${genRes.status} ${gen?.title} / ${gen?.familyLabel}`);
    check('relief_style and relief_depth are echoed', gen?.relief?.style === 'flat' && gen?.relief?.depth === 1.2, JSON.stringify(gen?.relief ?? null));
    check('size_mm and stretch rescale are echoed', gen?.rescale?.sizeMm === 150 && gen?.rescale?.x === 1 && gen?.rescale?.y === 1 && gen?.rescale?.z === 1, JSON.stringify(gen?.rescale ?? null));
    check('image relief has colors and triangles', Array.isArray(gen?.colors) && gen.colors.length === 3 && (gen?.stats?.triangles ?? 0) > 10000, `${(gen?.colors ?? []).join(', ')} · ${gen?.stats?.triangles} tris`);

    const sculptRes = await post('/api/generate', { image: dataUrl, relief_style: 'sculpted' }, auth);
    const sculpt = await sculptRes.json().catch(() => null);
    check('sculpted style is the default look with depth 1', sculptRes.status === 200 && sculpt?.relief?.style === 'sculpted' && sculpt?.relief?.depth === 1, JSON.stringify(sculpt?.relief ?? null));

    const keepBgRes = await post('/api/generate', { image: dataUrl, remove_background: false }, auth);
    const keepBg = await keepBgRes.json().catch(() => null);
    check('remove_background false keeps more of the image', keepBgRes.status === 200 && (keepBg?.stats?.triangles ?? 0) > (defaultGen?.stats?.triangles ?? Infinity), `${keepBg?.stats?.triangles} vs ${defaultGen?.stats?.triangles} tris`);

    // ---- REST: CAD export size and stretch ----
    const stlRes = await post('/api/generate', { ...opts, format: 'stl' }, auth);
    const stlBuf = Buffer.from(await stlRes.arrayBuffer());
    check('REST image to STL works', stlRes.status === 200 && stlRes.headers.get('content-type')?.includes('stl'), `${stlRes.status} ${stlRes.headers.get('content-type')} ${stlBuf.length} bytes`);
    const bounds = stlBounds(stlBuf);
    check('STL longest side equals size_mm (150 mm)', Math.max(...bounds.size) === 150, JSON.stringify(bounds.size));
    check('STL lies flat on the bed (Z min 0)', Math.abs(bounds.minZ) < 0.01, String(bounds.minZ));

    const stretchRes = await post('/api/generate', { ...opts, format: 'stl', size_mm: 120, stretch: [2, 1, 1] }, auth);
    const stretchBounds = stlBounds(Buffer.from(await stretchRes.arrayBuffer()));
    // The model keeps its own width/height ratio, then stretch [2, 1, 1] doubles X.
    const expectedY = Math.round((bounds.size[1] * (120 / (2 * bounds.size[0]))) * 100) / 100;
    check(
      'stretch [2, 1, 1] widens X and keeps size_mm on the longest side',
      stretchRes.status === 200 && stretchBounds.size[0] === 120 && Math.abs(stretchBounds.size[1] - expectedY) < 0.2,
      `${JSON.stringify(stretchBounds.size)} (base ratio gives Y ${expectedY})`,
    );

    const getRes = await req('/api/generate?prompt=a%20golden%20retriever&format=stl&size_mm=80&title=Query%20Check', { headers: auth });
    const getBuf = Buffer.from(await getRes.arrayBuffer());
    const getBounds = getBuf.length > 84 ? stlBounds(getBuf) : { size: [] };
    check('GET /api/generate STL uses size_mm (80 mm)', getRes.status === 200 && Math.max(...(getBounds.size.length ? getBounds.size : [0])) === 80, JSON.stringify(getBounds.size));

    // ---- REST: game-ready GLB ----
    const gameRes = await post('/api/generate', { prompt: 'a golden retriever', format: 'game', polys: 2500, title: 'Game Check' }, auth);
    const gameBuf = Buffer.from(await gameRes.arrayBuffer());
    const gameInfo = parseGlbInfo(gameBuf);
    check(
      'REST game export returns a game GLB file',
      gameRes.status === 200 && gameRes.headers.get('content-type')?.includes('gltf-binary') && gameInfo.magic && gameRes.headers.get('x-frostform-file') === 'game-check-game.glb',
      `${gameRes.status} ${gameRes.headers.get('x-frostform-file')} ${gameBuf.length} bytes`,
    );
    check(
      'game GLB is one merged mesh within the triangle budget',
      gameInfo.triangles > 100 && gameInfo.triangles <= 2500 && gameInfo.meshes === 1 && gameInfo.nodes <= 2,
      `${gameInfo.triangles} tris, ${gameInfo.meshes} mesh, ${gameInfo.materials} materials`,
    );
    check(
      'game GLB has normals, UVs and vertex colours',
      ['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'].every((key) => gameInfo.attributes.includes(key)),
      gameInfo.attributes.join(', '),
    );
    check(
      'game GLB header triangle count matches the file',
      Number(gameRes.headers.get('x-frostform-triangles')) === gameInfo.triangles,
      `${gameRes.headers.get('x-frostform-triangles')} vs ${gameInfo.triangles}`,
    );
    const firstDuplicate = gameInfo.duplicateSamples[0];
    check(
      'game GLB has no duplicate faces',
      gameRes.status === 200 && gameInfo.magic && gameInfo.duplicateFaces === 0,
      `${gameInfo.duplicateFaces} duplicate faces of ${gameInfo.triangles} tris${firstDuplicate ? ` (first: material ${firstDuplicate.material} over ${firstDuplicate.otherMaterial}, corners ${firstDuplicate.corners.join(' / ')})` : ''}`,
    );
    const gameDefaultRes = await post('/api/generate', { prompt: 'a golden retriever', format: 'game' }, auth);
    const gameDefaultInfo = parseGlbInfo(Buffer.from(await gameDefaultRes.arrayBuffer()));
    check(
      'game format defaults to a 10,000 triangle budget',
      gameDefaultRes.status === 200 && gameDefaultInfo.triangles > 2500 && gameDefaultInfo.triangles <= 10000,
      `${gameDefaultInfo.triangles} tris`,
    );
    check(
      '10k game GLB has no duplicate faces',
      gameDefaultRes.status === 200 && gameDefaultInfo.magic && gameDefaultInfo.duplicateFaces === 0,
      `${gameDefaultInfo.duplicateFaces} duplicate faces of ${gameDefaultInfo.triangles} tris`,
    );
    const buggyRes = await post('/api/generate', { prompt: 'a realistic race car with a large rear spoiler, low profile tires and twin chrome exhausts', format: 'game', polys: 10000 }, auth);
    const buggyInfo = parseGlbInfo(Buffer.from(await buggyRes.arrayBuffer()));
    const buggyDuplicate = buggyInfo.duplicateSamples[0];
    check(
      'Trail Buggy 10k game GLB has no duplicate faces',
      buggyRes.status === 200 && buggyInfo.magic && buggyInfo.triangles <= 10000 && buggyInfo.duplicateFaces === 0,
      `${buggyInfo.duplicateFaces} duplicate faces of ${buggyInfo.triangles} tris${buggyDuplicate ? ` (first: material ${buggyDuplicate.material} over ${buggyDuplicate.otherMaterial}, corners ${buggyDuplicate.corners.join(' / ')})` : ''}`,
    );
    const getGameRes = await req('/api/generate?prompt=a%20golden%20retriever&format=game&polys=1500', { headers: auth });
    const getGameInfo = parseGlbInfo(Buffer.from(await getGameRes.arrayBuffer()));
    check(
      'GET /api/generate game honors polys',
      getGameRes.status === 200 && getGameRes.headers.get('content-type')?.includes('gltf-binary') && getGameInfo.magic
        && getGameInfo.triangles > 100 && getGameInfo.triangles <= 1500 && getGameInfo.meshes === 1 && getGameInfo.duplicateFaces === 0,
      `${getGameRes.status} ${getGameInfo.triangles} tris, ${getGameInfo.meshes} mesh, ${getGameInfo.duplicateFaces} duplicate faces`,
    );

    // ---- REST: input validation ----
    check('bad image returns 400', (await post('/api/generate', { image: 'not-an-image' }, auth)).status === 400);
    check('polys out of range returns 400', (await post('/api/generate', { prompt: 'a golden retriever', format: 'game', polys: 50 }, auth)).status === 400);
    check('non-integer polys returns 400', (await post('/api/generate', { prompt: 'a golden retriever', format: 'game', polys: 1200.5 }, auth)).status === 400);
    check('bad relief_style returns 400', (await post('/api/generate', { ...opts, relief_style: 'deep' }, auth)).status === 400);
    check('relief_depth out of range returns 400', (await post('/api/generate', { ...opts, relief_depth: 9 }, auth)).status === 400);
    check('size_mm out of range returns 400', (await post('/api/generate', { ...opts, size_mm: 5 }, auth)).status === 400);
    check('stretch with fewer than 3 values returns 400', (await post('/api/generate', { ...opts, stretch: [1, 1] }, auth)).status === 400);

    // ---- MCP: tools and schema ----
    const noKeyMcp = await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, { Accept: 'application/json, text/event-stream' });
    check('MCP needs a key', noKeyMcp.status === 401);
    const list = await mcp('tools/list', {});
    const tools = list.data?.result?.tools ?? [];
    check('MCP lists 3 tools', tools.length === 3, tools.map((t) => t.name).join(', '));
    const genProps = Object.keys(tools.find((t) => t.name === 'frostform_generate_model')?.inputSchema?.properties ?? {});
    const prevProps = Object.keys(tools.find((t) => t.name === 'frostform_preview_model')?.inputSchema?.properties ?? {});
    const imageKeys = ['image', 'relief_style', 'relief_depth', 'remove_background', 'size_mm', 'stretch'];
    check('MCP generate schema has image and relief options', imageKeys.every((k) => genProps.includes(k)), genProps.join(', '));
    check('MCP preview schema has image and relief options', imageKeys.every((k) => prevProps.includes(k)), prevProps.join(', '));
    const genTool = tools.find((t) => t.name === 'frostform_generate_model');
    check(
      'MCP generate schema has the game format and polys budget',
      genProps.includes('polys') && JSON.stringify(genTool?.inputSchema?.properties?.format?.enum ?? []).includes('game'),
      `polys: ${genProps.includes('polys')}`,
    );

    // ---- MCP: preview and generate with an image ----
    const preview = await mcp('tools/call', { name: 'frostform_preview_model', arguments: opts });
    const previewText = preview.data?.result?.content?.[0]?.text ?? '';
    check('MCP preview works with an image', !preview.data?.result?.isError && previewText.includes('Image relief') && previewText.includes('"Script Check"'), previewText.split('\n')[0]);

    const mcpGen = await mcp('tools/call', { name: 'frostform_generate_model', arguments: { ...opts, format: 'stl' } });
    const mcpGenText = mcpGen.data?.result?.content?.[0]?.text ?? '';
    const signedUrl = mcpGenText.match(/https?:\/\/\S+\/api\/files\/\S+/)?.[0];
    check(
      'MCP image generate returns a signed download link with a recipe',
      Boolean(signedUrl) && signedUrl.includes('t=') && signedUrl.includes('r='),
      signedUrl ? signedUrl.replace(/r=[^&]+/, 'r=<recipe>').replace(/t=[^&]+/, 't=<token>') : 'none',
    );

    // ---- MCP: signed download link without a key ----
    if (signedUrl) {
      const u = new URL(signedUrl);
      const noAuthRes = await req(u.pathname + u.search);
      const signedStl = Buffer.from(await noAuthRes.arrayBuffer());
      check('signed link works without a key', noAuthRes.status === 200, `${noAuthRes.status} ${signedStl.length} bytes`);
      check('signed STL bytes equal the REST STL bytes', signedStl.length === stlBuf.length && Buffer.compare(signedStl, stlBuf) === 0, `${signedStl.length} vs ${stlBuf.length}`);
      check('signed STL uses size_mm (150 mm)', Math.max(...stlBounds(signedStl).size) === 150, JSON.stringify(stlBounds(signedStl).size));

      const tampered = new URL(signedUrl);
      const token = tampered.searchParams.get('t');
      tampered.searchParams.set('t', `${token.slice(0, -2)}xx`);
      check('changed token returns 401', (await req(tampered.pathname + tampered.search)).status === 401);
      check('file path without token and without key returns 401', (await req(u.pathname)).status === 401);
      check('file path with the key header returns 200', (await req(u.pathname, { headers: auth })).status === 200);

      // Simulate a restarted instance: the file id is not in memory, so the server must rebuild from the recipe.
      const restarted = restartLink(signedUrl);
      const rebuiltRes = await req(restarted.path);
      const rebuiltStl = Buffer.from(await rebuiltRes.arrayBuffer());
      check(
        'signed link rebuilds the STL after a restart (unknown file id)',
        rebuiltRes.status === 200 && rebuiltStl.length === stlBuf.length && Buffer.compare(rebuiltStl, stlBuf) === 0,
        `${rebuiltRes.status} ${rebuiltStl.length} vs ${stlBuf.length}`,
      );
      check('image STL recipe fits a short URL', restarted.recipe.length > 0 && restarted.recipe.length < 3000, `${restarted.recipe.length} chars`);

      const alteredRecipe = `${restarted.recipe.slice(0, -2)}${restarted.recipe.endsWith('AA') ? 'BB' : 'AA'}`;
      const alteredRes = await req(`${u.pathname}?r=${encodeURIComponent(alteredRecipe)}&t=${encodeURIComponent(token)}`);
      check('changed recipe returns 401', alteredRes.status === 401, String(alteredRes.status));
    }

    const mcpGlb = await mcp('tools/call', { name: 'frostform_generate_model', arguments: { ...opts, format: 'glb' } });
    const glbUrl = (mcpGlb.data?.result?.content?.[0]?.text ?? '').match(/https?:\/\/\S+\/api\/files\/\S+/)?.[0];
    if (glbUrl) {
      const glbRestarted = restartLink(glbUrl);
      const glbRes = await req(glbRestarted.path);
      const glbBuf = Buffer.from(await glbRes.arrayBuffer());
      check(
        'signed link rebuilds the GLB after a restart (unknown file id)',
        glbRes.status === 200 && glbBuf.subarray(0, 4).toString('latin1') === 'glTF',
        `${glbRes.status} ${glbBuf.length} bytes`,
      );
      check('image GLB recipe fits a short URL', glbRestarted.recipe.length > 0 && glbRestarted.recipe.length < 7000, `${glbRestarted.recipe.length} chars`);
    } else {
      check('signed link rebuilds the GLB after a restart (unknown file id)', false, 'no URL');
    }

    const mcpGame = await mcp('tools/call', { name: 'frostform_generate_model', arguments: { prompt: 'a golden retriever', format: 'game', polys: 1800 } });
    const gameUrl = (mcpGame.data?.result?.content?.[0]?.text ?? '').match(/https?:\/\/\S+\/api\/files\/\S+/)?.[0];
    if (gameUrl) {
      const gameRestarted = restartLink(gameUrl);
      const gameResRebuilt = await req(gameRestarted.path);
      const gameRebuiltBuf = Buffer.from(await gameResRebuilt.arrayBuffer());
      const gameRebuiltInfo = parseGlbInfo(gameRebuiltBuf);
      check(
        'game GLB recipe rebuilds a game mesh with the same budget',
        gameResRebuilt.status === 200 && gameRebuiltInfo.magic && gameRebuiltInfo.triangles <= 1800 && gameRebuiltInfo.meshes === 1 && gameRebuiltInfo.attributes.includes('TEXCOORD_0') && gameRebuiltInfo.duplicateFaces === 0,
        `${gameResRebuilt.status} ${gameRebuiltInfo.triangles} tris, ${gameRebuiltInfo.duplicateFaces} duplicate faces, ${gameRebuiltBuf.length} bytes`,
      );
      check('game GLB recipe fits a short URL', gameRestarted.recipe.length > 0 && gameRestarted.recipe.length < 2000, `${gameRestarted.recipe.length} chars`);
    } else {
      check('game GLB recipe rebuilds a game mesh with the same budget', false, 'no URL');
    }

    const textGen = await mcp('tools/call', { name: 'frostform_generate_model', arguments: { prompt: 'a golden retriever' } });
    const textUrl = (textGen.data?.result?.content?.[0]?.text ?? '').match(/https?:\/\/\S+\/api\/files\/\S+/)?.[0];
    const textNoAuth = textUrl ? await req(new URL(textUrl).pathname + new URL(textUrl).search) : null;
    check('MCP text generate signed link works without a key', Boolean(textNoAuth) && textNoAuth.status === 200, `status ${textNoAuth?.status}`);
    if (textUrl) {
      const textRestart = restartLink(textUrl);
      const textRebuilt = await req(textRestart.path);
      const textBuf = Buffer.from(await textRebuilt.arrayBuffer());
      check(
        'text signed link rebuilds after a restart (unknown file id)',
        textRebuilt.status === 200 && textBuf.subarray(0, 4).toString('latin1') === 'glTF',
        `${textRebuilt.status} ${textBuf.length} bytes`,
      );
    }

    const badMcp = await mcp('tools/call', { name: 'frostform_preview_model', arguments: { image: 'not-an-image' } });
    check('MCP bad image returns a tool error', badMcp.data?.result?.isError === true, badMcp.data?.result?.content?.[0]?.text ?? '');

    // ---- Local stdio MCP server ----
    await checkStdio({ opts, stlBuf, gen });
  }
} finally {
  server?.kill('SIGTERM');
}

const passed = checks.filter((c) => c.ok).length;
const failed = checks.filter((c) => !c.ok);
console.log(`\n${passed}/${checks.length} checks passed`);
if (failed.length) {
  console.log('Failed checks:');
  for (const f of failed) console.log(`- ${f.name}`);
}
if (failedHard || failed.length || !checks.length) process.exitCode = 1;
