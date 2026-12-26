import { defineConfig } from 'vite';
export default defineConfig({ root: import.meta.dirname, base: './', build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 9000 } });
