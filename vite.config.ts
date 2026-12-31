import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  // Files, not data: URLs, which the content security policy blocks.
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
