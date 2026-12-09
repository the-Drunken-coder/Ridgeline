import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryAtPath, entryPath, orderEntries, searchEntries } from './entries';
import { parseEntry } from './parse-entry';

const document = `---
title: "Map: viewport"
group: Map & terrain
summary: Mount a map.
order: 1
covers:
  - createViewport
---
## What it does
Shows a **live** map.
## Uses
Inspect terrain.
## Adopt
\`\`\`ts
## Inside code
\`\`\`
## Options and contract
| Name | Value |
| --- | --- |
| Pitch | Degrees |
## Limits and constraints
Requires WebGL.
## Related
<!-- used-in:start -->
<!-- used-in:end -->
`;

test('a capability file supplies its index metadata and six rendered guide sections', () => {
  const entry = parseEntry('map-viewport', document);
  assert.equal(entry.title, 'Map: viewport');
  assert.deepEqual(entry.covers, ['createViewport']);
  assert.deepEqual(entry.sections.map(section => section.title), [
    'What it does', 'Uses', 'Adopt', 'Options and contract', 'Limits and constraints', 'Related',
  ]);
  assert.match(entry.sections[0]!.html, /<strong>live<\/strong>/);
  assert.match(entry.sections[2]!.html, /## Inside code/);
  assert.match(entry.sections[3]!.html, /<table>/);
});

test('combination entries have their own route and declare the capabilities they use', () => {
  const combination = document.replace(/group: Map & terrain\n/, '').replace(/order: 1\ncovers:\n  - createViewport/, 'uses: [map-viewport, camera-control]');
  const entry = parseEntry('combinations/track-unit', combination);
  assert.equal(entry.group, 'Combinations');
  assert.deepEqual(entry.uses, ['map-viewport', 'camera-control']);
  assert.deepEqual(entry.covers, []);
  assert.throws(() => parseEntry('example', document.replace('## Adopt', '## Related')), /example.md: unexpected section/);
});

test('the index orders by home group and author order, with combinations last', () => {
  const viewport = parseEntry('map-viewport', document);
  const entries = [viewport, { ...viewport, id: 'job', group: 'Combinations' as const }, { ...viewport, id: 'basemaps', order: 2 },
    { ...viewport, id: 'features', group: 'Data on the map' as const }];
  assert.deepEqual(orderEntries(entries.reverse()).map(entry => entry.id), ['map-viewport', 'basemaps', 'features', 'job']);
});

test('history routes round-trip and the root opens the first capability', () => {
  const viewport = parseEntry('map-viewport', document);
  const combination = { ...viewport, id: 'combinations/track-unit' };
  const entries = [viewport, combination];
  assert.equal(entryPath(combination), '/combinations/track-unit');
  assert.equal(entryAtPath(entries, '/combinations/track-unit/'), combination);
  assert.equal(entryAtPath(entries, '/map-viewport'), viewport);
  assert.equal(entryAtPath(entries, '/'), viewport);
  assert.equal(entryAtPath(entries, '/unknown'), undefined);
});

test('search ranks title matches first and finds words across group and summary', () => {
  const viewport = { ...parseEntry('map-viewport', document), title: 'Map viewport' };
  const controls = { ...viewport, title: 'Map controls', summary: 'Zoom the viewport.' };
  assert.deepEqual(searchEntries([controls, viewport], ' VIEWPort '), [viewport, controls]);
  assert.deepEqual(searchEntries([controls, viewport], 'terrain zoom'), [controls]);
  assert.deepEqual(searchEntries([controls, viewport], 'absent'), []);
});
