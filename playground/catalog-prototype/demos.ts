// PROTOTYPE (wayfinder #168). Throwaway demos on the public API, sharing one viewport.
import { attachInteractions, attachMapControls, DEFAULT_ELEVATION, formatCoordinate } from 'ridgeline-map';
import type { CoordinateFormat, FeatureStyle, InteractionOptions, MapConfiguration, MapFeature, Viewport, ViewportEvents } from 'ridgeline-map';
import { drawingFeatures, mountDrawingDemo } from '../drawing';
import { movingFeatures, overlapFeatures, terrainFeatures } from '../samples';
import type { Sample } from '../samples';

export type Values = Record<string, string | number | boolean>;
export type OptionDef = { id: string; label: string } & (
  | { kind: 'toggle'; initial: boolean }
  | { kind: 'select'; initial: string; choices: [string, string][] }
  | { kind: 'range'; initial: number; min: number; max: number; step: number; unit?: string }
  | { kind: 'action' });
export type EventName = keyof ViewportEvents<Sample>;
type Camera = Parameters<Viewport<Sample>['setCamera']>[0];
type Mounted = { update?(id: string, values: Values): void; action?(id: string): void; destroy(): void };
type DemoContext = { viewport: Viewport<Sample>; stage: HTMLElement; values: Values; note(text: string): void };
export type Demo = {
  camera: Camera;
  config?: Partial<MapConfiguration>;
  options: OptionDef[];
  events: EventName[];
  hint: string;
  mount(context: DemoContext): Mounted;
  code(values: Values): string;
};

export const baseConfig: Partial<MapConfiguration> = {
  basemap: 'https://tiles.openfreemap.org/styles/liberty', projection: 'flat', terrain: false, hillshade: false, exaggeration: 1,
  featureDoubleClickZoom: true, elevation: DEFAULT_ELEVATION, hillshadeOptions: {},
};
const baseStyle = (feature: MapFeature<Sample>): FeatureStyle => ({ color: feature.properties.color, icon: feature.properties.icon, label: feature.properties.label,
  radius: feature.properties.icon ? 7 : 4, selected: { color: '#b15624', radius: 9, lineWidth: 4 }, hover: { color: '#24664c', radius: 7 } });
export const styleRule = { current: baseStyle, reset() { this.current = baseStyle; } };

const flat = { center: [6.874, 45.925], zoom: 13.2, pitch: 0, bearing: 0 } satisfies Camera;
const tilted = { center: [6.88, 45.92], zoom: 12.5, pitch: 60, bearing: -20 } satisfies Camera;

function interact(viewport: Viewport<Sample>, options: InteractionOptions<Sample> = {}) {
  const ui = attachInteractions(viewport, options);
  const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
  return () => { off(); ui.destroy(); };
}
function reattaching(viewport: Viewport<Sample>, build: (values: Values) => InteractionOptions<Sample>, values: Values): Mounted {
  let detach = interact(viewport, build(values));
  return { update(_id, next) { detach(); detach = interact(viewport, build(next)); }, destroy: () => detach() };
}
const yes = (value: unknown) => value === true;

export const demos: Record<string, Demo> = {
  'map-viewport': {
    camera: tilted, config: { terrain: true }, options: [], events: ['camerachange'], hint: 'Drag to pan · right-drag to tilt',
    mount: ({ viewport }) => { viewport.upsert(terrainFeatures()); return { destroy() {} }; },
    code: () => `import { createViewport } from 'ridgeline-map';
import 'ridgeline-map/style.css';

const viewport = createViewport({
  container: document.querySelector('#map')!,
  camera: { center: [6.88, 45.92], zoom: 12.5, pitch: 60 },
  terrain: true,
});
await viewport.ready;`,
  },
  'basemaps-globe': {
    camera: { center: [6.87, 45.92], zoom: 3, pitch: 0, bearing: 0 }, events: ['configurationchange'], hint: 'Features and selection survive every swap',
    options: [
      { id: 'basemap', label: 'Basemap', kind: 'select', initial: 'liberty', choices: [['liberty', 'Standard'], ['positron', 'Quiet'], ['bright', 'Bright']] },
      { id: 'projection', label: 'Projection', kind: 'select', initial: 'globe', choices: [['flat', 'Flat'], ['globe', 'Globe']] },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures()); viewport.setSelection(['vehicle-42']);
      const apply = (v: Values) => viewport.configure({ basemap: `https://tiles.openfreemap.org/styles/${String(v.basemap)}`, projection: v.projection === 'globe' ? 'globe' : 'flat' });
      apply(values);
      return { update: (_id, v) => apply(v), destroy() {} };
    },
    code: v => `viewport.configure({
  basemap: 'https://tiles.openfreemap.org/styles/${String(v.basemap)}',
  projection: '${String(v.projection)}',
});`,
  },
  terrain: {
    camera: tilted, events: ['configurationchange'], hint: 'Right-drag to tilt and orbit',
    options: [
      { id: 'terrain', label: 'Terrain', kind: 'toggle', initial: true },
      { id: 'exaggeration', label: 'Exaggeration', kind: 'range', initial: 1.4, min: 1, max: 3, step: .1, unit: '×' },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures());
      const apply = (v: Values) => viewport.configure({ terrain: yes(v.terrain), exaggeration: Number(v.exaggeration), hillshade: true });
      apply(values);
      return { update: (_id, v) => apply(v), destroy() {} };
    },
    code: v => `viewport.configure({
  terrain: ${String(v.terrain)},
  exaggeration: ${String(v.exaggeration)},
});`,
  },
  hillshade: {
    camera: { center: [6.88, 45.9], zoom: 11.5, pitch: 0, bearing: 0 }, events: ['configurationchange'], hint: 'Change the light; relief re-shades live',
    options: [
      { id: 'hillshade', label: 'Hillshade', kind: 'toggle', initial: true },
      { id: 'method', label: 'Method', kind: 'select', initial: 'standard', choices: [['standard', 'Standard'], ['multidirectional', 'Multidirectional'], ['igor', 'Igor']] },
      { id: 'intensity', label: 'Intensity', kind: 'range', initial: .6, min: 0, max: 1, step: .05 },
      { id: 'direction', label: 'Light from', kind: 'range', initial: 315, min: 0, max: 359, step: 1, unit: '°' },
    ],
    mount({ viewport, values }) {
      const apply = (v: Values) => viewport.configure({ hillshade: yes(v.hillshade),
        hillshadeOptions: { method: v.method as 'standard', intensity: Number(v.intensity), direction: Number(v.direction) } });
      apply(values);
      return { update: (_id, v) => apply(v), destroy() {} };
    },
    code: v => `viewport.configure({
  hillshade: ${String(v.hillshade)},
  hillshadeOptions: { method: '${String(v.method)}', intensity: ${String(v.intensity)}, direction: ${String(v.direction)} },
});`,
  },
  'camera-control': {
    camera: flat, events: ['camerachange'], hint: 'Fly between saved views',
    options: [
      { id: 'duration', label: 'Duration', kind: 'range', initial: 1200, min: 0, max: 3000, step: 100, unit: 'ms' },
      { id: 'valley', label: 'Valley', kind: 'action' }, { id: 'summit', label: 'Summit', kind: 'action' }, { id: 'fit', label: 'Fit all', kind: 'action' },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures()); viewport.configure({ terrain: true, hillshade: true });
      let duration = Number(values.duration);
      return {
        update: (_id, v) => { duration = Number(v.duration); },
        action(id) {
          if (id === 'valley') viewport.setCamera({ center: [6.869, 45.924], zoom: 14.5, pitch: 70, bearing: 30 }, { duration });
          if (id === 'summit') viewport.setCamera({ center: [6.865, 45.833], zoom: 13, pitch: 65, bearing: -120 }, { duration });
          if (id === 'fit') viewport.fitBounds([[6.86, 45.9], [6.91, 45.95]], { duration, padding: 40 });
        },
        destroy() {},
      };
    },
    code: v => `viewport.setCamera(
  { center: [6.869, 45.924], zoom: 14.5, pitch: 70, bearing: 30 },
  { duration: ${String(v.duration)} },
);
viewport.fitBounds([[6.86, 45.9], [6.91, 45.95]], { padding: 40 });`,
  },
  'map-controls': {
    camera: flat, events: ['configurationchange'], hint: 'Controls sit in the map corners',
    options: [
      { id: 'navigation', label: 'Navigation', kind: 'toggle', initial: true },
      { id: 'scale', label: 'Scale', kind: 'toggle', initial: true },
      { id: 'fullscreen', label: 'Fullscreen', kind: 'toggle', initial: true },
      { id: 'coordinates', label: 'Coordinates', kind: 'select', initial: 'ddm', choices: [['off', 'Off'], ['dd', 'DD'], ['ddm', 'DDM'], ['dms', 'DMS']] },
      { id: 'basemaps', label: 'Basemap switcher', kind: 'toggle', initial: true },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures());
      const build = (v: Values) => attachMapControls(viewport, { navigation: yes(v.navigation), scale: yes(v.scale), fullscreen: yes(v.fullscreen),
        coordinates: v.coordinates === 'off' ? false : { format: v.coordinates as CoordinateFormat },
        basemaps: yes(v.basemaps) ? [{ id: 'standard', name: 'Standard', basemap: 'https://tiles.openfreemap.org/styles/liberty' }, { id: 'quiet', name: 'Quiet', basemap: 'https://tiles.openfreemap.org/styles/positron' }] : [] });
      let controls = build(values);
      return { update(_id, v) { controls.destroy(); controls = build(v); }, destroy: () => controls.destroy() };
    },
    code: v => `const controls = attachMapControls(viewport, {
  navigation: ${String(v.navigation)},
  scale: ${String(v.scale)},
  fullscreen: ${String(v.fullscreen)},
  coordinates: ${v.coordinates === 'off' ? 'false' : `{ format: '${String(v.coordinates)}' }`},${yes(v.basemaps) ? `
  basemaps: [
    { id: 'standard', name: 'Standard', basemap: LIBERTY_URL },
    { id: 'quiet', name: 'Quiet', basemap: POSITRON_URL },
  ],` : ''}
});
// later: controls.destroy();`,
  },
  'features-live-updates': {
    camera: { center: [6.869, 45.92], zoom: 12.9, pitch: 0, bearing: 0 }, events: ['datachange'], hint: 'Red points move; the rest are static',
    options: [
      { id: 'running', label: 'Running', kind: 'toggle', initial: true },
      { id: 'count', label: 'Features', kind: 'select', initial: '1000', choices: [['250', '250'], ['1000', '1,000'], ['4000', '4,000']] },
      { id: 'rate', label: 'Updates', kind: 'range', initial: 10, min: 1, max: 30, step: 1, unit: '/s' },
    ],
    mount({ viewport, values, note }) {
      let tick = 0, timer = 0, v = values, frames = 0, started = performance.now();
      const step = () => { tick += 1; viewport.upsert(movingFeatures(tick, Number(v.count)).slice(0, 100)); frames += 1;
        const elapsed = (performance.now() - started) / 1000; if (elapsed > 1) { note(`${Math.round(frames / elapsed)} batches/s · 100 moving of ${Number(v.count).toLocaleString()}`); frames = 0; started = performance.now(); } };
      const start = () => { window.clearInterval(timer); if (yes(v.running)) timer = window.setInterval(step, 1000 / Number(v.rate)); };
      viewport.upsert(movingFeatures(0, Number(v.count))); start();
      return {
        update(id, next) { v = next; if (id === 'count') { viewport.clear(); viewport.upsert(movingFeatures(tick, Number(v.count))); } start(); },
        destroy: () => window.clearInterval(timer),
      };
    },
    code: v => `// ${Number(v.count).toLocaleString()} features, 100 moving at ${String(v.rate)} updates/s
viewport.upsert(initialFeatures);

feed.on('positions', tracks => {
  // Batched per animation frame; only changed ids redraw.
  viewport.upsert(tracks.map(toFeature));
});`,
  },
  'feature-styling': {
    camera: { center: [6.875, 45.926], zoom: 13.4, pitch: 0, bearing: 0 }, events: [], hint: 'One rule styles every feature',
    options: [
      { id: 'icons', label: 'Icons', kind: 'toggle', initial: true },
      { id: 'labels', label: 'Labels', kind: 'toggle', initial: true },
      { id: 'dashed', label: 'Dashed lines', kind: 'toggle', initial: false },
      { id: 'size', label: 'Icon size', kind: 'range', initial: 1, min: .6, max: 2, step: .1, unit: '×' },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures().map(f => ({ ...f, properties: { ...f.properties, label: f.properties.label ?? f.properties.name } })));
      const apply = (v: Values) => {
        styleRule.current = feature => ({ ...baseStyle(feature), icon: yes(v.icons) ? feature.properties.icon : undefined, iconSize: Number(v.size),
          label: yes(v.labels) ? feature.properties.label : undefined, dashed: yes(v.dashed), lineWidth: 3,
          labelStyle: { size: 12, haloColor: '#fff', haloWidth: 1.5, anchor: 'top', offset: [0, 1.2] } });
        viewport.refreshStyles();
      };
      apply(values);
      return { update: (_id, v) => apply(v), destroy() { styleRule.reset(); viewport.refreshStyles(); } };
    },
    code: v => `createViewport({
  container,
  style: feature => ({
    color: feature.properties.color,${yes(v.icons) ? `
    icon: feature.properties.icon,
    iconSize: ${String(v.size)},` : ''}${yes(v.labels) ? `
    label: feature.properties.name,
    labelStyle: { size: 12, anchor: 'top', offset: [0, 1.2] },` : ''}${yes(v.dashed) ? `
    dashed: true,` : ''}
    lineWidth: 3,
  }),
});`,
  },
  'selection-hover-state': {
    camera: { center: [6.875, 45.926], zoom: 13.4, pitch: 0, bearing: 0 }, events: ['selectionrequest', 'selectionchange'], hint: 'Click a feature; your app decides to select it',
    options: [
      { id: 'honour', label: 'App accepts requests', kind: 'toggle', initial: true },
      { id: 'color', label: 'Selected colour', kind: 'select', initial: '#b15624', choices: [['#b15624', 'Ember'], ['#2f5fb3', 'Cobalt'], ['#7b3fa0', 'Violet']] },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures());
      let v = values;
      const apply = () => { styleRule.current = feature => ({ ...baseStyle(feature), selected: { color: String(v.color), radius: 10, lineWidth: 5 } }); viewport.refreshStyles(); };
      apply();
      const ui = attachInteractions(viewport, {});
      const off = viewport.on('selectionrequest', ({ ids }) => { if (yes(v.honour)) viewport.setSelection(ids); });
      return { update(_id, next) { v = next; apply(); }, destroy() { off(); ui.destroy(); styleRule.reset(); viewport.refreshStyles(); } };
    },
    code: v => `viewport.on('selectionrequest', ({ ids }) => {
  ${yes(v.honour) ? 'viewport.setSelection(ids); // your app decides' : '// ignored: selection stays as your app set it'}
});

style: feature => ({
  selected: { color: '${String(v.color)}', radius: 10, lineWidth: 5 },
}),`,
  },
  'clicking-hovering': {
    camera: { center: [6.875, 45.926], zoom: 13.4, pitch: 0, bearing: 0 }, events: ['click', 'doubleclick', 'hover'], hint: 'Click, double-click and hover features',
    options: [
      { id: 'zoom', label: 'Double-click zooms', kind: 'toggle', initial: false },
      { id: 'hover', label: 'Hover cards', kind: 'toggle', initial: true },
    ],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures()); viewport.configure({ featureDoubleClickZoom: yes(values.zoom) });
      const inner = reattaching(viewport, v => ({ hover: yes(v.hover) }), values);
      return { update(id, v) { if (id === 'zoom') viewport.configure({ featureDoubleClickZoom: yes(v.zoom) }); else inner.update?.(id, v); }, destroy: inner.destroy };
    },
    code: v => `viewport.configure({ featureDoubleClickZoom: ${String(v.zoom)} });
attachInteractions(viewport, { hover: ${String(v.hover)} });

viewport.on('doubleclick', ({ features }) => {
  if (features[0]) openDetails(features[0].id);
});`,
  },
  'hover-cards': {
    camera: { center: [6.875, 45.926], zoom: 13.4, pitch: 0, bearing: 0 }, events: ['hover'], hint: 'Hover a feature',
    options: [{ id: 'custom', label: 'Custom content', kind: 'toggle', initial: true }],
    mount({ viewport, values }) {
      viewport.upsert(terrainFeatures());
      return reattaching(viewport, v => yes(v.custom) ? { renderFeature: feature => {
        const card = document.createElement('div'); card.className = 'cp-card';
        card.innerHTML = `<strong></strong><span>${feature.properties.kind}</span><dl><dt>Status</dt><dd>Moving · 34 km/h</dd><dt>Updated</dt><dd>4 s ago</dd></dl>`;
        card.querySelector('strong')!.textContent = feature.properties.name; return card;
      } } : {}, values);
    },
    code: v => yes(v.custom) ? `attachInteractions(viewport, {
  renderFeature: feature => {
    const card = document.createElement('div');
    card.append(statusLine(feature)); // you own the markup
    return card; // Ridgeline owns placement and lifetime
  },
});` : 'attachInteractions(viewport); // default name card',
  },
  'radial-picker': {
    camera: { center: [6.8688, 45.9239], zoom: 16.5, pitch: 0, bearing: 0 }, events: ['selectionrequest'], hint: 'Click the stack of 20 overlapping features',
    options: [
      { id: 'picker', label: 'Picker', kind: 'toggle', initial: true },
      { id: 'stack', label: 'Stack', kind: 'select', initial: '20', choices: [['2', '2'], ['3', '3'], ['8', '8'], ['10', '10'], ['20', '20']] },
    ],
    mount({ viewport, values }) {
      viewport.upsert(overlapFeatures());
      const go = (v: Values) => { const centers: Record<string, [number, number]> = { 2: [6.8615, 45.9291], 3: [6.8762, 45.928], 8: [6.8592, 45.9212], 10: [6.8725, 45.9188], 20: [6.8688, 45.9239] };
        viewport.setCamera({ center: centers[String(v.stack)]!, zoom: 16.5 }); };
      const inner = reattaching(viewport, v => ({ picker: yes(v.picker) }), values);
      return { update(id, v) { if (id === 'stack') go(v); else inner.update?.(id, v); }, destroy: inner.destroy };
    },
    code: v => `attachInteractions(viewport, { picker: ${String(v.picker)} });
// ${yes(v.picker) ? 'Overlaps open the radial picker; the choice arrives as selectionrequest.' : 'Overlaps request the top-most feature.'}`,
  },
  'context-menus': {
    camera: { center: [6.875, 45.926], zoom: 13.4, pitch: 0, bearing: 0 }, events: ['contextmenu'], hint: 'Right-click a feature or empty map',
    options: [{ id: 'empty', label: 'Menu on empty map', kind: 'toggle', initial: true }],
    mount({ viewport, values, note }) {
      viewport.upsert(terrainFeatures());
      return reattaching(viewport, v => ({ contextMenu: interaction => {
        const feature = interaction.features[0];
        if (feature) return { items: [
          { label: 'Locate', onSelect: () => viewport.setCamera({ center: interaction.lngLat, zoom: 15 }) },
          { label: 'Select', onSelect: () => viewport.setSelection([feature.id]) },
          { separator: true }, { label: 'Assign task', disabled: true, onSelect() {} },
        ] };
        if (!yes(v.empty)) return null;
        const where = formatCoordinate([interaction.lngLat.lng, interaction.lngLat.lat], { format: 'ddm' });
        return { anchor: 'geographic', items: [{ label: `Copy ${where}`, onSelect: () => note(`Copied ${where}`) }, { label: 'Centre here', onSelect: () => viewport.setCamera({ center: interaction.lngLat }) }] };
      } }), values);
    },
    code: v => `attachInteractions(viewport, {
  contextMenu: ({ features, lngLat }) => {
    if (features[0]) return { items: [
      { label: 'Locate', onSelect: () => locate(features[0]) },
      { label: 'Select', onSelect: () => select(features[0].id) },
    ] };
    ${yes(v.empty) ? "return { anchor: 'geographic', items: [{ label: 'Centre here', onSelect: () => centre(lngLat) }] };" : 'return null; // nothing on empty map'}
  },
});`,
  },
  'multi-selection': {
    camera: { center: [6.869, 45.92], zoom: 13, pitch: 0, bearing: 0 }, events: ['selectionrequest', 'selectionchange'], hint: 'Shift-click toggles · Alt-drag selects a box · Alt-Shift-drag adds',
    options: [
      { id: 'additive', label: 'Shift-click', kind: 'toggle', initial: true },
      { id: 'box', label: 'Alt-drag box', kind: 'toggle', initial: true },
    ],
    mount({ viewport, values }) { viewport.upsert(movingFeatures(0, 400)); return reattaching(viewport, v => ({ additiveSelection: yes(v.additive), boxSelection: yes(v.box) }), values); },
    code: v => `attachInteractions(viewport, {
  additiveSelection: ${String(v.additive)},
  boxSelection: ${String(v.box)},
});`,
  },
  'visible-features': {
    camera: { center: [6.869, 45.92], zoom: 14, pitch: 0, bearing: 0 }, events: ['visiblechange'], hint: 'Pan and zoom; watch features enter and leave',
    options: [],
    mount({ viewport, note }) {
      viewport.upsert(movingFeatures(0, 1000));
      const off = viewport.on('visiblechange', ({ ids }) => note(`${ids.length.toLocaleString()} of 1,000 on screen`));
      return { destroy: off };
    },
    code: () => `viewport.on('visiblechange', ({ ids, entered, left }) => {
  trackList.show(ids);
});`,
  },
  'drawing-toolbar': {
    camera: { center: [6.875, 45.926], zoom: 13, pitch: 0, bearing: 0 }, events: ['datachange'], hint: 'Pick a tool, draw, then edit the shape',
    options: [],
    mount({ viewport, stage }) {
      viewport.upsert(drawingFeatures());
      const tools = document.createElement('div'), inspector = document.createElement('div');
      tools.className = 'cp-draw-tools'; inspector.className = 'cp-draw-inspector';
      stage.append(tools, inspector);
      const demo = mountDrawingDemo(viewport, tools, inspector);
      viewport.setSelection(['drawing-0']);
      return { destroy() { demo.destroy(); tools.remove(); inspector.remove(); } };
    },
    code: () => `const editor = attachDrawing(viewport, {
  createFeature: () => ({ id: crypto.randomUUID(), properties: {} }),
  submit: change => save(change), // your app accepts or rejects
});
attachDrawingControls(viewport, editor, {
  tools: toolRail,
  inspector: inspectorPanel,
  history, // optional accepted-change undo
});`,
  },
  'coordinate-helpers': {
    camera: flat, events: ['click'], hint: 'Click anywhere on the map',
    options: [
      { id: 'format', label: 'Format', kind: 'select', initial: 'ddm', choices: [['dd', 'DD'], ['ddm', 'DDM'], ['dms', 'DMS']] },
      { id: 'precision', label: 'Precision', kind: 'range', initial: 3, min: 0, max: 6, step: 1 },
    ],
    mount({ viewport, values, note }) {
      let v = values;
      note('Click the map to format that position');
      const off = viewport.on('click', ({ lngLat }) => note(formatCoordinate([lngLat.lng, lngLat.lat], { format: v.format as CoordinateFormat, precision: Number(v.precision) })));
      return { update(_id, next) { v = next; }, destroy: off };
    },
    code: v => `import { formatCoordinate } from 'ridgeline-map';

viewport.on('click', ({ lngLat }) => {
  readout.textContent = formatCoordinate([lngLat.lng, lngLat.lat], {
    format: '${String(v.format)}',
    precision: ${String(v.precision)},
  });
});`,
  },
  'errors-diagnostics': {
    camera: tilted, events: ['diagnostic'], hint: 'Break the elevation source and watch the event',
    options: [{ id: 'break', label: 'Break elevation', kind: 'action' }, { id: 'restore', label: 'Restore', kind: 'action' }],
    mount({ viewport, note }) {
      viewport.upsert(terrainFeatures()); viewport.configure({ terrain: true, hillshade: true });
      const off = viewport.on('diagnostic', error => note(`${error.code} · ${error.context.recoverable ? 'recoverable, map still running' : 'fatal'}`));
      return {
        action(id) {
          viewport.configure({ elevation: id === 'break'
            ? { tiles: [`${location.origin}/unavailable-elevation/{z}/{x}/{y}.png`], encoding: 'terrarium', tileSize: 512, maxzoom: 12 } : DEFAULT_ELEVATION });
          if (id === 'restore') note('Elevation restored');
        },
        destroy: off,
      };
    },
    code: () => `createViewport({
  container,
  terrain: true,
  onError: error => {
    if (error.code === 'ELEVATION_UNAVAILABLE') banner.show('Terrain offline');
  },
});
// or: viewport.on('diagnostic', error => …)`,
  },
};
