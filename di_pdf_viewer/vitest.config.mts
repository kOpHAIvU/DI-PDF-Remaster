import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, 'src'),
      '@vulh/dsys': path.resolve(import.meta.dirname, 'dsys/dist/index.js'),
    },
    // dsys/dist resolves React from dsys/node_modules otherwise, and two Reacts break hooks in component tests.
    dedupe: ['react', 'react-dom'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Run dsys's own dependencies (Radix…) through Vite too, so `dedupe` gives them the app's React.
    server: { deps: { inline: [/dsys\//] } },
  },
});
