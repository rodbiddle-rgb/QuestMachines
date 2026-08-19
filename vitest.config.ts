import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

const shared = {
  resolve: {
    alias: {
      '@shared': path.resolve(root, 'src/shared'),
      '@engine': path.resolve(root, 'src/engine'),
      '@quests': path.resolve(root, 'src/quests'),
      '@service': path.resolve(root, 'src/game-service'),
    },
  },
};

export default defineConfig({
  ...shared,
  test: {
    projects: [
      {
        ...shared,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
        },
      },
      {
        ...shared,
        test: {
          name: 'phaser',
          environment: 'jsdom',
          include: ['tests/**/*.phaser.test.tsx'],
          setupFiles: [path.resolve(root, 'tests/phaser-jsdom-setup.js')],
          testTimeout: 20000,
        },
      },
    ],
  },
});
