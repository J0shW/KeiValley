import { defineConfig } from 'vite';
export default defineConfig({ root: import.meta.dirname, base: './',
  // The island is only looked at here, so it doesn't need the physics engine
  resolve: { alias: [{ find: /^\.\.\/core\/Physics$/, replacement: `${import.meta.dirname}/physics.ts` }] },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 9000 } });
