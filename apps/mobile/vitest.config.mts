import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Covers the training logic, which has no native imports.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'] },
});
