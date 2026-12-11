import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    // Unminified ESM + .d.ts come from `tsc`; Vite adds a minified CDN bundle.
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: 'src/terminal-text.ts',
      formats: ['es'],
      fileName: () => 'terminal-text.min.js',
    },
    // Vite leaves whitespace in ES-format libraries; this bundle is for <script> tags, so minify fully.
    rolldownOptions: { output: { minify: true } },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
  },
});
