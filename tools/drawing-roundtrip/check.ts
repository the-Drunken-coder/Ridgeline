import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { starterReplayFamilies } from '../../tests/browser/catalog';
import { isDeepStrictEqual } from 'node:util';
import { createDrawingSession } from '../../src/drawing-session';
import { geographicDestination } from '../../src/coordinates';
import { shapeGeometry } from '../../src/drawing-shapes';
import type { DrawingChange, DrawingPosition, DrawingShape, MapFeature } from '../../src/index';
import { FeatureStore } from '../../src/features';

type Session = ReturnType<typeof createDrawingSession>;
type Rectangle = Extract<DrawingShape, { kind: 'rectangle' }>;

function consumer(input: string | MapFeature[] = []) {
  const store = new FeatureStore();
  const listeners = new Set<Parameters<Parameters<typeof createDrawingSession>[0]['on']>[1]>();
  const features: unknown = typeof input === 'string' ? JSON.parse(input) : input;
  assert.ok(Array.isArray(features));
  store.upsert(features);
  let request: DrawingChange | undefined;
  let owned = false;
  const editor = createDrawingSession({
    getFeature: id => store.get(id),
    getStyle: () => ({ color: '#32624c', lineWidth: 3 }),
    upsert: features => {
      const accepted = store.upsert(features);
      for (const listener of listeners) listener({ ids: accepted.map(feature => feature.id), removed: [] });
    },
    remove: ids => {
      const removed = store.remove(ids);
      for (const listener of listeners) listener({ ids: [], removed });
    },
    on: (_event, listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    acquireInteraction: () => {
      assert.equal(owned, false);
      owned = true;
      return () => { owned = false; };
    },
    reportCallbackError: cause => { throw cause; },
  }, {
    createFeature: () => ({ id: 'drawing-0', properties: { name: 'Drawing' } }),
    submit: change => {
      request = change;
      return { accepted: true };
    },
  });
  return {
    editor, get: () => store.get('drawing-0'), bytes: () => JSON.stringify(store.all()),
    takeRequest: () => { const value = request; request = undefined; return value; },
  };
}

function draft(editor: Session) {
  const state = editor.getState();
  assert.ok(state.draft);
  return state.draft;
}

type Family = {
  name: string;
  kind: DrawingShape['kind'];
  mode: 'draw' | 'import' | 'styled';
  holes?: true;
};
const families: readonly Family[] = starterReplayFamilies;

function rng(seed: number) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2 ** 32;
  };
}

function sample(family: Family, random: () => number, round: number, minimum: boolean, starterReplay: boolean) {
  const profile = round % 8;
  const generatedCenter: DrawingPosition = [
    profile === 0 ? -0 : profile === 1 ? 179.99999 : profile === 2 ? -179.99999 : profile === 3 ? 180 : random() * 340 - 170,
    profile === 0 ? 0 : profile === 2 ? -82 : profile === 3 ? 82 : random() * 110 - 55,
  ];
  const center: DrawingPosition = starterReplay ? [6.88, 45.925] : generatedCenter;
  const scale = profile === 4 ? 1 : profile === 5 ? 50_000 : 100 + random() * 1900;
  const at = (east: number, north: number) => geographicDestination(center, Math.hypot(east, north) * scale,
    Math.atan2(east, north) * 180 / Math.PI);
  const holes = [
    [at(-.6, -.4), at(-.3, -.4), at(-.3, -.1), at(-.6, -.1)],
    [at(.25, .2), at(.55, .2), at(.55, .5), at(.25, .5)],
  ];
  const vertices = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
  let shape: DrawingShape;
  switch (family.kind) {
    case 'point': shape = { kind: 'point', position: center }; break;
    case 'circle': shape = { kind: 'circle', center, radius: scale / 2 }; break;
    case 'rectangle':
      shape = { kind: 'rectangle', center, width: scale, height: scale * .7,
        bearing: profile === 0 ? (round % 16 ? 1e17 : 35) : random() * 720 - 360 };
      break;
    case 'polygon':
      shape = { kind: 'polygon', vertices: minimum ? vertices.slice(0, 3) : vertices,
        ...(family.holes ? { holes: (profile % 2 ? holes : holes.slice(0, 1)).map(hole => minimum ? hole.slice(0, 3) : hole) } : {}) };
      break;
    default:
      shape = { kind: family.kind, vertices: [center, at(1, .2), at(1.6, .5)].slice(0, minimum ? 2 : 3) };
  }
  return { shape, at, scale, profile, label: starterReplay ? 'Seeded replay' : undefined };
}
type Sample = ReturnType<typeof sample>;

async function acceptedDrawing(family: Family, shape: DrawingShape) {
  if (family.mode === 'draw') {
    assert.ok(shape.kind !== 'point');
    const live = consumer();
    const { editor } = live;
    editor.start(shape.kind);
    if ('vertices' in shape) {
      for (const vertex of shape.vertices) editor.addPoint(vertex);
      if (shape.kind === 'polygon') {
        editor.finishRing();
        for (const hole of shape.holes ?? []) addHole(editor, hole);
      }
    } else {
      editor.addPoint(shape.center);
      editor.setShape(shape);
    }
    assert.equal(await editor.finish(), true, editor.getState().message);
    assert.ok(live.takeRequest()?.after);
    return live;
  }
  // Model imported data already present when the starter initializes its saved map.
  const feature: MapFeature = { type: 'Feature', id: 'drawing-0', properties: { name: 'Drawing' },
    geometry: shapeGeometry(shape) };
  const live = consumer([feature]);
  if (family.mode === 'styled') {
    live.editor.edit(feature.id);
    live.editor.setStyle({ label: 'Styled point' });
    assert.equal(await live.editor.finish(), true, live.editor.getState().message);
    assert.equal(live.takeRequest()?.after?.drawing?.shape.kind, 'point');
  }
  return live;
}

function addHole(editor: Session, vertices: DrawingPosition[]) {
  editor.startHole();
  for (const position of vertices) editor.addPoint(position);
  editor.finishRing();
}

type Segments = ReturnType<Session['getSegments']>;

type Operation = {
  name: string;
  run: (editor: Session, sample: Sample, round: number, referenceSegments: Segments) => void;
};
const edit = (name: string, run: Operation['run']): Operation => ({ name, run });
const translate = edit('Translate', (editor, { at }) => editor.translate(at(0, 0), at(.1, .15)));
const changeAppearance = edit('Style / label', (editor, sample) => editor.setStyle(sample.label ? { label: sample.label } : {
  label: 'Edited', color: '#1a5722', fillColor: '#bb8820', lineWidth: 7, fillOpacity: .4, dashed: true,
}));
const remove = edit('Delete', () => {});
const history = edit('Undo / redo', (editor, sample, round, segments) => {
  const before = draft(editor);
  translate.run(editor, sample, round, segments);
  const changed = draft(editor);
  assert.ok(editor.getState().canUndo);
  editor.undo();
  assert.deepEqual(draft(editor), before);
  assert.ok(editor.getState().canRedo);
  editor.redo();
  assert.deepEqual(draft(editor), changed);
});

function vertexEdits(hole: boolean, polygon: boolean) {
  const label = (name: string) => hole ? `Hole ${name.toLowerCase()}` : name;
  const ringAt = (round: number) => hole ? testedHole(round) : 0;
  const vertices = (editor: Session, ring: number) => {
    const shape = draft(editor).shape;
    assert.ok('vertices' in shape);
    if (!ring) return shape.vertices;
    assert.ok(shape.kind === 'polygon');
    const holeVertices = shape.holes?.[ring - 1];
    assert.ok(holeVertices);
    return holeVertices;
  };
  const segment = (referenceSegments: Segments, round: number) => {
    const segments = referenceSegments.filter(segment => segment.ring === ringAt(round));
    assert.ok(segments.length);
    return segments[Math.floor(round / 4) % segments.length]!;
  };
  return [
    edit(label('Move vertex'), (editor, { at }, round) => {
      const ring = ringAt(round);
      const point = ring === 2 ? at(.2, .16) : ring === 1 ? at(-.65, -.45) : polygon ? at(-1.1, -1.1) : at(-.1, -.1);
      editor.moveVertex(0, point, ring);
    }),
    edit(label('Insert vertex'), (editor, { at }, round) => {
      const ring = ringAt(round);
      const closing = polygon && Math.floor(round / 4) % 2 === 0;
      const after = closing ? vertices(editor, ring).length - 1 : 0;
      const point = ring === 2 ? closing ? at(.2, .35) : at(.4, .16)
        : ring === 1 ? closing ? at(-.67, -.23) : at(-.45, -.45)
        : polygon ? closing ? at(-1.1, 0) : at(0, -1.1) : at(.45, .12);
      editor.insertVertex(after, point, ring);
    }),
    edit(label('Remove vertex'), (editor, _sample, round) => editor.removeVertex(polygon ? 2 : 1, ringAt(round))),
    edit(label('Segment length'), (editor, _sample, round, referenceSegments) => {
      const target = segment(referenceSegments, round);
      editor.setSegment(target, { length: target.length * (round % 5 ? 1.05 : .1) });
    }),
    edit(label('Segment bearing'), (editor, _sample, round, referenceSegments) => {
      const target = segment(referenceSegments, round);
      editor.setSegment(target, { bearing: target.bearing + (round % 5 ? 3 : 177) });
    }),
    edit(label('Segment length + bearing'), (editor, _sample, round, referenceSegments) => {
      const target = segment(referenceSegments, round);
      editor.setSegment(target, { length: target.length * 1.05, bearing: target.bearing + 3 });
    }),
  ];
}

function testedHole(round: number) {
  // Odd profiles have two holes. Exercise both addresses and their closing edges.
  return round % 4 === 3 ? 2 : 1;
}

function centeredEdits(kind: 'rectangle' | 'circle') {
  const names = kind === 'rectangle' ? ['Width', 'Height', 'Bearing'] : ['Radius'];
  return [
    edit('Move center', (editor, { at }) => editor.moveVertex(0, at(.2, -.1))),
    ...names.flatMap((name, i) => [
      edit(`Handle ${name.toLowerCase()}`, (editor, { at, profile }) => {
        // At longitude zero, due south with a negative-zero target exercises the atan2 seam.
        editor.moveVertex(i + 1, profile === 0 ? [-0, -.01] : at(.8, .35));
      }),
      edit(`Exact ${name.toLowerCase()}`, (editor, { scale }) => {
        const shape = draft(editor).shape;
        if (shape.kind === 'circle') editor.setShape({ ...shape, radius: scale * .75 });
        else if (shape.kind === 'rectangle') {
          if (i === 0) editor.setShape({ ...shape, width: scale * 1.2 });
          if (i === 1) editor.setShape({ ...shape, height: scale * .8 });
          if (i === 2) editor.setShape({ ...shape, bearing: 23 });
        } else assert.fail('Expected a centered shape');
      }),
    ]),
  ];
}

const removeUnfinishedHole = edit('Remove unfinished hole', (editor, { at }) => {
  const baseline = shapeGeometry(draft(editor).shape);
  editor.startHole();
  editor.addPoint(at(.28, -.6));
  const ring = draft(editor).placingRing;
  assert.ok(ring && draft(editor).placing);
  editor.removeHole(ring);
  assert.equal(draft(editor).placingRing, undefined);
  assert.equal(draft(editor).placing, false);
  assert.deepEqual(shapeGeometry(draft(editor).shape), baseline);
  editor.undo();
  assert.equal(draft(editor).placingRing, ring);
  assert.equal(draft(editor).placing, true);
  editor.redo();
  assert.equal(draft(editor).placingRing, undefined);
  assert.equal(draft(editor).placing, false);
  assert.deepEqual(shapeGeometry(draft(editor).shape), baseline);
});

const matrix = families.flatMap(family => {
  const extra: Operation[] = [];
  if (family.kind === 'point') extra.push(edit('Move position', (editor, { at }) => editor.moveVertex(0, at(.2, -.1))));
  else if (family.kind === 'circle' || family.kind === 'rectangle') extra.push(...centeredEdits(family.kind));
  else extra.push(...vertexEdits(false, family.kind === 'polygon'));
  if (family.kind !== 'circle' && family.kind !== 'rectangle') {
    extra.push(edit('Replace same kind', (editor, { at }) => {
      const shape = draft(editor).shape;
      if (shape.kind === 'point') editor.setShape({ ...shape, position: at(.2, -.1) });
      else if ('vertices' in shape) editor.setShape({
        ...shape, vertices: [shape.kind === 'polygon' ? at(-1.1, -1.1) : at(-.1, -.1), ...shape.vertices.slice(1)],
      });
      else assert.fail('Expected a point or vertex-based shape');
    }));
  }
  if (family.kind === 'arrow') extra.push(edit('Reverse', editor => editor.reverse()));
  if (family.kind === 'polygon') extra.push(edit('Add / finish hole', (editor, { at }) =>
    addHole(editor, [at(.28, -.6), at(.53, -.6), at(.4, -.35)])), removeUnfinishedHole);
  if (family.holes) extra.push(...vertexEdits(true, true), edit('Remove hole', (editor, _sample, round) => editor.removeHole(testedHole(round))));
  return [translate, changeAppearance, history, remove, ...extra].map(operation => ({ family, operation }));
});

function observation(editor: Session) {
  const state = editor.getState();
  const shape = state.draft?.shape;
  return { kind: shape?.kind, shape, style: state.draft?.style, segments: editor.getSegments(), measurements: state.measurements,
    validation: state.validation, phase: state.phase, message: state.message, canUndo: state.canUndo, canRedo: state.canRedo,
    geometry: shape && shapeGeometry(shape) };
}

async function compare(live: Awaited<ReturnType<typeof acceptedDrawing>>, operation: Operation, sample: Sample, round: number) {
  const restored = consumer(live.bytes());
  const liveBaseline = live.get(), restoredBaseline = restored.get();
  async function apply(branch: typeof live, beforeFeature: MapFeature, referenceSegments: Segments) {
    const { editor } = branch;
    const before = observation(editor);
    assert.equal(before.validation, undefined);
    operation.run(editor, sample, round, referenceSegments);
    const after = observation(editor);
    const accepted = await (operation === remove ? editor.delete() : editor.finish());
    const request = branch.takeRequest();
    const saved = branch.get();
    if (accepted) {
      assert.ok(request);
      assert.deepEqual(request.after, saved);
    } else {
      assert.deepEqual(saved, beforeFeature);
    }
    return { before, after, accepted, request, saved, result: editor.getState().message };
  }
  try {
    assert.ok(liveBaseline && restoredBaseline);
    // Compare the actual baseline geometry independently of the reopened draft.
    assert.deepEqual(normalizeZero(liveBaseline.geometry), normalizeZero(restoredBaseline.geometry));
    live.editor.edit('drawing-0');
    restored.editor.edit('drawing-0');
    const referenceSegments = live.editor.getSegments();
    return [await apply(live, liveBaseline, referenceSegments), await apply(restored, restoredBaseline, referenceSegments)] as const;
  } finally {
    for (const branch of [live, restored]) branch.editor.destroy();
  }
}

function normalizeZero(value: unknown): unknown {
  if (value === 0) return 0;
  if (Array.isArray(value)) return value.map(normalizeZero);
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, normalizeZero(field)]));
  return value;
}

function difference([live, restored]: Awaited<ReturnType<typeof compare>>) {
  if (isDeepStrictEqual(live, restored)) return 'exact';
  if (isDeepStrictEqual(normalizeZero(live), normalizeZero(restored))) return 'signed zero only';
  if (live.accepted !== restored.accepted) return 'acceptance';
  if (live.after.validation !== restored.after.validation || live.result !== restored.result) return 'validation';
  if (!isDeepStrictEqual(normalizeZero(live.request?.after?.geometry), normalizeZero(restored.request?.after?.geometry)))
    return 'submitted geometry';
  return 'editable parameters / draft';
}

const rectangleFamily = families.find(family => family.kind === 'rectangle')!;
const rectangleHandle = (index: number, target: DrawingPosition) =>
  edit('Rectangle handle', editor => editor.moveVertex(index, target));

const reproducers = [
  { name: 'Bearing across the signed-zero seam', bearing: 0, index: 3, latitude: -.01 },
  { name: 'Width geometry under a large finite bearing', bearing: 1e17, index: 1, latitude: -.01 },
  { name: 'Height geometry under a large finite bearing', bearing: 1e17, index: 2, latitude: -.01 },
  { name: 'Width acceptance at the minimum edge length', bearing: 1, index: 1, latitude: -2.5764998442408e-7 },
  { name: 'Width validation message at zero', bearing: 180, index: 1, latitude: -.01 },
  { name: 'Coincident bearing handle becomes an edit', bearing: 0, index: 3, latitude: -0, coincident: true },
  { name: 'Coincident bearing handle changes ring order', bearing: 35, index: 3, latitude: -0, coincident: true },
];

async function minimalCases(seed: number) {
  const results = [];
  for (const { name, bearing, index, latitude, coincident } of reproducers) {
    const shape: Rectangle = { kind: 'rectangle', center: coincident ? [0, -0] : [-0, 0], width: 100, height: 100, bearing };
    const target: DrawingPosition = [coincident ? 0 : -0, latitude];
    const operation = rectangleHandle(index, target);
    const input = { ...sample(rectangleFamily, rng(seed), 0, false, false), shape };
    const branches = await compare(await acceptedDrawing(rectangleFamily, shape), operation, input, 0);
    const control = { ...shape, center: [0, 0] satisfies DrawingPosition };
    const controlBranches = await compare(await acceptedDrawing(rectangleFamily, control), operation, { ...input, shape: control }, 0);
    assert.equal(difference(controlBranches), 'exact', 'Positive-zero control must agree');
    const positiveTarget = await compare(await acceptedDrawing(rectangleFamily, shape),
      rectangleHandle(index, [0, latitude + 0]), input, 0);
    assert.ok(['exact', 'signed zero only'].includes(difference(positiveTarget)),
      'Positive-zero target must remove the edit difference');
    const summary = branches.map(({ after, accepted, request }) => ({
      shape: after.shape, validation: after.validation, canUndo: after.canUndo, accepted, geometry: request?.after?.geometry,
    }));
    results.push({ name, shape, index, target,
      difference: difference(branches), live: summary[0], restored: summary[1] });
  }
  return results;
}

async function verifyBlockedEdits(seed: number) {
  const reports: { family: string; blocked: Record<string, string> }[] = [];
  for (const family of families) {
    const { shape, at } = sample(family, rng(seed), 1, false, false);
    const { editor } = await acceptedDrawing(family, shape);
    const blocked: Record<string, string> = {};
    try {
      editor.edit('drawing-0');
      function probe(name: string, operation: () => void) {
        const before = observation(editor);
        try {
          operation();
          assert.deepEqual(observation(editor), before);
          blocked[name] = 'no-op';
        } catch (cause) {
          if (!(cause instanceof Error) || cause.name === 'AssertionError') throw cause;
          blocked[name] = cause.message;
        }
        assert.deepEqual(observation(editor), before);
      }
      probe('Change shape kind', () => editor.setShape(shape.kind === 'point' ?
        { kind: 'circle', center: at(0, 0), radius: 100 } : { kind: 'point', position: at(0, 0) }));
      probe('Add a point to an already placed drawing', () => editor.addPoint(at(.2, .1)));
      if (shape.kind !== 'arrow') probe('Reverse', () => editor.reverse());
      if (shape.kind !== 'polygon') {
        probe('Start hole', () => editor.startHole());
        probe('Finish ring', () => editor.finishRing());
      }
      if (!family.holes) probe('Remove hole', () => editor.removeHole(1));
      if (!('vertices' in shape)) {
        probe('Insert vertex', () => editor.insertVertex(0, at(.2, .1)));
        probe('Remove vertex', () => editor.removeVertex(0));
        assert.deepEqual(editor.getSegments(), []);
        probe('Exact segment', () => editor.setSegment({ ring: 0, index: 0 }, { length: 100 }));
      }
      if (!family.holes) {
        probe('Hole move vertex', () => editor.moveVertex(0, at(.2, .1), 1));
        probe('Hole insert vertex', () => editor.insertVertex(0, at(.2, .1), 1));
        probe('Hole remove vertex', () => editor.removeVertex(0, 1));
        probe('Hole exact segment', () => editor.setSegment({ ring: 1, index: 0 }, { bearing: 90 }));
      }
    } finally {
      editor.destroy();
    }
    if (family.kind === 'point') {
      const fresh = consumer();
      try {
        assert.equal(fresh.editor.tools.some(tool => String(tool) === 'point'), false);
        assert.throws(() => Reflect.apply(fresh.editor.start, fresh.editor, ['point']), /available|supported|enabled/i);
        blocked['Create Point'] = 'No Point tool. edit(id) requires an existing Point.';
      } finally {
        fresh.editor.destroy();
      }
    }
    reports.push({ family: family.name, blocked });
  }
  return reports;
}

const seed = 0x54e9a08e;
const caseCount = 10_000;

function* seededCases() {
  const random = rng(seed);
  for (let index = 0; index < caseCount; index++) {
    const slot = index % matrix.length;
    const round = Math.floor(index / matrix.length);
    const { family, operation } = matrix[slot]!;
    const minimum = round % 7 === 6 && ['Move vertex', 'Style / label', 'Translate', 'Reverse', 'Delete', 'Undo / redo'].includes(operation.name) && !family.holes;
    const replay = round === 7 && operation === changeAppearance;
    yield { index, slot, round, replay, family, operation, input: sample(family, random, round, minimum, replay) };
  }
}

export async function starterReplay(familyName: string) {
  for (const entry of seededCases()) {
    if (!entry.replay || entry.family.name !== familyName) continue;
    const live = await acceptedDrawing(entry.family, entry.input.shape);
    const original = live.get();
    assert.ok(original);
    const [edited] = await compare(live, entry.operation, entry.input, entry.round);
    assert.ok(edited.accepted && edited.request?.after?.drawing && entry.input.label);
    return { index: entry.index, original, kind: entry.family.kind, label: entry.input.label,
      geometry: edited.request.after.geometry, shape: edited.request.after.drawing.shape };
  }
  throw new Error(`Missing seeded replay for ${familyName}`);
}

async function main() {
  const count = caseCount;
  const counts = matrix.map(({ family, operation }) => ({
    family: family.name, edit: operation.name, cases: 0, bothAccepted: 0, bothBlocked: 0,
    exact: 0, signedZeroOnly: 0, differences: 0, bothChangedAndAccepted: 0,
  }));
  const examples = new Map<string, unknown>();
  const minimal = await minimalCases(seed);
  const write = (report: unknown) => console.log(JSON.stringify(report,
    (_key, value: unknown) => Object.is(value, -0) ? '<negative zero>' : value, 2));
  const behavioralDifference = (value: string) => value !== 'exact' && value !== 'signed zero only';
  if (process.argv.includes('--minimal')) {
    write(minimal);
    if (minimal.some(result => behavioralDifference(result.difference))) process.exitCode = 1;
    return;
  }
  const blockers = await verifyBlockedEdits(seed);
  const replays = [];
  for (const { index, slot, round, replay, family, operation, input } of seededCases()) {
    const row = counts[slot]!;
    if (replay) replays.push({ index, family: family.name, edit: operation.name, shape: input.shape });
    try {
      const branches = await compare(await acceptedDrawing(family, input.shape), operation, input, round);
      const mismatch = difference(branches);
      row.cases++;
      if (branches.every(result => result.accepted && (
        operation === remove ? result.request?.kind === 'delete' && result.saved === undefined
        : operation === removeUnfinishedHole ? result.after.canUndo
        : !isDeepStrictEqual(
          normalizeZero([result.before.shape, result.before.style]),
          normalizeZero([result.after.shape, result.after.style]),
        ) && !isDeepStrictEqual(normalizeZero(result.request?.before), normalizeZero(result.request?.after))
      ))) row.bothChangedAndAccepted++;
      if (branches.every(result => result.accepted)) row.bothAccepted++;
      if (branches.every(result => !result.accepted)) row.bothBlocked++;
      if (mismatch === 'exact') row.exact++;
      else if (mismatch === 'signed zero only') row.signedZeroOnly++;
      else {
        row.differences++;
        const key = `${family.name} / ${operation.name} / ${mismatch}`;
        if (!examples.has(key)) examples.set(key, { case: index, key, input: input.shape, live: branches[0], restored: branches[1] });
      }
    } catch (cause) {
      throw new Error(`Seed ${seed}, case ${index}, ${family.name} / ${operation.name}`, { cause });
    }
  }
  const uncovered = counts.filter(row => row.bothChangedAndAccepted === 0)
    .map(({ family, edit }) => ({ family, edit }));
  const totals = counts.reduce((total, row) => ({
    exact: total.exact + row.exact, signedZeroOnly: total.signedZeroOnly + row.signedZeroOnly,
    differences: total.differences + row.differences,
    bothAccepted: total.bothAccepted + row.bothAccepted, bothBlocked: total.bothBlocked + row.bothBlocked,
  }), { exact: 0, signedZeroOnly: 0, differences: 0, bothAccepted: 0, bothBlocked: 0 });
  write({ seed, count, totals, counts, blockers, minimal, replays, uncovered, examples: [...examples.values()] });
  const targetedDifferences = minimal.filter(result => behavioralDifference(result.difference)).length;
  if (uncovered.length) {
    console.error(`No accepted change on both branches for: ${uncovered.map(cell => `${cell.family} / ${cell.edit}`).join(', ')}`);
    process.exitCode = 1;
  }
  if (totals.differences || targetedDifferences) {
    console.error(`Found ${totals.differences} edit differences in ${count} seeded cases and ${targetedDifferences} targeted reproducers.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void main();
