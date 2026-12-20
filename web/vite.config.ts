import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/Unmapped/',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      // mystery.html: the mystery-country prototype, served next to the game for trying out
      input: { main: 'index.html', mystery: 'mystery.html' },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/game/**/*.ts', 'src/state/**/*.ts'], reporter: ['text-summary', 'lcov'] },
  },
});
