import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import basicSsl from '@vitejs/plugin-basic-ssl';

// twitch hosted test and review load the extension from the zip root, so
// every asset path must be relative (base './'). `--mode twitch` serves over
// https on 8080 to match the console's default testing base uri.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'twitch' ? [basicSsl()] : [],
  server: {
    port: mode === 'twitch' ? 8080 : 5173,
    strictPort: true,
    // there is no index.html, so "/" is a 404; open the demo page directly
    open: mode === 'twitch' ? false : '/demo.html',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // twitch reviewers read the shipped code; keep it legible
    minify: false,
    rollupOptions: {
      input: {
        panel: resolve(import.meta.dirname, 'panel.html'),
        config: resolve(import.meta.dirname, 'config.html'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
}));
