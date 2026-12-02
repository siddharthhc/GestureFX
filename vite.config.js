import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r('./src'),
  publicDir: r('./public'),
  base: './',
  server: { port: 5173, strictPort: true, host: 'localhost' },
  build: {
    outDir: r('./dist'),
    emptyOutDir: true,
    target: 'chrome120',
    chunkSizeWarningLimit: 2500
  }
});
