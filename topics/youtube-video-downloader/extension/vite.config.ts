import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: { popup: 'src/popup/index.html' },
    },
  },
});
