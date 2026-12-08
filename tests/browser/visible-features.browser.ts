import { attachDrawing, createViewport, DEFAULT_ENTITY_MODELS, DEFAULT_ENTITY_VISIBILITY, RidgelineError } from 'ridgeline-map';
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

const opaqueIcon = new ImageData(new Uint8ClampedArray(8 * 8 * 4).fill(255), 8, 8);

export const visibleFeatureCases = {
  'Visible features report renderer failures and can start tracking after recovery': async ({ container, own }) => {
    const diagnostics: RidgelineError[] = [];
    const viewport = own(createViewport({ container, basemap: style(), logger: () => {},
      onError: error => diagnostics.push(error) }));
    await viewport.ready;
    const cause = new Error('Renderer query failed');
    const query = viewport.map.queryRenderedFeatures;
    viewport.map.queryRenderedFeatures = () => { throw cause; };
    try {
      for (const read of [() => viewport.getVisibleFeatures(), () => viewport.on('visiblechange', () => {})]) {
        let failure: unknown;
        try { read(); } catch (error) { failure = error; }
        check(failure instanceof RidgelineError && failure.code === 'ASSET_FAILED' && failure.cause === cause,
          'Visibility queries should preserve the renderer cause in a RidgelineError');
        check(diagnostics.at(-1) === failure, 'Visibility query failures should reach diagnostics');
      }
    } finally { viewport.map.queryRenderedFeatures = query; }
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.setCamera({ center: [0, 0] });
    viewport.upsert([point('station')]);
    await until(() => changes.length > 0, 'tracking starts after the renderer recovers');
    expectChanges(changes, [{ ids: ['station'], entered: ['station'], left: [] }]);
  },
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
  'Visible features follow the globe across the antimeridian': async ({ container, own }) => {
    const route = (id: string, longitude: number) => ({
      type: 'Feature' as const, id, properties: {},
      geometry: { type: 'LineString' as const, coordinates: [[longitude - 2, 0], [longitude + 2, 0]] },
    });
    const viewport = own(createViewport({ container, basemap: style(), projection: 'globe',
      camera: { center: [170, 0], zoom: 0 }, features: [route('near', 170), route('far', 0)] }));
    await viewport.ready;
    await until(() => viewport.map.loaded(), 'globe and route tiles loaded');
    check(viewport.getVisibleFeatures().join() === 'near', `Expected only the near-side route, got ${viewport.getVisibleFeatures()}`);
  },
  'Visible features retain a station behind a terrain ridge': async ({ container, own }) => {
    const dem = document.createElement('canvas');
    dem.width = dem.height = 256;
    const ctx = dem.getContext('2d')!;
    ctx.fillStyle = 'rgb(100,0,0)'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgb(240,0,0)'; ctx.fillRect(0, 112, 256, 16);
    const latitude = (pixel: number) => Math.atan(Math.sinh(Math.PI *
      (1 - 2 * (128 + pixel / 256) / 256))) * 180 / Math.PI;
    const behind: [number, number] = [0.04, latitude(90)];
    const ridge: [number, number] = [0.04, latitude(120)];
    const viewport = own(createViewport({ container, basemap: style(),
      elevation: { tiles: [dem.toDataURL()], encoding: 'custom', redFactor: 100, greenFactor: 0,
        blueFactor: 0, baseShift: 10000, minzoom: 8, maxzoom: 8 },
      camera: { center: [0.04, latitude(155)], zoom: 10, pitch: 75 },
      features: [{ ...point('station'), geometry: { type: 'Point', coordinates: behind } }],
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('station'), 'station in view with terrain off');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.configure({ terrain: true });
    await until(() => Math.abs((viewport.map.queryTerrainElevation(ridge) ?? NaN) - 14000) < 1 &&
      Math.abs(viewport.map.queryTerrainElevation(behind) ?? NaN) < 1, 'foreground ridge and station terrain loaded');
    await frames();
    const screen = viewport.map.project(behind);
    check(Math.abs(screen.x - 320) < 1 && screen.y > 0 && screen.y < 360, 'The station still projects inside the canvas');
    check(viewport.getVisibleFeatures().join() === 'station', 'Terrain occlusion should not hide the station from the list');
    expectChanges(changes, []);
  },
  'Visible features follow resolved icon opacity through selection': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      style: () => ({ icon: 'marker', circleVisible: false, selected: { iconOpacity: 0 } }),
    }));
    viewport.registerIcon('marker', { image: opaqueIcon });
    viewport.upsert([point('station')]);
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('station'), 'unselected icon placed');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.setSelection(['station']);
    await frames();
    check(viewport.getVisibleFeatures().length === 0, 'A fully transparent selected icon should be absent');
    expectChanges(changes, [{ ids: [], entered: [], left: ['station'] }]);
    viewport.setSelection([]);
    await until(() => changes.length === 2, 'visible icon restored when deselected');
    expectChanges(changes, [
      { ids: [], entered: [], left: ['station'] },
      { ids: ['station'], entered: ['station'], left: [] },
    ]);
  },
  'Visible features retain a stationary icon through a background replacement': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      style: () => ({ icon: 'marker', circleVisible: false }),
    }));
    viewport.registerIcon('marker', { image: opaqueIcon });
    viewport.upsert([point('station')]);
    await viewport.ready;
    await viewport.map.once('idle');
    await until(() => viewport.getVisibleFeatures().includes('station'), 'icon placed on the original basemap');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    const settled = viewport.map.once('idle');
    viewport.configure({ basemap: style('#cccccc') });
    await settled;
    await frames();
    check(viewport.getVisibleFeatures().join() === 'station', 'The stationary icon should be visible on the replacement basemap');
    expectChanges(changes, []);
  },
  'Visible features use icon artwork bounds at the canvas edge': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      style: () => ({ icon: 'marker', circleVisible: false }),
    }));
    viewport.registerIcon('marker', { image: opaqueIcon });
    await viewport.ready;
    const edge = viewport.map.unproject([642, 180]);
    viewport.upsert([point('station', edge.lng)]);
    await until(() => viewport.getVisibleFeatures().includes('station'), 'two pixels of the icon are inside the canvas');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.setCamera({ center: viewport.map.unproject([317, 180]).toArray() });
    await frames();
    check(viewport.getVisibleFeatures().length === 0, 'Collision padding alone should not count at x=645');
    expectChanges(changes, [{ ids: [], entered: [], left: ['station'] }]);
  },
  'Visible features follow the displayed geometry of an edited feature': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 },
      features: [{ type: 'Feature', id: 'route', properties: {},
        geometry: { type: 'LineString', coordinates: [[-.2, 0], [.2, 0]] } }],
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('route'), 'saved route visible before editing');
    const drawing = attachDrawing(viewport, { createFeature: () => ({ id: 'new', properties: {} }), submit: () => ({ accepted: true }) });
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    drawing.edit('route');
    await viewport.map.once('idle');
    await frames();
    check(viewport.getVisibleFeatures().join() === 'route', 'The displayed draft should keep the edited route visible');
    expectChanges(changes, []);
    drawing.setShape({ kind: 'line', vertices: [[3, 0], [4, 0]] });
    await until(() => changes.length > 0, 'the edited geometry leaves the screen');
    check(viewport.getVisibleFeatures().length === 0, 'The saved geometry should not keep the off-screen draft visible');
    drawing.cancel();
    await until(() => changes.length > 1, 'the saved geometry returns when editing is cancelled');
    expectChanges(changes, [
      { ids: [], entered: [], left: ['route'] },
      { ids: ['route'], entered: ['route'], left: [] },
    ]);
    drawing.destroy();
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
    viewport.setCamera({ center: [.1, 0] }, { duration: 500 });
    check(viewport.map.isMoving(), 'The short pan should run across frames');
    await until(() => !viewport.map.isMoving(), 'short pan settles');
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
    check(changes.length === 3, 'A basemap replacement with the same visible set should emit no event');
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
    const diagnostics: RidgelineError[] = [];
    const viewport = own(createViewport({ container, basemap: style(), projection: 'globe', camera: { center: [0, 0], zoom: 0 },
      features: [point('station')],
      logger: () => {},
      onError: error => diagnostics.push(error),
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('station'), 'station initially in view');
    const canvas = viewport.map.getCanvas;
    const failure = new Error('Canvas unavailable to visibility queries');
    let unavailable = true;
    viewport.map.getCanvas = () => {
      if (unavailable) throw failure;
      return canvas.call(viewport.map);
    };
    try {
      viewport.setCamera({ center: [.1, 0] });
      await frames();
      check(diagnostics.length === 0, 'Rendering before the first subscriber should perform no visibility queries');
      const changes: VisibleChange[] = [];
      unavailable = false;
      const unsubscribe = viewport.on('visiblechange', change => changes.push(change));
      const unsubscribeOther = viewport.on('visiblechange', () => {});
      unsubscribeOther();
      unavailable = true;
      viewport.setCamera({ center: [170, 0] });
      await until(() => diagnostics.some(error => error.code === 'ASSET_FAILED' && error.cause === failure),
        'the remaining subscription queries the renderer');
      unavailable = false;
      viewport.map.triggerRepaint();
      await until(() => changes.length > 0, 'remaining subscriber still receives updates');
      unsubscribe();
      const afterUnsubscribe = diagnostics.length;
      unavailable = true;
      viewport.setCamera({ center: [0, 0] });
      await frames();
      check(diagnostics.length === afterUnsubscribe, 'Rendering after the last subscriber should perform no visibility queries');
      expectChanges(changes, [{ ids: [], entered: [], left: ['station'] }]);
      unavailable = false;
      check(viewport.getVisibleFeatures()[0] === 'station', 'The getter should still compute on demand');
    } finally { viewport.map.getCanvas = canvas; }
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
  'Visible features include an airborne ground line without a marker': async ({ container, own }) => {
    const viewport = own(createEntityViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 15, pitch: 55 },
      elevationSampler: { sample: () => 0 }, entityVisibility: { ...DEFAULT_ENTITY_VISIBILITY, groundLines: true },
      style: () => ({ circleVisible: false }),
      features: [{ ...point('air'), entity: { altitude: { meters: 150, reference: 'sea-level' } } }],
    }));
    await viewport.ready;
    await until(() => viewport.getEntityState('air')?.placement === 'airborne', 'airborne position computed');
    await frames();
    check(viewport.getVisibleFeatures().join() === 'air', 'The ground line is visible with the marker hidden');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.configure({ entityVisibility: DEFAULT_ENTITY_VISIBILITY });
    await until(() => changes.length > 0, 'the ground line leaves the visible set');
    expectChanges(changes, [{ ids: [], entered: [], left: ['air'] }]);
  },
  'Visible features exclude far-side models airborne markers and ground attachments': async ({ container, own }) => {
    const viewport = own(createEntityViewport({ container, basemap: style(), projection: 'globe',
      camera: { center: [170, 0], zoom: 0 }, elevationSampler: { sample: () => 0 },
      entityModels: { ...DEFAULT_ENTITY_MODELS, switchDistanceMeters: 1e9, minimumSizePixels: 0 },
      style: feature => ({ circleVisible: feature.id.startsWith('air') }),
    }));
    await viewport.ready;
    await viewport.registerModel('asset', { bytes: axisModelGlb(), metersPerUnit: 100_000 });
    viewport.upsert([0, 170].flatMap(lng => [
      { ...point(`model-${lng}`, lng - 8), entity: { heading: 0, model: { id: 'asset' } } },
      { ...point(`air-${lng}`, lng), entity: { altitude: { meters: 20_000, reference: 'sea-level' } } },
      { ...point(`zone-${lng}`, lng + 8), entity: { attachments: [{ id: 'site', type: 'polygon',
        vertices: [[-250_000, -250_000], [250_000, -250_000], [0, 250_000]] }] } },
    ]));
    await until(() => viewport.getVisibleFeatures().includes('model-170') &&
      viewport.getVisibleFeatures().includes('air-170'), 'near-side model and airborne marker drawn');
    if (!viewport.map.loaded()) await viewport.map.once('idle');
    const ids = viewport.getVisibleFeatures();
    check(ids.join() === 'air-170,model-170,zone-170', `Expected only near-side entities, got ${ids}`);
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.setCamera({ center: [0, 0] });
    await until(() => viewport.getVisibleFeatures().join() === 'air-0,model-0,zone-0', 'the opposite hemisphere is now visible');
    await frames();
    expectChanges(changes, [{ ids: ['air-0', 'model-0', 'zone-0'],
      entered: ['air-0', 'model-0', 'zone-0'], left: ['air-170', 'model-170', 'zone-170'] }]);
  },
  'Visible features exclude a far-side raster camera mask': async ({ container, own }) => {
    const viewport = own(createEntityViewport({ container, basemap: style(), projection: 'globe',
      camera: { center: [0, 0], zoom: 0 }, elevationSampler: { sample: () => 0 },
      style: () => ({ circleVisible: false }),
      features: [{ ...point('camera'), entity: { altitude: { meters: 300_000, reference: 'sea-level' }, attachments: [
        { id: 'sensor', type: 'camera', terrainVisibility: true, bearing: 0, elevation: -90, fovX: 40, fovY: 40,
          range: 500_000, volumeOpacity: 0, wireframe: false },
      ] } }],
    }));
    await viewport.ready;
    await until(() => viewport.getVisibleFeatures().includes('camera'), 'near-side raster mask displayed');
    const changes: VisibleChange[] = [];
    viewport.on('visiblechange', change => changes.push(change));
    viewport.setCamera({ center: [170, 0] });
    await frames();
    check(viewport.getVisibleFeatures().length === 0, 'The raster mask is now behind the globe');
    expectChanges(changes, [{ ids: [], entered: [], left: ['camera'] }]);
  },
} satisfies BrowserCaseModule;
