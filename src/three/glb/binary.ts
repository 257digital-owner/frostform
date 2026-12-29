import type { GltfAccessor, GltfAccessorType, GltfBufferView, GltfDocument } from './types';

/** glTF component and buffer target constants used by the encoder. */
export const GLB_FLOAT = 5126;
export const GLB_UNSIGNED_SHORT = 5123;
export const GLB_UNSIGNED_INT = 5125;
export const GLB_ARRAY_BUFFER = 34962;
export const GLB_ELEMENT_ARRAY_BUFFER = 34963;

export type BinaryChunk = Float32Array | Uint16Array | Uint32Array;

const ALIGNMENT = 4;
const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // "JSON"
const CHUNK_BIN = 0x004e4942; // "BIN\0"

function paddingTo4(length: number): number {
  return (ALIGNMENT - (length % ALIGNMENT)) % ALIGNMENT;
}

function asBytes(data: BinaryChunk): Uint8Array {
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/**
 * Packs typed arrays into one 4-byte-aligned binary buffer and records the
 * bufferViews and accessors that point into it.
 */
export class GlbBinaryBuilder {
  readonly bufferViews: GltfBufferView[] = [];
  readonly accessors: GltfAccessor[] = [];
  private readonly chunks: Uint8Array[] = [];
  private length = 0;

  addBufferView(data: BinaryChunk, target?: number): number {
    const padding = paddingTo4(this.length);
    if (padding > 0) {
      this.chunks.push(new Uint8Array(padding));
      this.length += padding;
    }
    const bytes = asBytes(data);
    const view: GltfBufferView = { buffer: 0, byteOffset: this.length, byteLength: bytes.byteLength };
    if (target !== undefined) view.target = target;
    this.chunks.push(bytes);
    this.length += bytes.byteLength;
    this.bufferViews.push(view);
    return this.bufferViews.length - 1;
  }

  addAccessor(
    data: BinaryChunk,
    options: {
      componentType: number;
      type: GltfAccessorType;
      count: number;
      target?: number;
      min?: number[];
      max?: number[];
    },
  ): number {
    const bufferView = this.addBufferView(data, options.target);
    const accessor: GltfAccessor = {
      bufferView,
      componentType: options.componentType,
      count: options.count,
      type: options.type,
    };
    if (options.min) accessor.min = options.min;
    if (options.max) accessor.max = options.max;
    this.accessors.push(accessor);
    return this.accessors.length - 1;
  }

  finish(): Uint8Array<ArrayBuffer> {
    const total = this.length + paddingTo4(this.length);
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of this.chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  }
}

/** Writes the JSON and BIN chunks around an encoded glTF document. */
export function packGlb(document: GltfDocument, binary: Uint8Array): Uint8Array<ArrayBuffer> {
  const json = new TextEncoder().encode(JSON.stringify(document));
  const jsonPadding = paddingTo4(json.byteLength);
  const jsonChunkLength = json.byteLength + jsonPadding;
  const hasBinary = binary.byteLength > 0;
  const binaryPadding = hasBinary ? paddingTo4(binary.byteLength) : 0;
  const binaryChunkLength = binary.byteLength + binaryPadding;
  const total = 12 + 8 + jsonChunkLength + (hasBinary ? 8 + binaryChunkLength : 0);

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, GLB_VERSION, true);
  view.setUint32(8, total, true);

  let offset = 12;
  view.setUint32(offset, jsonChunkLength, true);
  view.setUint32(offset + 4, CHUNK_JSON, true);
  out.set(json, offset + 8);
  out.fill(0x20, offset + 8 + json.byteLength, offset + 8 + jsonChunkLength); // JSON pads with spaces
  offset += 8 + jsonChunkLength;

  if (hasBinary) {
    view.setUint32(offset, binaryChunkLength, true);
    view.setUint32(offset + 4, CHUNK_BIN, true);
    out.set(binary, offset + 8);
    // The tail is already zero-filled, which is the required BIN padding.
  }
  return out;
}
