import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 3000,
    strictPort: true,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1400,
    // Single predictable bundle set so the ZIP hosts anywhere with relative paths.
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
