#!/usr/bin/env node
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createFrostformMcpServer, type McpFileStore } from './mcp';
import {
  API_VERSION, ApiError, FILE_TTL_MS, OUTPUT_FORMATS, generateArtifact, generateArtifactFromRecipe, listEngines, listExamples,
  listFamilies, listFormats, listStyles, normalizeFormat, normalizeGenerateOptions, previewModel, siteUrl,
  type GenerateInput, type NormalizedOptions, type ResponseFormat,
} from './engine';

const SERVICE = 'frostform-api';
/** Longest recipe query value accepted on download (keeps URLs within the header limit below). */
const MAX_RECIPE_CHARS = 16000;
const MAX_STORE_FILES = 64;
const MAX_STORE_BYTES = 96 * 1024 * 1024;

interface StoredFile {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
  expiresAt: number;
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const first = raw?.split(',')[0]?.trim();
  return first || undefined;
}

function publicBase(req: IncomingMessage): string {
  const forwardedProto = firstHeader(req.headers['x-forwarded-proto']);
  const encrypted = Boolean((req.socket as { encrypted?: boolean }).encrypted);
  const proto = forwardedProto || (encrypted ? 'https' : 'http');
  const host = firstHeader(req.headers['x-forwarded-host']) || req.headers.host || 'localhost';
  return `${proto}://${host}`;
}

function isAuthorized(req: IncomingMessage, apiKey: string): boolean {
  if (!apiKey) return true;
  const header = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearer = /^Bearer\s+/i.test(header) ? header.replace(/^Bearer\s+/i, '').trim() : '';
  const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const given = bearer || apiKeyHeader;
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(apiKey);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Signed download token for /api/files links, so MCP download URLs work without the API key.
 * The signature covers the build recipe too, so a changed link cannot rebuild a different model.
 */
function signedFileToken(apiKey: string, id: string, encodedName: string, expiresAt: number, recipe: string): string {
  const signature = createHmac('sha256', apiKey)
    .update(`${id}/${encodedName}/${expiresAt}/${recipe}`)
    .digest('base64url')
    .slice(0, 32);
  return `${expiresAt}.${signature}`;
}

function isSignedFileRequest(apiKey: string, id: string, encodedName: string, token: string | null, recipe: string): boolean {
  if (!apiKey || !token || recipe.length > MAX_RECIPE_CHARS) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const expiresAt = Number(token.slice(0, dot));
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return false;
  const expected = signedFileToken(apiKey, id, encodedName, expiresAt, recipe);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let failed = false;
    req.on('data', (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > limit) {
        failed = true;
        reject(new ApiError(413, `Request body is too large. Limit is ${Math.round(limit / 1024)} KB.`));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!failed) resolve(Buffer.concat(chunks));
    });
    req.on('error', (error) => {
      if (!failed) reject(error);
    });
  });
}

function parseJsonObject(buffer: Buffer): Record<string, unknown> {
  if (buffer.length === 0) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(buffer.toString('utf8'));
  } catch {
    throw new ApiError(400, 'Request body must be valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

function pruneFiles(files: Map<string, StoredFile>): void {
  const now = Date.now();
  for (const [id, file] of files) {
    if (file.expiresAt <= now) files.delete(id);
  }
  let total = 0;
  for (const file of files.values()) total += file.bytes.byteLength;
  for (const [id, file] of files) {
    if (files.size <= MAX_STORE_FILES && total <= MAX_STORE_BYTES) break;
    files.delete(id);
    total -= file.bytes.byteLength;
  }
}

function putFile(files: Map<string, StoredFile>, filename: string, mimeType: string, bytes: Uint8Array): string {
  pruneFiles(files);
  const id = randomBytes(12).toString('hex');
  files.set(id, { filename, mimeType, bytes, expiresAt: Date.now() + FILE_TTL_MS });
  return `/api/files/${id}/${encodeURIComponent(filename)}`;
}

function buildLinks(base: string, opts: NormalizedOptions) {
  const make = (format: ResponseFormat): string => {
    const params = new URLSearchParams();
    params.set('prompt', opts.prompt);
    params.set('format', format);
    params.set('engine', opts.engine);
    params.set('detail', opts.detail);
    if (opts.style) params.set('style', opts.style);
    if (opts.title) params.set('title', opts.title);
    if (opts.colors) params.set('colors', opts.colors.join(','));
    if (opts.seed !== undefined) params.set('seed', String(opts.seed));
    return `${base}/api/generate?${params.toString()}`;
  };
  return {
    json: make('json'),
    glb: make('glb'),
    stl: make('stl'),
    obj: make('obj'),
    '3mf': make('3mf'),
    openapi: `${base}/api/openapi.json`,
    mcp: `${base}/mcp`,
  };
}

function openApiDocument(base: string) {
  const formatEnum = ['json', ...OUTPUT_FORMATS];
  return {
    openapi: '3.1.0',
    info: {
      title: 'Frostform API',
      version: API_VERSION,
      description:
        'Turn text prompts or a reference image into 3D models with the open Frostform procedural engine. Returns model '
        + 'details, GLB files or STL, OBJ and 3MF files. Format game returns a static, game-ready GLB: one merged mesh, '
        + 'welded vertices, vertex colours, box UVs, crease-aware normals and a triangle budget set by polys. '
        + 'Send an image data URL to build a relief model. No AI service is needed. '
        + 'When FROSTFORM_API_KEY is set, send Authorization: Bearer <key> or X-API-Key: <key>; signed /api/files links '
        + 'work without the header until they expire. MCP download links also carry the signed build recipe, so the file is '
        + 'rebuilt from the recipe if the server restarts, sleeps or drops it from memory.',
      license: { name: 'MIT' },
    },
    servers: [{ url: base }],
    security: [{ bearerAuth: [] }, {}],
    paths: {
      '/api/health': {
        get: {
          operationId: 'health',
          summary: 'Health check',
          responses: {
            '200': {
              description: 'Service is running',
              content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string' }, service: { type: 'string' }, version: { type: 'string' }, node: { type: 'string', description: 'Node.js runtime version, for example v26.0.0' }, time: { type: 'string' } } } } },
            },
          },
        },
      },
      '/api/families': {
        get: {
          operationId: 'listFamilies',
          summary: 'List model types, styles, engines, formats and example prompts',
          responses: { '200': { description: 'Supported options', content: { 'application/json': { schema: { type: 'object' } } } } },
        },
      },
      '/api/generate': {
        post: {
          operationId: 'generateModel',
          summary: 'Generate a 3D model from a prompt',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/GenerateRequest' } } } },
          responses: {
            '200': {
              description: 'Model details when format is json, or the model file for glb, game, stl, obj and 3mf',
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/ModelSummary' } },
                'model/gltf-binary': { schema: { type: 'string', format: 'binary', description: 'GLB file for format glb (with rig and clips when the model has them) or format game (one static, simplified mesh).' } },
                'model/stl': { schema: { type: 'string', format: 'binary' } },
                'model/obj': { schema: { type: 'string', format: 'binary' } },
                'model/3mf': { schema: { type: 'string', format: 'binary' } },
              },
            },
            '400': { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
        get: {
          operationId: 'generateModelGet',
          summary: 'Generate a 3D model with query parameters (direct file link)',
          parameters: [
            { name: 'prompt', in: 'query', required: true, schema: { type: 'string', minLength: 1, maxLength: 1200 } },
            { name: 'format', in: 'query', schema: { type: 'string', enum: formatEnum, default: 'json' } },
            { name: 'style', in: 'query', schema: { type: 'string', enum: ['realistic', 'cute', 'lowpoly', 'clay', 'scifi'] } },
            { name: 'engine', in: 'query', schema: { type: 'string', enum: ['flagship', 'balanced', 'lowpoly'], default: 'flagship' } },
            { name: 'detail', in: 'query', schema: { type: 'string', enum: ['high', 'medium', 'low'] } },
            { name: 'title', in: 'query', schema: { type: 'string', maxLength: 80 } },
            { name: 'colors', in: 'query', schema: { type: 'string', description: 'Three hex colors separated by commas, for example e8523f,86251d,ffd166' } },
            { name: 'seed', in: 'query', schema: { type: 'integer', minimum: 0, maximum: 4294967295 } },
            { name: 'polys', in: 'query', schema: { type: 'integer', minimum: 100, maximum: 200000, default: 10000 }, description: 'Triangle budget for format game (100 to 200000, default 10000).' },
            { name: 'size_mm', in: 'query', schema: { type: 'number', minimum: 10, maximum: 400, default: 100 } },
            { name: 'stretch', in: 'query', schema: { type: 'string', description: 'Per-axis stretch as x,y,z (each 0.25 to 4)' } },
            { name: 'relief_style', in: 'query', schema: { type: 'string', enum: ['sculpted', 'flat'] } },
            { name: 'relief_depth', in: 'query', schema: { type: 'number', minimum: 0.4, maximum: 2, default: 1 } },
            { name: 'remove_background', in: 'query', schema: { type: 'boolean', default: true } },
          ],
          responses: {
            '200': { description: 'Model details when format is json, or the model file for glb, game, stl, obj and 3mf' },
            '400': { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/files/{id}/{name}': {
        get: {
          operationId: 'downloadFile',
          summary: 'Download a file created by an MCP tool call (valid for 1 hour, rebuilt from the signed recipe after a restart)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'name', in: 'path', required: true, schema: { type: 'string' } },
            { name: 't', in: 'query', schema: { type: 'string' }, description: 'Signed download token. Added automatically to MCP download links so they work without an API key until they expire.' },
            { name: 'r', in: 'query', schema: { type: 'string' }, description: 'Build recipe for the file, carried by MCP download links. If the file is no longer in memory, the server rebuilds it from this recipe.' },
          ],
          responses: { '200': { description: 'Model file' }, '404': { description: 'File not found or expired' } },
        },
      },
      '/mcp': {
        post: {
          operationId: 'mcp',
          summary: 'Model Context Protocol (MCP) Streamable HTTP endpoint',
          description:
            'Send JSON-RPC 2.0 messages for the Frostform MCP server. Tools: frostform_generate_model, '
            + 'frostform_preview_model and frostform_list_families.',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { '200': { description: 'JSON-RPC response' } },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', description: 'Only needed when FROSTFORM_API_KEY is set on the server.' },
      },
      schemas: {
        GenerateRequest: {
          type: 'object',
          anyOf: [{ required: ['prompt'] }, { required: ['image'] }],
          properties: {
            prompt: { type: 'string', minLength: 1, maxLength: 1200, description: 'What to build, for example "a golden retriever". Optional when image is sent.' },
            format: { type: 'string', enum: formatEnum, default: 'json', description: 'json returns model details only. glb returns the mesh, materials and any rig clips. game returns one static, merged, simplified game-ready GLB. stl, obj and 3mf return CAD files.' },
            style: { type: 'string', enum: ['realistic', 'cute', 'lowpoly', 'clay', 'scifi'] },
            engine: { type: 'string', enum: ['flagship', 'balanced', 'lowpoly'], default: 'flagship' },
            detail: { type: 'string', enum: ['high', 'medium', 'low'] },
            title: { type: 'string', maxLength: 80 },
            colors: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3, description: 'Primary, secondary and accent hex colors.' },
            seed: { type: 'integer', minimum: 0, maximum: 4294967295 },
            polys: { type: 'integer', minimum: 100, maximum: 200000, default: 10000, description: "Triangle budget for format 'game' (100 to 200000, default 10000)." },
            image: { type: 'string', description: 'Reference image as a data URL (data:image/png;base64,...) or raw base64. PNG, JPG, WebP, GIF or AVIF, up to 10 MB. Builds a relief model.' },
            relief_style: { type: 'string', enum: ['sculpted', 'flat'], default: 'sculpted', description: 'Image relief look: deep sculpted dome or thin flat plaque.' },
            relief_depth: { type: 'number', minimum: 0.4, maximum: 2, default: 1 },
            remove_background: { type: 'boolean', default: true, description: 'Image only: cut out a plain background, or set false to keep the whole frame.' },
            size_mm: { type: 'number', minimum: 10, maximum: 400, default: 100, description: 'Longest side in millimeters for STL, OBJ and 3MF exports.' },
            stretch: { type: 'array', items: { type: 'number', minimum: 0.25, maximum: 4 }, minItems: 3, maxItems: 3, description: 'Per-axis stretch [x, y, z].' },
          },
        },
        ModelSummary: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            prompt: { type: 'string' },
            family: { type: 'string' },
            familyLabel: { type: 'string' },
            style: { type: 'string' },
            engine: { type: 'string' },
            engineName: { type: 'string' },
            detail: { type: 'string' },
            colors: { type: 'array', items: { type: 'string' } },
            seed: { type: 'integer' },
            stats: {
              type: 'object',
              properties: {
                triangles: { type: 'integer' },
                vertices: { type: 'integer' },
                materials: { type: 'integer' },
                meshes: { type: 'integer' },
              },
            },
            workspaceUrl: { type: 'string' },
            relief: { type: 'object', properties: { style: { type: 'string' }, depth: { type: 'number' } } },
            rescale: { type: 'object', properties: { sizeMm: { type: 'number' }, x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } } },
            links: { type: 'object', additionalProperties: { type: 'string' } },
          },
        },
        Error: { type: 'object', properties: { error: { type: 'string' } } },
      },
    },
  };
}

export function createFrostformHttpServer(): http.Server {
  const apiKey = (process.env.FROSTFORM_API_KEY || '').trim();
  const corsOrigin = (process.env.FROSTFORM_CORS_ORIGIN || '*').trim();
  const files = new Map<string, StoredFile>();

  const sendJson = (res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void => {
    const payload = `${JSON.stringify(body, null, 2)}\n`;
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payload),
      'Cache-Control': 'no-store',
      ...headers,
    });
    res.end(payload);
  };

  const sendBytes = (
    res: ServerResponse,
    bytes: Uint8Array,
    headers: Record<string, string | number>,
  ): void => {
    res.writeHead(200, {
      'Content-Length': bytes.byteLength,
      'Cache-Control': 'public, max-age=300',
      ...headers,
    });
    res.end(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  };

  const serviceInfo = (base: string) => ({
    service: SERVICE,
    version: API_VERSION,
    description: 'Frostform REST API and MCP server. Turn text prompts into GLB, STL, OBJ and 3MF models with the open procedural engine.',
    studio: siteUrl(),
    openapi: `${base}/api/openapi.json`,
    endpoints: {
      health: `${base}/api/health`,
      families: `${base}/api/families`,
      generate: `${base}/api/generate`,
      openapi: `${base}/api/openapi.json`,
      mcp: `${base}/mcp`,
    },
    mcp: {
      transport: 'streamable-http',
      endpoint: `${base}/mcp`,
      tools: ['frostform_generate_model', 'frostform_preview_model', 'frostform_list_families'],
    },
  });

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, Mcp-Session-Id, MCP-Protocol-Version, Accept, Last-Event-ID');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Frostform-Family, X-Frostform-Triangles, X-Frostform-File');
    if (corsOrigin !== '*') res.setHeader('Vary', 'Origin');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', publicBase(req));
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method || 'GET';
    const base = publicBase(req);

    const fileMatch = /^\/api\/files\/([a-f0-9]{24})\/([^/]+)$/.exec(pathname);
    const recipeParam = url.searchParams.get('r') ?? '';
    const signedDownload = fileMatch
      ? isSignedFileRequest(apiKey, fileMatch[1], fileMatch[2], url.searchParams.get('t'), recipeParam)
      : false;
    const needsAuth = pathname === '/mcp'
      || (pathname.startsWith('/api') && pathname !== '/api/health' && pathname !== '/api/openapi.json' && !signedDownload);
    if (needsAuth && !isAuthorized(req, apiKey)) {
      sendJson(res, 401, { error: 'Unauthorized. Send Authorization: Bearer <key> or X-API-Key.' }, { 'WWW-Authenticate': 'Bearer' });
      return;
    }

    if (pathname === '/' || pathname === '/api') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET.' }, { Allow: 'GET' });
        return;
      }
      sendJson(res, 200, serviceInfo(base));
      return;
    }

    if (pathname === '/api/health') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET.' }, { Allow: 'GET' });
        return;
      }
      sendJson(res, 200, { status: 'ok', service: SERVICE, version: API_VERSION, node: process.version, time: new Date().toISOString() });
      return;
    }

    if (pathname === '/api/openapi.json') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET.' }, { Allow: 'GET' });
        return;
      }
      sendJson(res, 200, openApiDocument(base));
      return;
    }

    if (pathname === '/api/families') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET.' }, { Allow: 'GET' });
        return;
      }
      sendJson(res, 200, {
        families: listFamilies(),
        styles: listStyles(),
        engines: listEngines(),
        formats: listFormats(),
        examples: listExamples(),
      });
      return;
    }

    if (pathname === '/api/generate') {
      if (method !== 'GET' && method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET or POST.' }, { Allow: 'GET, POST' });
        return;
      }

      let input: GenerateInput;
      let formatRaw: unknown;
      if (method === 'GET') {
        input = {
          prompt: url.searchParams.get('prompt') ?? undefined,
          style: url.searchParams.get('style') ?? undefined,
          engine: url.searchParams.get('engine') ?? undefined,
          detail: url.searchParams.get('detail') ?? undefined,
          title: url.searchParams.get('title') ?? undefined,
          colors: url.searchParams.get('colors') ?? undefined,
          seed: url.searchParams.get('seed') ?? undefined,
          polys: url.searchParams.get('polys') ?? undefined,
          size_mm: url.searchParams.get('size_mm') ?? undefined,
          stretch: url.searchParams.get('stretch') ?? undefined,
          relief_style: url.searchParams.get('relief_style') ?? undefined,
          relief_depth: url.searchParams.get('relief_depth') ?? undefined,
          remove_background: url.searchParams.get('remove_background') ?? undefined,
        };
        formatRaw = url.searchParams.get('format') ?? undefined;
      } else {
        const body = parseJsonObject(await readBody(req, 16 * 1024 * 1024));
        input = body as GenerateInput;
        formatRaw = body.format ?? url.searchParams.get('format') ?? undefined;
      }

      const format = normalizeFormat(formatRaw, 'json');
      if (format === 'json') {
        const opts = normalizeGenerateOptions(input);
        const summary = await previewModel(input);
        sendJson(res, 200, { ...summary, links: buildLinks(base, opts) });
        return;
      }

      const artifact = await generateArtifact(input, format);
      sendBytes(res, artifact.bytes, {
        'Content-Type': artifact.mimeType,
        'Content-Disposition': `attachment; filename="${artifact.filename}"`,
        'X-Frostform-Family': artifact.summary.family,
        'X-Frostform-Triangles': String(artifact.summary.stats.triangles),
        'X-Frostform-File': artifact.filename,
      });
      return;
    }

    if (fileMatch) {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed. Use GET.' }, { Allow: 'GET' });
        return;
      }
      pruneFiles(files);
      let stored = files.get(fileMatch[1]);
      if (!stored && recipeParam && recipeParam.length <= MAX_RECIPE_CHARS) {
        // The instance restarted, slept or evicted the file: rebuild it from the signed recipe.
        const rebuilt = await generateArtifactFromRecipe(recipeParam);
        stored = {
          filename: rebuilt.filename,
          mimeType: rebuilt.mimeType,
          bytes: rebuilt.bytes,
          expiresAt: Date.now() + FILE_TTL_MS,
        };
        pruneFiles(files);
        files.set(fileMatch[1], stored);
      }
      if (!stored) {
        sendJson(res, 404, { error: 'File not found or the download link has expired. Generate the model again.' });
        return;
      }
      sendBytes(res, stored.bytes, {
        'Content-Type': stored.mimeType,
        'Content-Disposition': `attachment; filename="${stored.filename}"`,
        'Cache-Control': 'private, max-age=3600',
      });
      return;
    }

    if (pathname === '/mcp') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, {
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Method not allowed. Use POST for the stateless MCP Streamable HTTP endpoint.' },
          id: null,
        });
        return;
      }
      const rawBody = await readBody(req, 16 * 1024 * 1024);
      let parsedBody: unknown;
      try {
        parsedBody = rawBody.length > 0 ? JSON.parse(rawBody.toString('utf8')) : {};
      } catch {
        sendJson(res, 400, { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error: request body must be valid JSON.' }, id: null });
        return;
      }

      const store: McpFileStore = {
        save: async (filename, mimeType, bytes, recipe = '') => {
          const filePath = putFile(files, filename, mimeType, bytes);
          const match = /^\/api\/files\/([a-f0-9]{24})\/([^/]+)$/.exec(filePath);
          if (!match) return `${base}${filePath}`;
          const params = new URLSearchParams();
          if (recipe) params.set('r', recipe);
          if (apiKey) {
            const expiresAt = Math.floor((Date.now() + FILE_TTL_MS) / 1000);
            params.set('t', signedFileToken(apiKey, match[1], match[2], expiresAt, recipe));
          }
          const query = params.toString();
          return query ? `${base}${filePath}?${query}` : `${base}${filePath}`;
        },
      };
      const mcpServer = createFrostformMcpServer({ mode: 'http', store });
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.on('close', () => {
        void transport.close();
        void mcpServer.close();
      });
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, parsedBody);
      return;
    }

    sendJson(res, 404, {
      error: 'Not found.',
      endpoints: {
        health: '/api/health',
        families: '/api/families',
        generate: '/api/generate',
        openapi: '/api/openapi.json',
        mcp: '/mcp',
      },
    });
  };

  return http.createServer({ maxHeaderSize: 32 * 1024 }, (req, res) => {
    const started = Date.now();
    res.on('finish', () => {
      const pathOnly = (req.url || '/').split('?')[0];
      console.log(`${req.method} ${pathOnly} ${res.statusCode} ${Date.now() - started}ms`);
    });
    handle(req, res).catch((error: unknown) => {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error instanceof ApiError) {
        const isMcp = (req.url || '').startsWith('/mcp');
        if (isMcp) {
          sendJson(res, error.status, { jsonrpc: '2.0', error: { code: -32600, message: error.message }, id: null });
        } else {
          sendJson(res, error.status, { error: error.message });
        }
        return;
      }
      console.error('Unhandled error:', error);
      sendJson(res, 500, { error: 'Internal server error.' });
    });
  });
}

const entry = process.argv[1];
const isMain = Boolean(entry) && import.meta.url === pathToFileURL(entry).href;

if (isMain) {
  const parsedPort = Number(process.env.PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 8787;
  const host = process.env.HOST || '0.0.0.0';
  const server = createFrostformHttpServer();
  server.listen(port, host, () => {
    const shownHost = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`Frostform API is running at http://${shownHost}:${port}`);
    console.log(`  REST API:  http://${shownHost}:${port}/api`);
    console.log(`  MCP (HTTP): http://${shownHost}:${port}/mcp`);
    console.log(`  OpenAPI:   http://${shownHost}:${port}/api/openapi.json`);
    if ((process.env.FROSTFORM_API_KEY || '').trim()) {
      console.log('  API key protection is on (FROSTFORM_API_KEY is set).');
    }
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
