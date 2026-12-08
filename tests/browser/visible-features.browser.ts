import { createViewport, DEFAULT_ENTITY_MODELS } from 'ridgeline-map';
import type { Properties, ViewportEvents } from 'ridgeline-map';
import type { BrowserCaseModule } from './context';
import { check, point, style, until } from './helpers';
import { createEntityViewport } from './entity-viewport';
import { axisModelGlb } from './model-placement-fixtures';

type VisibleChange = ViewportEvents<Properties>['visiblechange'];

function expectChanges(actual: VisibleChange[], expected: VisibleChange[]) {
  check(JSON.stringify(actual) === JSON.stringify(expected), `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

async function frames(count = 8) {
  for (let frame = 0; frame < count; frame++) {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  }
}

export const visibleFeatureCases = {
  'Visible features are available on demand across all groups': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 } }));
    const overlays = viewport.addGroup('overlays', { interactive: false });
    await viewport.ready;
    viewport.upsert([point('station'), point('offscreen', 40)]);
    overlays.upsert([{
      type: 'Feature', id: 'route', properties: {},
      geometry: { type: 'LineString', coordinates: [[-10, 0.1], [10, 0.1]] },
    }]);
    await until(() => viewport.getVisibleFeatures().length === 2, 'point and crossing line');
    check(JSON.stringify(viewport.getVisibleFeatures()) === '["route","station"]', 'Visible feature IDs should be sorted and include non-interactive groups');
  },
  'Visible features exclude hidden paint and the far side of the globe': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 0 },
      style: feature => feature.id === 'hidden' ? { circleVisible: false, pickRadius: 20 } :
        feature.id === 'transparent' ? { color: 'transparent' } : {},
    }));
    viewport.upsert([point('near'), point('far', 179), point('hidden'), {
      type: 'Feature', id: 'transparent', properties: {},
      geometry: { type: 'LineString', coordinates: [[-5, 0], [5, 0]] },
    }, {
      type: 'Feature', id: 'rim-route', properties: {},
      geometry: { type: 'LineString', coordinates: [[-6, 65], [6, 65]] },
    }, {
      type: 'Feature', id: 'far-route', properties: {},
      geometry: { type: 'LineString', coordinates: [[165, 0], [175, 0]] },
    }]);
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('far'), 'far point visible on the flat map');
    check(JSON.stringify(viewport.getVisibleFeatures()) === '["far","far-route","near","rim-route"]', 'Hidden markers and transparent lines should stay out of the visible set');
    viewport.configure({ projection: 'globe' });
    await until(() => JSON.stringify(viewport.getVisibleFeatures()) === '["near","rim-route"]', 'near-side point and route on the globe');
    await frames();
    check(JSON.stringify(viewport.getVisibleFeatures()) === '["near","rim-route"]', 'Only the near-side point and route should remain');
  },
  'Visible features report camera and data transitions only when the set changes': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      features: [point('station')],
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('station'), 'station loaded before panning');
    viewport.setCamera({ center: [-2, 0] });
    await until(() => viewport.getVisibleFeatures().length === 0, 'station starts outside the view');

    const changes: VisibleChange[] = [];
    const moving: boolean[] = [];
    viewport.on('visiblechange', change => { changes.push(change); moving.push(viewport.map.isMoving()); });
    viewport.setCamera({ center: [0, 0] }, { duration: 1600 });
    await until(() => changes.length > 0, 'station enters on a live pan');
    check(moving[0], 'The entrance should be reported before the camera finishes moving');
    expectChanges(changes, [{ ids: ['station'], entered: ['station'], left: [] }]);
    await until(() => !viewport.map.isMoving(), 'pan settles');
    viewport.setCamera({ center: [20, 0] });
    viewport.setCamera({ center: [.1, 0] });
    await frames();
    check(viewport.getVisibleFeatures()[0] === 'station', 'The short pan should keep the station in view');
    check(changes.length === 1, 'An unchanged visible set should emit no event');

    viewport.setCamera({ center: [2, 0] });
    await until(() => changes.length > 1, 'station leaves on a pan');
    viewport.upsert([point('station', 2)]);
    await until(() => changes.length > 2, 'live data moves the station into view');
    viewport.remove(['station']);
    check(viewport.getVisibleFeatures().length === 0, 'Accepted removal should immediately leave the visible set');
    await until(() => changes.length > 3, 'removal emits a departure');
    await frames();
    expectChanges(changes, [
      { ids: ['station'], entered: ['station'], left: [] },
      { ids: [], entered: [], left: ['station'] },
      { ids: ['station'], entered: ['station'], left: [] },
      { ids: [], entered: [], left: ['station'] },
    ]);
  },
  'Visible features follow resize, projection and basemap changes': async ({ container, own }) => {
    container.style.width = '400px';
    let hideStation = false;
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 0 },
      features: [point('station'), point('edge', 179)],
      style: feature => ({ circleVisible: feature.id !== 'station' || !hideStation }),
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures()[0] === 'station', 'station in the narrow viewport');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    container.style.width = '640px';
    await until(() => changes.length > 0, 'resize reveals the edge point');
    container.style.width = '620px';
    await frames();
    check(changes.length === 1, 'A resize with the same visible set should emit no event');
    viewport.configure({ projection: 'globe' });
    await until(() => changes.length > 1, 'globe projection hides the edge point');
    viewport.configure({ projection: 'flat' });
    await until(() => changes.length > 2, 'flat projection reveals the edge point');

    viewport.configure({ basemap: style('#cccccc') });
    await until(() => viewport.getVisibleFeatures().length === 2, 'the replacement basemap displays both points');
    await frames();
    expectChanges(changes, [
      { ids: ['edge', 'station'], entered: ['edge'], left: [] },
      { ids: ['station'], entered: [], left: ['edge'] },
      { ids: ['edge', 'station'], entered: ['edge'], left: [] },
    ]);
    hideStation = true;
    viewport.configure({ basemap: style('#dddddd') });
    await until(() => changes.length > 3, 'basemap rebuild resolves the new style');
    await frames();
    expectChanges(changes, [
      { ids: ['edge', 'station'], entered: ['edge'], left: [] },
      { ids: ['station'], entered: [], left: ['edge'] },
      { ids: ['edge', 'station'], entered: ['edge'], left: [] },
      { ids: ['edge'], entered: [], left: ['station'] },
    ]);
  },
  'Visible features stop tracking after the last subscriber leaves': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      features: [point('station')],
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('station'), 'station initially in view');
    // Count work at the public renderer boundary, independently of event delivery.
    const query = viewport.map.queryRenderedFeatures;
    let queries = 0;
    viewport.map.queryRenderedFeatures = (...args) => { queries++; return query.apply(viewport.map, args); };
    try {
      viewport.setCamera({ center: [.1, 0] });
      await frames();
      check(queries === 0, 'Rendering before the first subscriber should perform no visibility queries');
      const changes: VisibleChange[] = [];
      const unsubscribe = viewport.on('visiblechange', change => changes.push(change));
      const unsubscribeOther = viewport.on('visiblechange', () => {});
      unsubscribeOther();
      const beforePan = queries;
      viewport.setCamera({ center: [2, 0] });
      await until(() => changes.length > 0, 'remaining subscriber still receives updates');
      check(queries > beforePan, 'An active subscriber should perform visibility queries during rendering');
      unsubscribe();
      const afterUnsubscribe = queries;
      viewport.setCamera({ center: [0, 0] });
      await frames();
      check(queries === afterUnsubscribe, 'Rendering after the last subscriber should perform no visibility queries');
      expectChanges(changes, [{ ids: [], entered: [], left: ['station'] }]);
      check(viewport.getVisibleFeatures()[0] === 'station' && queries > afterUnsubscribe, 'The getter should still compute on demand');
    } finally { viewport.map.queryRenderedFeatures = query; }
  },
  'Visible features use the displayed altitude and models': async ({ container, own }) => {
    const viewport = own(createEntityViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 15, pitch: 55 },
      elevationSampler: { sample: () => 0 }, entityModels: { ...DEFAULT_ENTITY_MODELS, switchDistanceMeters: 1e7 },
      style: feature => ({ circleVisible: feature.id !== 'model' }),
    }));
    await viewport.ready;
    await viewport.registerModel('asset', { bytes: axisModelGlb() });
    viewport.upsert([
      { ...point('air'), entity: { altitude: { meters: 100, reference: 'sea-level' } } },
      { ...point('model'), entity: { heading: 0, model: { id: 'asset' } } },
    ]);
    await until(() => viewport.getVisibleFeatures().length === 2, 'model without fallback artwork and low entity are both visible');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.upsert([{ ...point('air'), entity: { altitude: { meters: 2000, reference: 'sea-level' } } }]);
    await until(() => changes.length > 0, 'higher altitude moves the entity out of view');
    await frames();
    expectChanges(changes, [{ ids: ['model'], entered: [], left: ['air'] }]);
  },
} satisfies BrowserCaseModule;
