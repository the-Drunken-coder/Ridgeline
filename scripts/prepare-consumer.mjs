import { mkdir, copyFile, writeFile, readFile, cp } from 'node:fs/promises';

// This separate Vite application deliberately has no alias to Ridgeline's source.
const directory = '.artifacts/consumer';
await mkdir(directory, { recursive: true });
await cp('tests/fixtures/noto-sans', `${directory}/fixtures/noto-sans`, { recursive: true });
await cp('tests/browser', `${directory}/browser`, { recursive: true });
await copyFile('tests/browser/index.html', `${directory}/index.html`);
await cp('examples/starter', `${directory}/starter`, { recursive: true, filter: source => !source.includes('node_modules') && !source.includes('/dist') && !source.endsWith('pnpm-lock.yaml') });
// The replay entry seeds the same starter before it creates its storage adapter.
await copyFile('tests/fixtures/starter-replay.mjs', `${directory}/starter/replay.mjs`);
const starterHtml = await readFile(`${directory}/starter/index.html`, 'utf8');
await writeFile(`${directory}/starter/replay.html`, starterHtml.replace('./main.ts', './replay.mjs'));
// Recreate the documented relative archive path while keeping the starter's own
// package, TypeScript, and Vite configuration unchanged in a fresh installation.
await cp('examples/starter', `${directory}/standalone/examples/starter`, { recursive: true, filter: source => !source.includes('node_modules') && !source.includes('/dist') && !source.endsWith('pnpm-lock.yaml') });
await mkdir(`${directory}/standalone/.artifacts`, { recursive: true });
await copyFile('.artifacts/ridgeline-map-0.1.0.tgz', `${directory}/standalone/.artifacts/ridgeline-map-0.1.0.tgz`);
// The focused GPU test compiles the production GLSL function directly.
await copyFile('src/gpu-camera-shaders.ts', `${directory}/browser/gpu-camera-shaders.ts`);
await writeFile(`${directory}/browser/gpu-vote.ts`, (await readFile('tests/browser/gpu-vote.ts', 'utf8')).replace('../../src/gpu-camera-shaders', './gpu-camera-shaders'));
await writeFile(`${directory}/package.json`, JSON.stringify({
  private: true, type: 'module',
  scripts: { build: 'tsc --noEmit && vite build', dev: 'vite --host 127.0.0.1 --port 5174' },
  dependencies: { '@ridgeline/map': 'file:../ridgeline-map-0.1.0.tgz', 'maplibre-gl': '6.11.0' },
  devDependencies: { vite: '8.3.0', typescript: '7.0.2' },
}, null, 2));
await writeFile(`${directory}/tsconfig.json`, JSON.stringify({ compilerOptions: {
  target: 'ES2022', lib: ['ES2022','DOM','DOM.Iterable'], module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true, types: ['vite/client'],
}, include: ['browser/**/*.ts', 'starter/*.ts'] }, null, 2));
await writeFile(`${directory}/vite.config.ts`, `import { defineConfig } from 'vite';\nexport default defineConfig({ build: { rollupOptions: { input: ['index.html', 'starter/index.html', 'starter/replay.html'] } } });\n`);
await writeFile(`${directory}/pnpm-workspace.yaml`, 'allowBuilds:\n  esbuild: true\n');
console.log(`Prepared ${directory}. Install dependencies, build, then open its dev server to run the checks.`);
