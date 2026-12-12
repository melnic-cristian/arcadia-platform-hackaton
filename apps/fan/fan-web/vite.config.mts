import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The Fan website: React Native screens rendered with react-native-web. Output: dist, served as a static SPA.
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const extensions = ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.jsx', '.json'];

export default defineConfig(({ mode }) => ({
  root: here,
  publicDir: path.resolve(repo, 'packages/ui/fonts'),
  plugins: [react()],
  define: {
    __DEV__: JSON.stringify(mode !== 'production'),
    'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development'),
    global: 'globalThis',
  },
  resolve: {
    extensions,
    alias: [
      { find: /^react-native$/, replacement: 'react-native-web' },
      { find: '@contracts', replacement: path.resolve(repo, 'packages/contracts/src') },
      { find: '@client', replacement: path.resolve(repo, 'packages/client/src') },
      { find: '@ui', replacement: path.resolve(repo, 'packages/ui/src') },
      { find: '@shared', replacement: path.resolve(here, '../shared') },
      // Shared folders have no node_modules: their imports resolve from this app.
      { find: /^zod$/, replacement: path.resolve(here, 'node_modules/zod') },
    ],
    dedupe: ['react', 'react-dom', 'react-native-web'],
  },
  // Dependency pre-bundling must also prefer the libraries' .web files.
  optimizeDeps: { rolldownOptions: { resolve: { extensions } } },
  server: { port: 5173, fs: { allow: [repo] } },
  build: { outDir: path.resolve(here, 'dist'), emptyOutDir: true, sourcemap: false, chunkSizeWarningLimit: 1200 },
}));
