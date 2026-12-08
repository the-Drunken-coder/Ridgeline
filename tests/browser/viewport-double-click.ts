import { attachDrawing, createViewport } from 'ridgeline-map';
import type { Interaction, Properties, Viewport } from 'ridgeline-map';
import type { BrowserCaseContext, BrowserCaseModule } from './context';
import { check, point, pointer, style, untilPixel } from './helpers';

async function createDoubleClickViewport({ container, own, until }: BrowserCaseContext, featureDoubleClickZoom?: boolean) {
  const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 }, featureDoubleClickZoom }));
  viewport.addGroup('assets').upsert([point('vehicle')]);
  await viewport.ready;
  const target = viewport.map.project([0, 0]);
  await until(() => viewport.queryFeatures([target, target]).features.some(feature => feature.id === 'vehicle'), 'vehicle is pickable');
  return { viewport, target };
}

function recordDoubleClickFeatures(viewport: Viewport) {
  const hits: string[][] = [];
  viewport.on('doubleclick', event => hits.push(event.features.map(feature => feature.id)));
  return hits;
}

export const viewportDoubleClickCases = {
  'Viewport double-click on a feature emits immediate clicks and zooms by default': async context => {
    const { viewport, target } = await createDoubleClickViewport(context);
    const clicks: Interaction<Properties>[] = [];
    const doubleClicks: Interaction<Properties>[] = [];
    const synchronousClicks: number[] = [];
    viewport.on('click', event => clicks.push(event));
    viewport.on('doubleclick', event => doubleClicks.push(event));
    viewport.map.getCanvasContainer().addEventListener('click', event => {
      if (clicks.at(-1)?.originalEvent === event) synchronousClicks.push(event.detail);
    });

    const zoom = viewport.map.getZoom();
    await pointer('doubleclick', target);
    check(clicks.length === 2 && synchronousClicks.join() === '1,2', 'Both clicks must emit during their native click events');
    const [doubleClick] = doubleClicks;
    if (!doubleClick || doubleClicks.length !== 1) throw new Error('Expected one double-click');
    check(doubleClick.features.length === 1 && doubleClick.features[0]?.id === 'vehicle', 'Expected the vehicle as the only hit');
    for (const click of clicks) {
      check(JSON.stringify(doubleClick.features) === JSON.stringify(click.features), 'Double-click features must match click');
      check(JSON.stringify(doubleClick.attachments) === JSON.stringify(click.attachments), 'Double-click attachments must match click');
      check(doubleClick.point.x === click.point.x && doubleClick.point.y === click.point.y, 'Double-click screen coordinates must match click');
      check(doubleClick.lngLat.lng === click.lngLat.lng && doubleClick.lngLat.lat === click.lngLat.lat, 'Double-click geographic coordinates must match click');
    }
    check(viewport.getGroupName('vehicle') === 'assets', 'Expected the vehicle in the assets group');
    check(doubleClick.originalEvent.type === 'dblclick', 'Expected the native double-click event');
    await context.until(() => !viewport.map.isMoving() && viewport.map.getZoom() > zoom, 'double-click zooms by default');
  },
  'Viewport double-click on a feature emits both clicks without zoom when opted out': async context => {
    const { viewport, target } = await createDoubleClickViewport(context, false);
    const clicks: string[][] = [];
    const doubleClicks = recordDoubleClickFeatures(viewport);
    viewport.on('click', event => clicks.push(event.features.map(feature => feature.id)));

    const zoom = viewport.map.getZoom();
    await pointer('doubleclick', target);
    check(clicks.length === 2 && clicks.every(ids => ids.join() === 'vehicle'), 'Opt-out must keep both feature clicks');
    check(doubleClicks.length === 1 && doubleClicks[0]?.join() === 'vehicle', 'Opt-out must keep the feature double-click');
    check(!viewport.map.isMoving() && viewport.map.getZoom() === zoom, 'Feature double-click must leave zoom unchanged');
  },
  'Viewport double-click zoom follows feature configuration changes': async context => {
    const { viewport, target } = await createDoubleClickViewport(context);
    const doubleClicks = recordDoubleClickFeatures(viewport);

    const zoom = viewport.map.getZoom();
    viewport.configure({ featureDoubleClickZoom: false });
    await pointer('doubleclick', target);
    check(!viewport.map.isMoving() && viewport.map.getZoom() === zoom, 'Disabling feature zoom must apply to the next double-click');
    viewport.configure({ featureDoubleClickZoom: true });
    await pointer('doubleclick', target);
    await context.until(() => !viewport.map.isMoving() && viewport.map.getZoom() > zoom, 're-enabling feature zoom applies to the next double-click');
    check(doubleClicks.length === 2 && doubleClicks.every(ids => ids.join() === 'vehicle'), 'Both settings must emit feature double-clicks');
  },
  'Viewport double-click on empty map emits no features and still zooms when opted out': async context => {
    const { viewport } = await createDoubleClickViewport(context, false);
    const doubleClicks = recordDoubleClickFeatures(viewport);
    const zoom = viewport.map.getZoom();
    await pointer('doubleclick', viewport.map.project([.4, 0]));
    check(doubleClicks.length === 1 && doubleClicks[0]?.length === 0, 'Expected a double-click with an empty feature list');
    await context.until(() => !viewport.map.isMoving() && viewport.map.getZoom() > zoom, 'empty map still zooms');
  },
  'Viewport double-click respects drawing ownership and restores native zoom': async context => {
    const { viewport, target } = await createDoubleClickViewport(context, false);
    const doubleClicks = recordDoubleClickFeatures(viewport);
    const editor = attachDrawing(viewport, {
      createFeature: () => ({ id: 'draft', properties: {} }),
      submit: () => ({ accepted: true }),
    });
    const zoom = viewport.map.getZoom();
    try {
      editor.start('line');
      check(viewport.getInteractionOwner() === 'drawing', 'Drawing must own the viewport before input');
      await pointer('doubleclick', target);
      const draft = editor.getState().draft;
      check(draft?.shape.kind === 'line' && draft.shape.vertices.length === 1, 'Drawing must place one vertex from the two clicks');
      check(doubleClicks.length === 0, 'Drawing must suppress the viewport double-click');
      check(!viewport.map.isMoving() && viewport.map.getZoom() === zoom, 'Drawing must retain its disabled double-click zoom');
    } finally { editor.destroy(); }

    const release = viewport.acquireInteraction('consumer');
    try {
      await pointer('doubleclick', target);
      await context.until(() => !viewport.map.isMoving() && viewport.map.getZoom() > zoom, 'native zoom is restored and respects the new owner');
      check(doubleClicks.length === 0, 'The consumer owner must also suppress the viewport double-click');
    } finally { release(); }
  },
  'Viewport double-click over a non-interactive group still zooms when opted out': async ({ container, own, until }) => {
    const viewport = own(createViewport({ container, basemap: style(), camera: { center: [0, 0], zoom: 8 }, featureDoubleClickZoom: false }));
    viewport.addGroup('outlines', { interactive: false, style: () => ({ color: '#cc0022', radius: 10 }) }).upsert([point('outline')]);
    const doubleClicks = recordDoubleClickFeatures(viewport);
    await viewport.ready;
    await untilPixel(viewport, [0, 0], true, 'non-interactive group feature is visible');
    const zoom = viewport.map.getZoom();
    await pointer('doubleclick', viewport.map.project([0, 0]));
    check(doubleClicks.length === 1 && doubleClicks[0]?.length === 0, 'Expected a double-click with no non-interactive features');
    await until(() => !viewport.map.isMoving() && viewport.map.getZoom() > zoom, 'non-interactive feature still permits zoom');
  },
} satisfies BrowserCaseModule;
