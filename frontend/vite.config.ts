import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // onnxruntime-web loads its wasm glue (.mjs) and binary (.wasm) next to
    // itself at runtime. Vite's dep optimizer breaks that relative lookup,
    // so the files are served from /ort/ and onnxWASMBasePath points there.
    viteStaticCopy({
      targets: [
        {
          src: 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.mjs',
          dest: 'ort',
          rename: { stripBase: true },
        },
        {
          src: 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.wasm',
          dest: 'ort',
          rename: { stripBase: true },
        },
      ],
    }),
  ],
})
