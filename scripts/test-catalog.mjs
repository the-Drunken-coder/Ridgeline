import { resolve } from 'node:path';
import { claimBrowserRun } from './browser-resources.mjs';

const root = resolve(import.meta.dirname, '..');
let owner;
try {
  owner = claimBrowserRun(root, 'catalog');
  const forwarded = process.argv.slice(2);
  if (forwarded[0] === '--') forwarded.shift();
  owner.run('pnpm', ['exec', 'playwright', 'test', '-c', 'playwright.catalog.config.mjs', ...forwarded], root, 1_800_000);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  owner?.finish(process.exitCode === 1);
}
