import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Relative asset paths, so the same build runs at a domain's root and under /cuemark/ on GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { rolldownOptions: { input: { main: 'index.html', callback: 'callback.html' } } },
  test: { include: ['src/**/*.test.ts'] },
});
