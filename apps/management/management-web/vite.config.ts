import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@contracts\/(.*)$/, replacement: path.join(repo, 'packages/contracts/src/$1') },
      { find: /^@ui\/(.*)$/, replacement: path.join(repo, 'packages/ui/src/$1') },
      { find: /^@client$/, replacement: path.join(repo, 'packages/client/src/index.ts') },
      { find: /^@shared\/(.*)$/, replacement: path.join(here, '../shared/$1') },
      { find: /^zod$/, replacement: path.join(here, 'node_modules/zod') },
    ],
  },
  server: { port: 5174, host: '127.0.0.1', fs: { allow: [repo] } },
  preview: { port: 5174, host: '127.0.0.1', allowedHosts: true },
  build: { outDir: 'dist', emptyOutDir: true },
});
