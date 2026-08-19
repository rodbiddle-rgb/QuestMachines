import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(root, 'src/shared'),
      '@engine': path.resolve(root, 'src/engine'),
      '@quests': path.resolve(root, 'src/quests'),
      '@service': path.resolve(root, 'src/game-service'),
    },
  },
});
