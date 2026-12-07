/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { offlinePlugin } from './build/offline.ts';

export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1600 },
  plugins: [offlinePlugin()],
  test: { include: ['tests/**/*.test.ts'] },
});
