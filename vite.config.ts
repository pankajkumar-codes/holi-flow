/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { offlinePlugin } from './build/offline.ts';
import { sitePlugin } from './build/site.ts';

export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1600 },
  plugins: [sitePlugin(), offlinePlugin()],
  test: { include: ['tests/**/*.test.ts'] },
});
