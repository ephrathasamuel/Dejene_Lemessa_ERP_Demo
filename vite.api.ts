import { defineConfig } from 'vite'
export default defineConfig({ publicDir: false, build: { ssr: 'server/state.ts', outDir: 'api', emptyOutDir: true, target: 'node20', minify: false, rollupOptions: { output: { entryFileNames: 'state.js', format: 'es' } } } })
