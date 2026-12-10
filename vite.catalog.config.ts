import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { parseEntry } from './catalog/parse-entry.ts';

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const capabilities = path('./docs/capabilities/');

export default defineConfig({
  root: 'catalog',
  publicDir: '../assets',
  resolve: { alias: {
    'ridgeline-map/style.css': path('./src/style.css'),
    'ridgeline-map/entities': path('./src/attach-entities.ts'),
    'ridgeline-map': path('./src/index.ts'),
  } },
  plugins: [{
    name: 'capability-markdown',
    enforce: 'pre',
    async load(id) {
      const [file, query] = id.split('?');
      if (!file?.endsWith('.md') || !new URLSearchParams(query).has('catalog-entry')) return;
      this.addWatchFile(file);
      const entry = parseEntry(relative(capabilities, file).replaceAll('\\', '/').slice(0, -3), await readFile(file, 'utf8'));
      return `export default ${JSON.stringify(entry)}`;
    },
  }],
  build: { outDir: '../catalog-dist', emptyOutDir: true },
});
