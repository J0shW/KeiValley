import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the build can be hosted from any sub-folder.
  base: './',
  build: { chunkSizeWarningLimit: 4000 },
});
