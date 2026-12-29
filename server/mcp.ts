import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import {
  API_VERSION, ApiError, FORMAT_INFO, OUTPUT_FORMATS, generateArtifact, listEngines, listExamples, listFamilies,
  listFormats, listStyles, previewModel, type ModelArtifact, type ModelSummary, type OutputFormat,
} from './engine';

export interface McpFileStore {
  /** Save bytes somewhere the caller can download, and return the public URL. */
  save(filename: string, mimeType: string, bytes: Uint8Array, recipe?: string): Promise<string>;
}

export interface McpContext {
  mode: 'stdio' | 'http';
  /** Folder for files written by the local stdio server. */
  outputDir?: string;
  /** Public file store for the remote HTTP server. */
  store?: McpFileStore;
}

export function defaultOutputDir(): string {
  return process.env.FROSTFORM_OUTPUT_DIR || path.join(os.tmpdir(), 'frostform');
}

function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function summaryText(summary: ModelSummary, extraLines: string[] = []): string {
  return [
    `Frostform built "${summary.title}" (${summary.familyLabel} · ${summary.style} · ${summary.engineName}).`,
    `Prompt: ${summary.prompt}`,
    `Colors: ${summary.colors.join(', ')}`,
    `Mesh: ${formatNumber(summary.stats.triangles)} triangles, ${formatNumber(summary.stats.vertices)} vertices, ${summary.stats.materials} materials`,
    ...extraLines,
    `Open in Frostform Studio: ${summary.workspaceUrl}`,
  ].join('\n');
}

function errorResult(error: unknown): CallToolResult {
  const message = error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Unknown error';
  return { isError: true, content: [{ type: 'text', text: `Frostform error: ${message}` }] };
}

async function writeArtifactFile(artifact: ModelArtifact, outputPath: string | undefined, outputDir: string): Promise<string> {
  const raw = outputPath?.trim();
  let target: string;
  if (raw) {
    const normalized = raw.replace(/\\/g, '/');
    const looksLikeFolder = /\/$/.test(normalized) || !path.extname(normalized);
    const base = path.isAbsolute(normalized) ? normalized : path.join(outputDir, normalized);
    target = looksLikeFolder ? path.join(base, artifact.filename) : base;
  } else {
    target = path.join(outputDir, artifact.filename);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, artifact.bytes);
  return target;
}

const STYLE_VALUES = ['realistic', 'cute', 'lowpoly', 'clay', 'scifi'] as const;
const ENGINE_VALUES = ['flagship', 'balanced', 'lowpoly'] as const;

const modelOptionsShape = {
  style: z.enum(STYLE_VALUES).optional()
    .describe('Optional style preset. Omit it to let Frostform choose a style from the prompt.'),
  engine: z.enum(ENGINE_VALUES).optional()
    .describe("Detail engine. 'flagship' = high detail (default), 'balanced' = medium, 'lowpoly' = light game-ready meshes."),
  title: z.string().max(80).optional()
    .describe('Optional model title. By default Frostform makes one from the prompt or the image.'),
  colors: z.array(z.string()).optional()
    .describe('Optional palette of exactly three hex colors: [primary, secondary, accent], for example ["#e8523f", "#86251d", "#ffd166"].'),
  seed: z.number().int().min(0).max(4294967295).optional()
    .describe('Optional numeric seed. The same prompt and seed always build the same model.'),
};

const imageOptionsShape = {
  image: z.string().optional()
    .describe('Optional reference image as a data URL (data:image/png;base64,...) or raw base64. PNG, JPG, WebP, GIF or AVIF, up to 10 MB. With an image, Frostform builds a solid 3D relief in the image shape and colors; prompt becomes optional.'),
  relief_style: z.enum(['sculpted', 'flat']).optional()
    .describe("Image relief look: 'sculpted' (default, deep dome) or 'flat' (thin plaque for keychains)."),
  relief_depth: z.number().min(0.4).max(2).optional()
    .describe('Image relief depth from 0.4 to 2 (default 1).'),
  remove_background: z.boolean().optional()
    .describe('Image only: remove a plain background (default true). Set false to keep the whole frame.'),
  size_mm: z.number().min(10).max(400).optional()
    .describe('Longest side in millimeters for STL, OBJ and 3MF exports (default 100).'),
  stretch: z.array(z.number().min(0.25).max(4)).length(3).optional()
    .describe('Optional per-axis stretch [x, y, z] from 0.25 to 4 (default [1, 1, 1]).'),
};

export function createFrostformMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer(
    { name: 'frostform', version: API_VERSION },
    {
      instructions:
        'Frostform is an open-source procedural 3D studio. Use frostform_generate_model to turn a text prompt or a reference '
        + 'image into a 3D file (GLB for game engines and Blender, game-ready GLB with format game, STL/OBJ/3MF for CAD and 3D printing). Send an image as a '
        + 'base64 data URL to build a 3D relief with relief_style and relief_depth options. Use frostform_preview_model to check '
        + 'the model type, title, colors and triangle count before exporting, and frostform_list_families to see model types, '
        + 'styles, engines and example prompts. The same prompt always builds the same model.',
    },
  );

  server.registerTool(
    'frostform_generate_model',
    {
      title: 'Generate 3D model',
      description:
        'Build a 3D model from a text prompt or a reference image with Frostform and save it as a file. Use this when the user '
        + 'asks for a 3D model, prop, character, creature, vehicle, building, food or printable object, or wants a 3D relief '
        + 'from a photo or logo. Formats: glb (default; Godot, Blender, Unity, Unreal, three.js), game (game-ready static GLB: merged, welded, simplified to the polys triangle budget, with UVs and crease-aware normals), stl, obj and 3mf (3D printing '
        + 'and CAD; millimeters, Z-up, base at 0, longest side 100 mm unless size_mm is set). '
        + 'In local stdio mode the file is saved to disk. In remote HTTP mode a download link is returned (valid for 1 hour; the file is rebuilt from the signed recipe in the link if the server restarts).',
      inputSchema: {
        prompt: z.string().min(1).max(1200).optional()
          .describe("Text description of the model, for example 'a golden retriever', 'a birthday cake with candles' or 'a red dragon with golden horns'. Optional when image is sent."),
        format: z.enum(OUTPUT_FORMATS).optional()
          .describe("Output file format: 'glb' (default), 'game' (game-ready GLB), 'stl', 'obj' or '3mf'."),
        polys: z.number().int().min(100).max(200000).optional()
          .describe("Target triangle count for format 'game' (100 to 200000, default 10000)."),
        output_path: z.string().optional()
          .describe('Local stdio mode only: file or folder to save into. Relative paths go inside the output folder. Ignored by the remote HTTP server.'),
        ...modelOptionsShape,
        ...imageOptionsShape,
      },
      annotations: {
        title: 'Generate 3D model',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const format: OutputFormat = args.format ?? 'glb';
        const artifact = await generateArtifact(args, format, { recipe: ctx.mode === 'http' && Boolean(ctx.store) });
        const size = formatBytes(artifact.bytes.byteLength);
        const content: CallToolResult['content'] = [];
        let locationLine: string;
        const tip = format === 'glb'
          ? 'Tip: drop the .glb file into Godot, Blender, Unity, Unreal or any glTF viewer.'
          : `Tip: ${FORMAT_INFO[format].use}`;

        if (ctx.mode === 'http' && ctx.store) {
          const url = await ctx.store.save(artifact.filename, artifact.mimeType, artifact.bytes, artifact.recipe);
          locationLine = `Download URL (valid for 1 hour, works without an API key, rebuilds after a restart): ${url}`;
          content.push({
            type: 'resource_link',
            uri: url,
            name: artifact.filename,
            mimeType: artifact.mimeType,
            size: artifact.bytes.byteLength,
            description: `Frostform ${FORMAT_INFO[format].label} model: ${artifact.summary.title}`,
          });
        } else {
          const savedTo = await writeArtifactFile(artifact, args.output_path, ctx.outputDir ?? defaultOutputDir());
          locationLine = `Saved file: ${savedTo} (${artifact.filename}, ${artifact.mimeType}, ${size})`;
          content.push({
            type: 'resource_link',
            uri: pathToFileURL(savedTo).href,
            name: artifact.filename,
            mimeType: artifact.mimeType,
            size: artifact.bytes.byteLength,
            description: `Frostform ${FORMAT_INFO[format].label} model: ${artifact.summary.title}`,
          });
        }

        content.unshift({
          type: 'text',
          text: summaryText(artifact.summary, [locationLine, tip]),
        });
        return { content };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    'frostform_preview_model',
    {
      title: 'Preview 3D model from prompt',
      description:
        'Check what Frostform will build for a prompt or a reference image before exporting. Returns the model title, '
        + 'family, style, colors, seed and triangle count, plus a link to open the prompt in the Frostform Studio. Makes no file.',
      inputSchema: {
        prompt: z.string().min(1).max(1200).optional()
          .describe("Text description of the model, for example 'a blue whale' or 'a snowman with a hat'. Optional when image is sent."),
        ...modelOptionsShape,
        ...imageOptionsShape,
      },
      annotations: {
        title: 'Preview 3D model',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const summary = await previewModel(args);
        return { content: [{ type: 'text', text: summaryText(summary) }] };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    'frostform_list_families',
    {
      title: 'List Frostform model types',
      description:
        'List the model types that Frostform can build, with an example prompt for each, plus the valid styles, engines and '
        + 'output formats. Call this when unsure which prompt or option to use.',
      inputSchema: {},
      annotations: {
        title: 'List Frostform model types',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      const families = listFamilies();
      const styles = listStyles();
      const engines = listEngines();
      const formats = listFormats();
      const examples = listExamples();
      const lines = [
        'Frostform model types and example prompts:',
        ...families.map((family) => `- ${family.id} (${family.label}): "${family.example}"`),
        '',
        `Styles: ${styles.map((style) => `${style.id} (${style.label})`).join(', ')}`,
        `Engines: ${engines.map((engine) => `${engine.id} (${engine.name}: ${engine.note})`).join('; ')}`,
        `Formats: ${formats.map((format) => `${format.id} (${format.use})`).join(' ')}`,
        '',
        'More prompt ideas:',
        ...examples.map((example) => `- ${example.label}: "${example.prompt}"`),
      ];
      return { content: [{ type: 'text', text: lines.join('\n') }] };
    },
  );

  return server;
}
