import { attachInteractions, createDrawingSession, createViewport, RidgelineError } from 'ridgeline-map';
import type { FeatureGroup, FeatureGroupOptions, MapFeature, Properties, Viewport, ViewportEvents } from 'ridgeline-map';
import { captureMapPixels, cssToPixel, waitForVisible } from './browser-observation';
import type { BrowserCaseModule } from './context';

const basemap = {
  version: 8 as const, sources: {},
  layers: [{ id: 'background', type: 'background' as const, paint: { 'background-color': '#ffffff' } }],
};

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

async function waitForOutlineColor(viewport: Viewport, color: string) {
  await waitForVisible(async timeout => {
    const pixels = await captureMapPixels(viewport, timeout);
    const { x, y } = cssToPixel(pixels, viewport.map.project([.2, 0]));
    const offset = (y * pixels.width + x) * 4;
    return pixels.bytes.slice(offset, offset + 3).join(',');
  }, actual => actual === color, { timeout: 8000, description: `outline pixel ${color}` });
}

const vehicle: MapFeature = { type: 'Feature', id: 'vehicle', properties: {},
  geometry: { type: 'Point', coordinates: [0, 0] } };
const outline: MapFeature = { type: 'Feature', id: 'outline', properties: {},
  geometry: { type: 'LineString', coordinates: [[-.4, 0], [.4, 0]] } };

export const featureGroupCases = {
  'Feature groups render with their own appearance and display names': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 },
      style: () => ({ color: '#000000' }), name: () => 'Default name' }));
    const assetsOptions: FeatureGroupOptions<{ label: string; color: string }> = {
      name: feature => feature.properties.label,
      style: feature => ({ color: feature.properties.color, radius: 10 }),
    };
    const assets: FeatureGroup<{ label: string; color: string }> = viewport.addGroup('assets', assetsOptions);
    const boundaries = viewport.addGroup<{ title: string }>('boundaries', {
      interactive: false,
      name: feature => feature.properties.title,
      style: () => ({ color: '#0000ff', lineWidth: 8 }),
    });
    assets.upsert([{ type: 'Feature', id: 'vehicle', properties: { label: 'Vehicle 1', color: '#ff0000' },
      geometry: { type: 'Point', coordinates: [0, 0] } }]);
    boundaries.set([{ type: 'Feature', id: 'outline', properties: { title: 'Operating area' },
      geometry: { type: 'LineString', coordinates: [[-.4, 0], [.4, 0]] } }]);
    viewport.upsert([{ type: 'Feature', id: 'default', properties: {},
      geometry: { type: 'Point', coordinates: [0, -.2] } }]);

    await viewport.ready;
    await waitForVisible(async timeout => {
      const pixels = await captureMapPixels(viewport, timeout);
      const colorAt = (longitude: number) => {
        const { x, y } = cssToPixel(pixels, viewport.map.project([longitude, 0]));
        const offset = (y * pixels.width + x) * 4;
        return pixels.bytes.slice(offset, offset + 3).join(',');
      };
      return [colorAt(0), colorAt(.2)].join('/');
    }, colors => colors === '255,0,0/0,0,255', { timeout: 8000, description: 'red vehicle over blue outline' });

    const vehicle = viewport.getFeature('vehicle'), outline = viewport.getFeature('outline');
    check(vehicle && viewport.getName(vehicle) === 'Vehicle 1', 'Vehicle should use its group display name');
    check(outline && viewport.getName(outline) === 'Operating area', 'Outline should use its group display name');
    check(viewport.getGroupName('vehicle') === 'assets' && viewport.getGroupName('outline') === 'boundaries',
      'Viewport should return the names of explicit groups');
    check(viewport.getGroupName('default') === null && viewport.getGroupName('missing') === undefined,
      'Viewport should distinguish default and missing features');
  },
  'Non-interactive groups keep visible selection through basemap changes and clean up on destroy': async ({ container, own, until }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 } }));
    const assets = viewport.addGroup('assets');
    const boundaries = viewport.addGroup('boundaries', { interactive: false,
      style: () => ({ color: '#0000ff', lineWidth: 8, selected: { color: '#00ff00' } }) });
    assets.upsert([vehicle]);
    boundaries.upsert([outline]);
    const interactions = attachInteractions(viewport, { boxSelection: true });
    const clickIds: string[][] = [], hoverIds: string[][] = [], contextIds: string[][] = [], requested: string[][] = [];
    viewport.on('click', event => clickIds.push(event.features.map(feature => feature.id)));
    viewport.on('hover', event => hoverIds.push(event.features.map(feature => feature.id)));
    viewport.on('contextmenu', event => contextIds.push(event.features.map(feature => feature.id)));
    viewport.on('selectionrequest', event => requested.push(event.ids));
    const { drawingPointer, browserDrag, browserKeyDown, browserKeyUp } = window;
    try {
      check(drawingPointer && browserDrag && browserKeyDown && browserKeyUp, 'Native pointer bridge unavailable');
      await viewport.ready;
      await waitForOutlineColor(viewport, '0,0,255');
      const center = viewport.map.project([0, 0]), onLine = viewport.map.project([.2, 0]);
      const bounds = [{ x: center.x - 20, y: center.y - 20 }, { x: onLine.x + 10, y: center.y + 20 }] as const;
      await until(() => viewport.queryFeatures(bounds).features.some(feature => feature.id === 'vehicle'), 'vehicle query readiness');

      await drawingPointer('move', center.x, center.y);
      await until(() => hoverIds.at(-1)?.join() === 'vehicle', 'hover over vehicle and outline');
      await drawingPointer('click', center.x, center.y);
      check(clickIds.at(-1)?.join() === 'vehicle' && requested.at(-1)?.join() === 'vehicle',
        'Click should pick the vehicle directly');
      check(!container.querySelector('.rl-picker'), 'Outline should not create a picker choice');

      await drawingPointer('move', onLine.x, onLine.y);
      await until(() => hoverIds.at(-1)?.length === 0, 'hover clears over outline alone');
      await drawingPointer('click', onLine.x, onLine.y);
      check(clickIds.at(-1)?.length === 0, 'Outline alone should produce no click hits');
      const canvas = viewport.map.getCanvas().getBoundingClientRect();
      await browserDrag(canvas.left + onLine.x, canvas.top + onLine.y, canvas.left + onLine.x, canvas.top + onLine.y, 'right');
      check(contextIds.at(-1)?.length === 0, 'Outline alone should produce no context-menu hits');

      check(viewport.queryFeatures(bounds).features.map(feature => feature.id).join() === 'vehicle',
        'Screen query should return the vehicle only');
      const beforeDrag = requested.length;
      await browserKeyDown('Alt');
      try {
        await browserDrag(canvas.left + bounds[0].x, canvas.top + bounds[0].y,
          canvas.left + bounds[1].x, canvas.top + bounds[1].y, 'left');
      } finally { await browserKeyUp('Alt'); }
      check(requested.length === beforeDrag + 1 && requested.at(-1)?.join() === 'vehicle',
        'Box selection should request the vehicle only');

      viewport.setSelection(['vehicle', 'outline']);
      await waitForOutlineColor(viewport, '0,255,0');
      const nextBasemap = { ...basemap, layers: [{ ...basemap.layers[0]!, id: 'replacement',
        paint: { 'background-color': '#eeeeee' } }] };
      const styleLoaded = viewport.map.once('style.load');
      viewport.configure({ basemap: nextBasemap });
      await styleLoaded;
      await waitForOutlineColor(viewport, '0,255,0');
      boundaries.destroy();
      boundaries.destroy();
      check(viewport.getSelection().join() === 'vehicle' && viewport.getGroupName('outline') === undefined,
        'Destroy should remove the outline and its selection');
      await waitForOutlineColor(viewport, '238,238,238');
    } finally { interactions.destroy(); }
  },
  'Grouped data changes are atomic and retired handles reject further calls': async ({ container, own }) => {
    const errors: RidgelineError[] = [];
    const viewport = own(createViewport({ container, basemap, logger: () => {}, onError: error => errors.push(error) }));
    const assets = viewport.addGroup('assets');
    const changes: ViewportEvents<Properties>['datachange'][] = [];
    viewport.on('datachange', change => changes.push(change));
    viewport.upsert([vehicle]);
    assets.upsert([outline]);
    viewport.remove(['outline']);
    viewport.clear();
    check(assets.getFeatures().map(feature => feature.id).join() === 'outline',
      'Default remove and clear should leave explicit group features alone');
    viewport.upsert([vehicle]);
    viewport.setSelection(['outline']);

    const beforeSet = changes.length;
    assets.set([{ ...vehicle, id: 'replacement' }]);
    check(changes.length === beforeSet + 1
      && JSON.stringify(changes.at(-1)) === '{"ids":["replacement"],"removed":["outline"]}',
      'Replacing group contents should emit one event with both additions and removals');
    check(viewport.getSelection().length === 0, 'Replacing group contents should clear selection for retired IDs');

    function rejected(action: () => unknown, code: RidgelineError['code']) {
      const previous = errors.length;
      try { action(); }
      catch (error) {
        check(error instanceof RidgelineError && error.code === code && errors[previous] === error,
          'The diagnostic and the thrown error should identify the same failure');
        return;
      }
      throw new Error(`Expected a ${code} rejection`);
    }
    const beforeRejection = changes.length;
    rejected(() => assets.set([outline, vehicle]), 'INVALID_FEATURE');
    rejected(() => viewport.upsert([outline, { ...vehicle, id: 'replacement' }]), 'INVALID_FEATURE');
    rejected(() => viewport.addGroup('assets'), 'INVALID_CONFIGURATION');
    check(changes.length === beforeRejection && viewport.getFeatures().map(feature => feature.id).join() === 'vehicle,replacement',
      'Failed calls should preserve every accepted feature');

    assets.destroy();
    const next = viewport.addGroup('assets');
    next.upsert([outline]);
    assets.destroy();
    for (const action of [() => assets.set([]), () => assets.upsert([]), () => assets.remove([]),
      assets.clear, assets.getFeatures, assets.refreshStyles]) rejected(action, 'DESTROYED');
    check(next.getFeatures().map(feature => feature.id).join() === 'outline', 'Old handle should leave the replacement group alone');
    await viewport.ready;
  },
  'Editing an accepted drawing preserves its group and drawing appearance': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 } }));
    const drawings = viewport.addGroup('drawings', { style: () => ({ color: '#ff0000', lineWidth: 12 }) });
    drawings.upsert([{ ...outline, drawing: { version: 1, shape: { kind: 'line', vertices: [[-.4, 0], [.4, 0]] },
      style: { color: '#0000ff', fillColor: '#000000', lineWidth: 8, fillOpacity: 0, dashed: false, label: '' } } }]);
    const editor = createDrawingSession(viewport, {
      createFeature: () => ({ id: 'new-drawing', properties: {} }), submit: () => ({ accepted: true }),
    });
    try {
      await viewport.ready;
      await waitForOutlineColor(viewport, '0,0,255');
      editor.edit('outline');
      editor.moveVertex(0, [-.3, 0]);
      check(await editor.finish(), 'Accepted drawing edit should succeed');
      check(viewport.getGroupName('outline') === 'drawings'
        && JSON.stringify(drawings.getFeatures()[0]?.geometry.coordinates) === '[[-0.3,0],[0.4,0]]',
        'Drawing edits should update the feature in its group');
      editor.edit('outline');
      check(await editor.delete(), 'Accepted drawing deletion should succeed');
      check(drawings.getFeatures().length === 0, 'The deleted drawing should leave its group');
    } finally { editor.destroy(); }
  },
} satisfies BrowserCaseModule;
