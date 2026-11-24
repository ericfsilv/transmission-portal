import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

/* TXBOY's neural voice (Piper): bundles the browser TTS library into assets/txboy/piper.js and
   copies the ONNX Runtime wasm files next to it (assets/txboy/ort/), so the JS and the wasm are
   always the same version. Built by `npm run build` (after the React islands). */
const root = import.meta.dirname;
const ORT_FILES = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

export default defineConfig({
  publicDir: false,
  base: "/assets/txboy/",
  build: {
    outDir: "assets/txboy",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: {
      input: path.resolve(root, "txboy/src/piper-entry.js"),
      preserveEntrySignatures: "exports-only",
      output: {
        format: "es",
        entryFileNames: "piper.js",
        chunkFileNames: "piper-[name]-[hash].js",
        assetFileNames: "piper-[name]-[hash][extname]",
      },
    },
  },
  plugins: [{
    name: "copy-ort-wasm",
    closeBundle() {
      const src = path.resolve(root, "node_modules/onnxruntime-web/dist");
      const dst = path.resolve(root, "assets/txboy/ort");
      fs.mkdirSync(dst, { recursive: true });
      for (const f of ORT_FILES) fs.copyFileSync(path.join(src, f), path.join(dst, f));
    },
  }],
});
