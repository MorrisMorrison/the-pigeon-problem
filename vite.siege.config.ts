import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Second page, built after the first one: a single file holds only one page. */
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: 'siege.html' } },
});
