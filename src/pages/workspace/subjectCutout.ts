/**
 * On-device subject cut-out for the Image to 3D studio.
 *
 * Runs the small U-2-Netp segmentation model (4.6 MB, Apache-2.0) with the
 * onnxruntime-web WASM runtime (MIT). The photo stays on the device. The runtime
 * and the model load from the app's own origin on first use and are cached by
 * the browser. If anything fails (offline, blocked asset, old browser), the
 * caller gets null and the studio's colour-based background removal takes over.
 */

export const SUBJECT_MASK_SIZE = 320;
const INPUT_MEAN = [0.485, 0.456, 0.406];
const INPUT_STD = [0.229, 0.224, 0.225];

type OrtTensor = { data: Float32Array };
type OrtSession = {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
};
type OrtModule = {
  env: { wasm: { numThreads: number; wasmPaths: string } };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => OrtTensor;
  InferenceSession: {
    create(bytes: Uint8Array, options?: { executionProviders?: string[] }): Promise<OrtSession>;
  };
};

let ortLoader: Promise<OrtModule> | null = null;
let sessionLoader: Promise<OrtSession> | null = null;

function baseUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

async function loadOrt(): Promise<OrtModule> {
  if (!ortLoader) {
    const ortUrl = new URL(`${baseUrl()}ort/ort.wasm.min.mjs`, window.location.href).href;
    ortLoader = import(/* @vite-ignore */ ortUrl).then((ort: OrtModule) => {
      // One thread keeps the runtime free of SharedArrayBuffer / COOP-COEP needs,
      // so it works on plain static hosts such as GitHub Pages.
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = new URL(`${baseUrl()}ort/`, window.location.href).href;
      return ort;
    });
    ortLoader.catch(() => {
      ortLoader = null;
    });
  }
  return ortLoader;
}

async function loadSession(ort: OrtModule): Promise<OrtSession> {
  if (!sessionLoader) {
    sessionLoader = (async () => {
      const res = await fetch(`${baseUrl()}models/u2netp.onnx`);
      if (!res.ok) throw new Error(`Subject model download failed (${res.status}).`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
    })();
    sessionLoader.catch(() => {
      sessionLoader = null;
    });
  }
  return sessionLoader;
}

/**
 * Find the main subject in a picture.
 * Returns a 320 x 320 alpha mask (255 = subject, 0 = background), or null when the
 * model is not available. The mask has the same normalized coordinates as the
 * squashed square input, so it maps straight onto the image grid.
 */
export async function segmentSubject(source: CanvasImageSource): Promise<Uint8Array | null> {
  try {
    const ort = await loadOrt();
    const session = await loadSession(ort);
    const size = SUBJECT_MASK_SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    // U-2-Net preprocessing: flatten transparency on white and squash to a square.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, size, size);
    const px = ctx.getImageData(0, 0, size, size).data;
    const area = size * size;
    const input = new Float32Array(area * 3);
    for (let i = 0; i < area; i++) {
      input[i] = (px[i * 4] / 255 - INPUT_MEAN[0]) / INPUT_STD[0];
      input[area + i] = (px[i * 4 + 1] / 255 - INPUT_MEAN[1]) / INPUT_STD[1];
      input[2 * area + i] = (px[i * 4 + 2] / 255 - INPUT_MEAN[2]) / INPUT_STD[2];
    }
    const tensor = new ort.Tensor('float32', input, [1, 3, size, size]);
    const outputs = await session.run({ [session.inputNames[0]]: tensor });
    // Output 0 is the fused probability map in 0..1.
    const values = outputs[session.outputNames[0]].data;
    const alpha = new Uint8Array(area);
    for (let i = 0; i < area; i++) {
      alpha[i] = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    }
    return alpha;
  } catch (error) {
    console.warn('Subject cut-out unavailable, using the colour mask instead.', error);
    return null;
  }
}
