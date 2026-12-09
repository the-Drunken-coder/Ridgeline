import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkCapabilities, parseCatalog, readCatalog } from './capability-catalog.mjs';
import { readPublicNames } from './capability-surface.mjs';

const surface = fileURLToPath(new URL('./fixtures/capabilities/surface/', import.meta.url));

const names = readPublicNames(surface);

test('reads exported values, callable viewport members, events and option keys from the entry point', () => {
  assert.deepEqual([...names.keys()].sort(), [
    'InteractionOptions.selection', 'MapConfiguration.terrain', 'Viewport.destroy', 'Viewport.on',
    'attachEntities', 'createViewport', 'event:destroy',
  ]);
});

const fixtures = fileURLToPath(new URL('./fixtures/capabilities/', import.meta.url));
const check = fileURLToPath(new URL('./check-capabilities.mjs', import.meta.url));
const sync = fileURLToPath(new URL('./capabilities-sync.mjs', import.meta.url));

async function fixture(t, name) {
  const root = await mkdtemp(join(tmpdir(), 'ridgeline-capabilities-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await cp(surface, root, { recursive: true });
  await cp(join(fixtures, 'valid'), root, { recursive: true });
  if (name) await cp(join(fixtures, name), root, { recursive: true });
  return {
    root,
    run: (script = check) => spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', timeout: 10_000 }),
    read: file => readFile(join(root, file), 'utf8'),
  };
}

test('a new public name fails with the owning package file, rule and name', async t => {
  const files = await fixture(t, 'unclaimed');
  const result = files.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /src\/index\.ts: \[unclaimed\] mount\b/);
});

for (const [name, file, rule, detail] of [
  ['duplicate', 'new.md', 'duplicate', 'createViewport'],
  ['unknown', 'new.md', 'unknown-claim', 'removedOption'],
  ['contract', 'new.md', 'contract', 'Viewport.on'],
  ['missing-demo', 'new.md', 'demo', 'new.demo.ts'],
  ['group', 'map.md', 'group', 'group'],
  ['missing-section', 'map.md', 'sections', 'section'],
  ['section-order', 'map.md', 'sections', 'section'],
  ['unknown-use', 'combinations/select.md', 'unknown-use', 'combinations/select'],
  ['short-uses', 'combinations/select.md', 'uses', 'two distinct'],
  ['repeated-use', 'combinations/select.md', 'uses', 'two distinct'],
]) {
  test(`reports ${name} with the entry file and rule`, async t => {
    const { root } = await fixture(t, name);
    const errors = checkCapabilities(parseCatalog(await readCatalog(root)), names);
    assert.ok(errors.some(error => error.file === `docs/capabilities/${file}`
      && error.rule === rule && error.message.includes(detail)), JSON.stringify(errors));
  });
}

test('capability and combination filenames use lowercase kebab-case', async t => {
  const { root } = await fixture(t);
  const base = join(root, 'docs/capabilities');
  const invalid = ['BadId', 'two words', 'café', 'two.parts', 'combinations/double--dash'];
  for (const id of invalid) {
    const original = id.startsWith('combinations/') ? 'combinations/select' : 'map';
    await cp(join(base, original + '.md'), join(base, id + '.md'));
  }
  const errors = checkCapabilities(parseCatalog(await readCatalog(root)), names);
  assert.deepEqual(errors.filter(error => error.rule === 'id').map(error => error.file).sort(),
    invalid.map(id => 'docs/capabilities/' + id + '.md').sort());
});

test('a longer member path does not document the claimed public name', async t => {
  const files = await fixture(t);
  const file = 'docs/capabilities/map.md';
  const source = (await files.read(file)).replace('`Viewport.destroy`', '`Viewport.destroy.extra`');
  await writeFile(join(files.root, file), source);
  const errors = checkCapabilities(parseCatalog(await readCatalog(files.root)), names);
  assert.ok(errors.some(error => error.rule === 'contract' && error.message.includes('Viewport.destroy')));
});

test('a combination cannot repeat an id even when it has two distinct uses', async t => {
  const files = await fixture(t);
  const file = 'docs/capabilities/combinations/select.md';
  await writeFile(join(files.root, file), (await files.read(file)).replace('[map, select]', '[map, select, map]'));
  const errors = checkCapabilities(parseCatalog(await readCatalog(files.root)), names);
  assert.ok(errors.some(error => error.file === file && error.rule === 'uses'));
});

test('accepts complete coverage and current generated lists', async t => {
  const result = (await fixture(t)).run();
  assert.equal(result.status, 0, result.stderr);
});

for (const [name, file, rule] of [
  ['stale-readme', 'README.md', 'readme'],
  ['stale-used-in', 'docs/capabilities/map.md', 'used-in'],
]) {
  test(`detects and repairs ${name} without touching handwritten Markdown`, async t => {
    const files = await fixture(t, name);
    const stale = files.run();
    assert.equal(stale.status, 1);
    assert.ok(stale.stderr.includes(`${file}: [${rule}]`), stale.stderr);
    assert.equal(files.run(sync).status, 0);
    const expected = await readFile(join(fixtures, 'valid', file), 'utf8');
    assert.equal(await files.read(file), expected);
    assert.equal(files.run().status, 0);
    const again = files.run(sync);
    assert.equal(again.status, 0);
    assert.match(again.stdout, /Updated 0 files/);
    assert.equal(await files.read(file), expected);
  });
}

test('sync preserves the file when its markers straddle separate sections', async t => {
  const files = await fixture(t, 'misplaced-markers');
  const file = 'docs/capabilities/map.md';
  const before = await files.read(file);
  const result = files.run(sync);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(`${file}: [used-in]`), result.stderr);
  assert.equal(await files.read(file), before);
});
