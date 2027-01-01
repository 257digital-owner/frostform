# Subject cut-out model

`u2netp.onnx` is the ONNX export of **U-2-Netp** by Xuebin Qin
(<https://github.com/xuebinqin/U-2-Net>), Apache-2.0 (see `U2NETP-LICENSE.txt`).
The weights come from <https://huggingface.co/BritishWerewolf/U-2-Netp>
(`onnx/model.onnx`, about 4.6 MB, pinned to the revision in `vite.config.ts`).
The model runs with the onnxruntime-web WASM runtime (MIT, version 1.31.1).

The model and the runtime files are not stored in this repository. Vite fetches
them once from their pinned public URLs, caches them under
`node_modules/.cache/frostform`, and serves them from the app's own origin (dev
middleware, or `models/` and `ort/` in the build).

The browser studio runs the model on-device to find the main subject of an
uploaded photo before the image relief is built. The photo never leaves the
device. If the model cannot load (for example, offline), the studio falls back to
its colour-based background removal.
