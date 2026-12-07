import { attachDrawing, attachInteractions, createDrawingSession, createViewport, RidgelineError } from 'ridgeline-map';
import type { FeatureGroup, FeatureGroupOptions, MapFeature, Properties, Viewport, ViewportEvents } from 'ridgeline-map';
import { captureMapPixels, cssToPixel, waitForVisible } from './browser-observation';
import type { BrowserCaseModule } from './context';
import { createEntityViewport } from './entity-viewport';

type Road = { lanes: number };
type Stop = { stopId: string };
type AssertFalse<T extends false> = T;
type GroupCannotWiden = AssertFalse<FeatureGroup<Road> extends FeatureGroup<Road | Stop> ? true : false>;

const basemap = {
  version: 8 as const, sources: {},
  layers: [{ id: 'background', type: 'background' as const, paint: { 'background-color': '#ffffff' } }],
};

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

async function waitForColor(viewport: Viewport, color: string, coordinate: [number, number] = [.2, 0]) {
  await waitForVisible(async timeout => {
    const pixels = await captureMapPixels(viewport, timeout);
    const { x, y } = cssToPixel(pixels, viewport.map.project(coordinate));
    const offset = (y * pixels.width + x) * 4;
    return pixels.bytes.slice(offset, offset + 3).join(',');
  }, actual => actual === color, { timeout: 8000, description: `pixel ${color} at ${coordinate}` });
}

const vehicle: MapFeature = { type: 'Feature', id: 'vehicle', properties: {},
  geometry: { type: 'Point', coordinates: [0, 0] } };
const outline: MapFeature = { type: 'Feature', id: 'outline', properties: {},
  geometry: { type: 'LineString', coordinates: [[-.4, 0], [.4, 0]] } };
const savedOutline: MapFeature = { ...outline, drawing: { version: 1, shape: { kind: 'line', vertices: [[-.4, 0], [.4, 0]] },
  style: { color: '#0000ff', fillColor: '#000000', lineWidth: 8, fillOpacity: 0, dashed: false, label: '' } } };
const drawingOptions = {
  createFeature: () => ({ id: 'new-drawing', properties: {} }), submit: () => ({ accepted: true as const }),
};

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
      await waitForColor(viewport, '0,0,255');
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
      await waitForColor(viewport, '0,255,0');
      const nextBasemap = { ...basemap, layers: [{ ...basemap.layers[0]!, id: 'replacement',
        paint: { 'background-color': '#eeeeee' } }] };
      const styleLoaded = viewport.map.once('style.load');
      viewport.configure({ basemap: nextBasemap });
      await styleLoaded;
      await waitForColor(viewport, '0,255,0');
      boundaries.destroy();
      boundaries.destroy();
      check(viewport.getSelection().join() === 'vehicle' && viewport.getGroupName('outline') === undefined,
        'Destroy should remove the outline and its selection');
      await waitForColor(viewport, '238,238,238');
    } finally { interactions.destroy(); }
  },
  'An open picker drops a choice moved into a non-interactive group': async ({ container, own, until }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 } }));
    const assets = viewport.addGroup('assets');
    const overlays = viewport.addGroup('overlays', { interactive: false, name: () => 'Overlay only' });
    const original = { ...vehicle, id: 'retiring', properties: { name: 'Original choice' } };
    assets.upsert([vehicle, original]);
    const ui = attachInteractions(viewport, { hover: false });
    const requests: string[][] = [];
    viewport.on('selectionrequest', event => requests.push(event.ids));
    try {
      await viewport.ready;
      const { drawingPointer, browserKey } = window;
      check(drawingPointer && browserKey, 'Native input bridge unavailable');
      const { x, y } = viewport.map.project([0, 0]);
      await until(() => viewport.queryFeatures([{ x: x - 8, y: y - 8 }, { x: x + 8, y: y + 8 }])
        .features.length === 2, 'both picker candidates rendered');
      await drawingPointer('click', x, y);
      const choice = container.querySelector<HTMLButtonElement>('.rl-picker [data-feature-id="retiring"]');
      check(choice?.textContent === 'Original choice', 'The original interactive choice should be present');
      choice.focus();
      assets.remove(['retiring']);
      overlays.upsert([original]);

      const picker = container.querySelector('.rl-picker');
      const retiredChoice = picker?.querySelector('[data-feature-id="retiring"]');
      const focusedId = document.activeElement?.getAttribute('data-feature-id');
      await browserKey('Enter');
      check(requests.length === 1 && requests[0]?.join() === 'vehicle', `Unexpected keyboard requests: ${JSON.stringify(requests)}`);
      check(picker && !retiredChoice && focusedId === 'vehicle', 'Only the remaining interactive choice should be available');
    } finally { ui.destroy(); }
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
  'Group replacement keeps an untouched drawing editable beside structured data': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap }));
    const group = viewport.addGroup('mixed');
    group.upsert([savedOutline, { ...vehicle, properties: { recordedAt: new Date(0) } }]);
    const editor = createDrawingSession(viewport, drawingOptions);
    const changes: string[][] = [];
    viewport.on('datachange', event => changes.push(event.ids));
    try {
      editor.edit('outline');

      group.set(group.getFeatures());

      check(changes.length === 1 && changes[0]?.length === 0, `Unexpected changes: ${JSON.stringify(changes)}`);
      group.set(group.getFeatures().map(feature => feature.id === 'vehicle'
        ? { ...feature, properties: { recordedAt: new Date(1) } } : feature));
      check(changes[1]?.join() === 'vehicle', `The changed date should update only its feature: ${JSON.stringify(changes)}`);
      check(editor.getState().phase === 'editing', 'The unchanged drawing should stay editable');
      await viewport.ready;
    } finally { editor.destroy(); }
  },
  'Group removal clears airborne entity preview before its ID is reused': async ({ container, own }) => {
    const viewport = own(createEntityViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 },
      elevationSampler: { sample: () => 0 } }));
    const groupStyle = { radius: 10, color: '#0000ff', hover: { color: '#ff0000' } };
    const airborne: MapFeature = { ...vehicle, entity: { altitude: { reference: 'sea-level', meters: 60 } } };
    await viewport.ready;

    for (const operation of ['remove', 'clear', 'destroy'] as const) {
      const group = viewport.addGroup(`assets-${operation}`, { style: () => groupStyle });
      const replacement = viewport.addGroup(`replacement-${operation}`, { style: () => ({ ...groupStyle, color: '#00ff00' }) });
      group.upsert([airborne]);
      await waitForColor(viewport, '0,0,255', [0, 0]);
      viewport.preview(airborne.id);
      await waitForColor(viewport, '255,0,0', [0, 0]);

      if (operation === 'remove') group.remove([airborne.id]);
      else group[operation]();
      await waitForColor(viewport, '255,255,255', [0, 0]);
      replacement.upsert([airborne]);
      await waitForColor(viewport, '0,255,0', [0, 0]);
      replacement.destroy();
    }
  },
  'Destroying a drawing group leaves a replacement with the same ID visible': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 } }));
    const group = viewport.addGroup('drawings');
    const replacement = viewport.addGroup('replacement', { style: () => ({ color: '#00ff00', lineWidth: 8 }) });
    group.upsert([savedOutline]);
    const editor = attachDrawing(viewport, drawingOptions);
    try {
      await viewport.ready;
      await waitForColor(viewport, '0,0,255');
      editor.edit('outline');
      check(editor.getState().phase === 'editing', 'The grouped drawing should be open for editing');

      group.destroy();
      replacement.upsert([{ ...outline, geometry: { type: 'LineString', coordinates: [[-.4, .2], [.4, .2]] } }]);

      check(editor.getState().phase === 'conflict', 'Removing the original drawing should conflict its draft');
      await waitForColor(viewport, '0,255,0', [.2, .2]);
    } finally { editor.destroy(); }
  },
  'Editing an accepted drawing preserves its group and drawing appearance': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 8 } }));
    const drawings = viewport.addGroup('drawings', { style: () => ({ color: '#ff0000', lineWidth: 12 }) });
    drawings.upsert([savedOutline]);
    const editor = createDrawingSession(viewport, drawingOptions);
    try {
      await viewport.ready;
      await waitForColor(viewport, '0,0,255', [-.35, 0]);
      editor.edit('outline');
      editor.moveVertex(0, [-.3, 0]);
      check(await editor.finish(), 'Accepted drawing edit should succeed');
      check(viewport.getGroupName('outline') === 'drawings'
        && JSON.stringify(drawings.getFeatures()[0]?.geometry.coordinates) === '[[-0.3,0],[0.4,0]]',
        'Drawing edits should update the feature in its group');
      await waitForColor(viewport, '255,255,255', [-.35, 0]);
      await waitForColor(viewport, '0,0,255');
      editor.edit('outline');
      check(await editor.delete(), 'Accepted drawing deletion should succeed');
      check(drawings.getFeatures().length === 0, 'The deleted drawing should leave its group');
    } finally { editor.destroy(); }
  },
  'A map-free drawing host only reports success when it can write to the group': async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap, logger: () => {} }));
    const group = viewport.addGroup('drawings');
    group.upsert([savedOutline]);
    const { getFeature, getStyle, upsert, remove, acquireInteraction, reportCallbackError, on } = viewport;
    const host = { getFeature, getStyle, upsert, remove, acquireInteraction, reportCallbackError, on };
    const editor = createDrawingSession(host, drawingOptions);
    try {
      editor.edit('outline');
      editor.moveVertex(0, [-.3, 0]);
      check(!await editor.finish(), 'The default-group host should report that it could not edit a named-group drawing');
      check(!await editor.delete(), 'The default-group host should report that it could not delete a named-group drawing');
      check(JSON.stringify(group.getFeatures()[0]?.geometry.coordinates) === '[[-0.4,0],[0.4,0]]',
        'Failed host writes should preserve the original drawing');

      host.upsert = group.upsert;
      check(await editor.finish() && JSON.stringify(group.getFeatures()[0]?.geometry.coordinates) === '[[-0.3,0],[0.4,0]]',
        'A host with group access should apply the retained edit');
      editor.edit('outline');
      host.remove = group.remove;
      check(await editor.delete() && group.getFeatures().length === 0, 'A host with group access should remove the drawing');
      await viewport.ready;
    } finally { editor.destroy(); }
  },
} satisfies BrowserCaseModule;
