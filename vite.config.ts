import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        shardfall: resolve(__dirname, 'index.html'),
        warbanner: resolve(__dirname, 'warbanner/index.html'),
      },
    },
  },
});
