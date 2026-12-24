import { defineConfig } from 'vite';

export default defineConfig({
  build: { target: 'es2023' },
  // Set DISABLE_HMR=true to stop the page reloading while files are being edited by a tool.
  server: process.env.DISABLE_HMR === 'true' ? { hmr: false, watch: null } : {},
});
