import assert from 'node:assert/strict';
import test from 'node:test';
import { dashExpression, featureStyle, fontExpression } from '../src/feature-style';
import { NativeDisplayBook } from '../src/native-presentation';
import type { NativeRecord } from '../src/native-presentation';
import type { MapFeature, Properties } from '../src/types';

function assertLiterals(book: NativeDisplayBook<Properties>, records: NativeRecord<Properties>[]) {
  const expected = records.map(record => record.style);
  assert.deepEqual(dashExpression(book.styles()), dashExpression(expected));
  assert.deepEqual(fontExpression(book.styles()), fontExpression(expected));
}

test('staged variants survive newer staging and retire only on their own commit or full replacement', () => {
  const book = new NativeDisplayBook<Properties>();
  const record = (id: string, revision: number): NativeRecord<Properties> => ({
    feature: { type: 'Feature', id, properties: { revision }, geometry: { type: 'Point', coordinates: [0, 0] } },
    style: featureStyle({ dashArray: [revision, 1], labelStyle: { font: [`Revision ${revision}`] } }),
  });
  const a10 = record('a', 10), b20 = record('b', 20);
  const a11 = record('a', 11), a12 = record('a', 12), b21 = record('b', 21), b22 = record('b', 22);
  book.replace([a10, b20]);
  for (const staged of [a11, a12, b21, b22, a11]) book.stage(staged);
  assertLiterals(book, [a10, b20, a11, a12, b21, b22]);
  assert.equal(book.get('a'), a10);
  assert.equal(book.get('b'), b20);

  book.commit('a', a12);
  assert.equal(book.get('a'), a12);
  assertLiterals(book, [a12, b20, b21, b22]);
  book.commit('b', null);
  assert.equal(book.get('b'), undefined);
  assert.deepEqual([...book.styles()], [a12.style]);

  for (const staged of [a11, a12, b21, b22]) book.stage(staged);
  const replacement = record('a', 30);
  book.replace([replacement]);
  assert.equal(book.get('a'), replacement);
  assert.equal(book.get('b'), undefined);
  assert.deepEqual([...book.styles()], [replacement.style]);
});

test('staging retains independent literal values without multiplying font and dash combinations', () => {
  const book = new NativeDisplayBook<Properties>();
  const feature: MapFeature = { type: 'Feature', id: 'a', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } };
  const installed = { feature, style: featureStyle({}) };
  book.replace([installed]);
  const variants: NativeRecord<Properties>[] = [];
  for (let dash = 1; dash <= 3; dash++) for (let font = 1; font <= 3; font++) {
    const record = { feature, style: featureStyle({ dashArray: [dash, 1], labelStyle: { font: [`Font ${font}`] }, label: 'Uncommitted' }) };
    variants.push(record);
    book.stage(record);
  }
  assert.equal([...book.styles()].length, 7);
  assertLiterals(book, [installed, ...variants]);
  assert.equal(book.get('a'), installed);
  book.commit('a', null);
  assert.deepEqual([...book.styles()], []);
});

test('marker withdrawal retains displayed data and style until source confirmation or reintroduction', () => {
  const book = new NativeDisplayBook<Properties>();
  const feature: MapFeature = { type: 'Feature', id: 'entity', properties: { name: 'Retained' }, geometry: { type: 'Point', coordinates: [0, 0] } };
  const record: NativeRecord<Properties> = {
    feature, style: featureStyle({ color: '#ff0000' }), markerKey: 'installed',
    labelOffset: [Number.MIN_VALUE, 1.25],
  };
  book.replace([record]);
  const staged: NativeRecord<Properties> = {
    ...record, style: featureStyle({ color: '#0000ff' }), markerKey: 'staged',
    labelOffset: [1.5, Number.MIN_VALUE],
  };
  book.stage(staged);
  book.withdrawMarker(feature.id);
  book.withdrawMarker(feature.id);
  assert.equal(book.get(feature.id)?.markerKey, undefined);
  assert.equal(book.get(feature.id)?.feature, feature);
  assert.equal(book.get(feature.id)?.style, record.style);
  assert.deepEqual([...book.labelOffsets()], [record.labelOffset, staged.labelOffset]);
  assert.deepEqual([...book.styles()], [record.style, { labelStyle: { offset: staged.labelOffset } }]);
  book.commit(feature.id, staged);
  assert.equal(book.get(feature.id), staged);
  assert.equal(book.get(feature.id)?.markerKey, 'staged');
  assert.deepEqual([...book.styles()], [staged.style]);
  book.withdrawMarker(feature.id);
  book.commit(feature.id, null);
  assert.equal(book.get(feature.id), undefined);
  assert.deepEqual([...book.styles()], []);
});

test('arrow membership follows installed records through replacement, removal and restoration', () => {
  const book = new NativeDisplayBook<Properties>();
  const feature: MapFeature = { type: 'Feature', id: 'a', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [1, 0]] },
    drawing: { version: 1, shape: { kind: 'arrow', vertices: [[0, 0], [1, 0]] },
      style: { color: '#ff0000', fillColor: '#ff0000', lineWidth: 3, fillOpacity: 0, dashed: false, label: '' } } };
  const arrow: NativeRecord<Properties> = { feature, style: featureStyle({ color: '#ff0000' }) };
  const line: NativeRecord<Properties> = { feature: { ...feature, drawing: undefined }, style: featureStyle({ color: '#0000ff' }) };
  const second: NativeRecord<Properties> = { ...arrow, feature: { ...feature, id: 'b' } };
  book.stage(arrow);
  assert.deepEqual(book.arrows(), []);
  book.commit('a', arrow);
  assert.deepEqual(book.arrows(), [feature]);
  book.stage(line);
  assert.deepEqual(book.arrows(), [feature]);
  book.commit('a', line);
  assert.deepEqual(book.arrows(), []);
  book.commit('b', second);
  book.commit('a', arrow);
  assert.deepEqual(book.arrows(), [second.feature, feature]);
  book.commit('b', { ...second, feature: { ...second.feature, drawing: undefined } });
  book.commit('b', second);
  assert.deepEqual(book.arrows(), [feature, second.feature]);
  book.replace([arrow]);
  assert.deepEqual(book.arrows(), [feature]);
  book.commit('a', null);
  assert.deepEqual(book.arrows(), []);
  book.stage(line);
  book.replace([]);
  assert.deepEqual([...book.styles()], []);
});
