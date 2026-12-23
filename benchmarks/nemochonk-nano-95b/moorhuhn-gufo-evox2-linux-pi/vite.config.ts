import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '0.0.0.0', port: 5173 },
  build: {
    target: 'es2022',
    // Phaser is intentionally shipped as one cached vendor chunk.
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: { manualChunks: { phaser: ['phaser'] } },
    },
  },
});
