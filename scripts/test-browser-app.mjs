import { resolve } from 'node:path';
import { claimBrowserRun } from './browser-resources.mjs';

const root = resolve(import.meta.dirname, '..');
const app = process.argv[2];
let owner;
try {
  if (!['catalog', 'playground', 'controls'].includes(app)) throw new Error('Choose catalog, playground or controls.');
  owner = claimBrowserRun(root, app);
  const forwarded = process.argv.slice(3);
  if (forwarded[0] === '--') forwarded.shift();
  owner.run('pnpm', ['exec', 'playwright', 'test', '-c', app === 'controls' ? 'control-lab/playwright.config.ts' : `playwright.${app}.config.mjs`, ...forwarded], root, 1_800_000);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  owner?.finish(process.exitCode === 1);
}
