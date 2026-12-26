import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Pure-logic tests only (retention / progression / food) — node is enough.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
