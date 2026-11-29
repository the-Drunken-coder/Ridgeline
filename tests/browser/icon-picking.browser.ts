import { attachInteractions, createViewport } from '@ridgeline/map';
import type { MapFeature, Viewport } from '@ridgeline/map';
import type { BrowserCaseModule } from './context';
import { captureMapPixels, pixelToCss } from './browser-observation';
import { createEntityViewport } from './entity-viewport';
import { solidGlb } from './model-fixtures';
import { browserKey, check, pixelAt, point, pointer, style } from './helpers';

function arrow() {
  const image = new ImageData(16, 16);
  for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
    if (Math.abs(x - y) < 2) image.data.set([0, 0, 255, 255], 4 * (y * image.width + x));
  }
  return image;
}

async function idle(viewport: Viewport) {
  await new Promise<void>(resolve => {
    viewport.map.once('idle', () => resolve());
    viewport.map.triggerRepaint();
  });
}

async function colorCenter(viewport: Viewport, channel: 'blue' | 'red') {
  const image = await captureMapPixels(viewport);
  let x = 0, y = 0, count = 0;
  for (let i = 0; i < image.bytes.length; i += 4) {
    const [r, g, b] = image.bytes.subarray(i, i + 3);
    if (channel === 'blue' ? b! > 200 && r! < 50 && g! < 50 : r! > 200 && g! < 50 && b! < 50) {
      const p = pixelToCss(image, { x: i / 4 % image.width, y: Math.floor(i / 4 / image.width) });
      x += p.x; y += p.y; count++;
    }
  }
  check(count >= 5, 'Expected visible ' + channel + ' artwork');
  return { x: x / count, y: y / count };
}

export const iconPickingCases = {
  "Icon-only points keep an exact pointer target through feedback": async ({ container, own }) => {
    const viewport = own(createViewport({ container, basemap: style('#ffffff'), camera: { center: [0, 0], zoom: 14 },
      style: () => ({ icon: 'arrow', circleVisible: false, pickRadius: 36, radius: 10, color: '#ff0000', label: '',
        selected: { radius: 40 }, hover: { radius: 40 } }) }));
    await viewport.ready;
    viewport.registerIcon('arrow', { image: arrow() });
    viewport.upsert([point('arrow')]);
    await idle(viewport);
    const center = viewport.map.project([0, 0]);
    const offset = (x: number, y: number) => ({ x: center.x + x, y: center.y + y });
    const read = (x: number, y: number) => pixelAt(viewport, viewport.map.unproject([center.x + x, center.y + y]).toArray(), 8000, 'arrow pixels');
    const blue = await read(0, 0);
    check(blue.blue > 200 && blue.red < 50, 'Registered diagonal icon must be visible');
    const { browserDrag } = window;
    if (!browserDrag) throw new Error('Right-click bridge unavailable');
    let clicked: string | undefined, menu: string | undefined, hovered = '';
    viewport.on('click', event => { clicked = event.features.map(feature => feature.id).join(); });
    viewport.on('hover', event => { hovered = event.features[0]?.id ?? ''; });
    viewport.on('contextmenu', event => { menu = event.features.map(feature => feature.id).join(); });
    for (const state of ['base', 'hover', 'selected']) {
      viewport.preview(state === 'hover' ? 'arrow' : null);
      viewport.setSelection(state === 'selected' ? ['arrow'] : []);
      await idle(viewport);
      for (const x of [5, 10]) {
        const color = await read(x, -2);
        check(Math.min(color.red, color.green, color.blue) > 245, state + ' revealed circle paint under or around the icon');
      }
    }
    for (const [dx, dy, expected] of [[25, 25, 'arrow'], [26, 26, ''], [35, 0, 'arrow'], [37, 0, '']] as const) {
      const position = offset(dx, dy);
      await pointer('move', position);
      await pointer('click', position);
      const box = viewport.map.getCanvas().getBoundingClientRect();
      await browserDrag(box.left + position.x, box.top + position.y, box.left + position.x, box.top + position.y, 'right');
      check(hovered === expected && clicked === expected && menu === expected,
        'At ' + [dx, dy] + ' expected "' + expected + '", got hover/click/menu ' + [hovered, clicked, menu]);
    }
    check(!viewport.queryFeatures([offset(20, 20), offset(24, 24)]).features.length, 'Rectangle included an invisible margin');
  },
  "Icon-only points rank visible artwork through transparent corners": async ({ container, own }) => {
    // Keep both symbols in one tile so viewport-Y ordering controls their overlap.
    const location: [number, number] = [0.01, 0.01];
    let pickRadius = 36, scaled = false;
    const viewport = own(createViewport({ container, basemap: style('#ffffff'), camera: { center: location, zoom: 14 },
      style: feature => feature.id === 'arrow'
        ? { icon: 'arrow', circleVisible: false, pickRadius, iconSize: scaled ? 8 : 1, iconRotation: scaled ? 90 : 0, selected: { iconOpacity: .05 }, label: '' }
        : { icon: 'red', circleVisible: false, pickRadius, iconSize: scaled ? 40 : 1, label: '' } }));
    await viewport.ready;
    viewport.registerIcon('arrow', { image: arrow() });
    const center = viewport.map.project(location);
    const red = new ImageData(4, 4);
    for (let i = 0; i < red.data.length; i += 4) red.data.set([255, 0, 0, 255], i);
    viewport.registerIcon('red', { image: red });
    const under = { x: center.x + 5, y: center.y - 5 };
    const dot: MapFeature = { ...point('dot'), geometry: { type: 'Point', coordinates: viewport.map.unproject([under.x, under.y]).toArray() } };
    viewport.upsert([{ ...point('arrow'), geometry: { type: 'Point', coordinates: location } }, dot]);
    await idle(viewport);
    let hovered = '';
    viewport.on('hover', event => { hovered = event.features[0]?.id ?? ''; });
    const ui = attachInteractions(viewport, { hover: false });
    const verify = async (position: { x: number; y: number }, first: string, second: string) => {
      await pointer('move', position);
      check(hovered === first, 'Wrong hover winner at ' + JSON.stringify(position) + ': ' + hovered);
      await pointer('click', position);
      const choices = [...container.querySelectorAll<HTMLElement>('.rl-picker [data-feature-id]')].map(el => el.dataset.featureId);
      check(choices.join() === [first, second].join(), 'Unexpected picker choices: ' + choices);
      check(viewport.getSelection().length === 0, 'Opening picker changed consumer selection');
      await browserKey('Escape');
    };
    try {
      const color = await pixelAt(viewport, viewport.map.unproject([under.x, under.y]).toArray(), 8000, 'dot through transparent corner');
      check(color.red > 200 && color.blue < 50, 'Dot was not visible through the transparent corner');
      await verify(under, 'dot', 'arrow');
      await verify(center, 'arrow', 'dot');
      await verify({ x: under.x + 4, y: under.y }, 'arrow', 'dot');
      await verify({ x: center.x + 25, y: center.y }, 'arrow', 'dot');
      pickRadius = 1;
      viewport.refreshStyles();
      await idle(viewport);
      await verify({ x: under.x + 1.5, y: under.y }, 'dot', 'arrow');

      const halfBlue = new ImageData(16, 16);
      for (let i = halfBlue.data.length / 2; i < halfBlue.data.length; i += 4) halfBlue.data.set([0, 0, 255, 255], i);
      scaled = true;
      viewport.registerIcon('arrow', { image: halfBlue });
      viewport.refreshStyles();
      await idle(viewport);
      const edge = { x: center.x + 1, y: center.y + 10 };
      const blend = await pixelAt(viewport, viewport.map.unproject([edge.x, edge.y]).toArray(), 8000, 'filtered icon edge');
      check(blend.red > 20 && blend.blue > 20, 'Expected visible blue blended over red');
      await verify(edge, 'arrow', 'dot');
      await verify({ x: center.x + 10, y: edge.y }, 'dot', 'arrow');
      let ids: string[] = [];
      viewport.on('click', e => { ids = e.features.map(feature => feature.id); });
      const clear = { x: center.x + 50, y: edge.y };
      await pointer('move', clear);
      await pointer('click', clear);
      check(hovered === 'dot' && ids.join() === 'dot', 'Transparent region contributed a hit outside both targets: ' + ids);
      viewport.setSelection(['arrow']);
      await idle(viewport);
      const discarded = { x: center.x - 15, y: edge.y };
      const pixel = await pixelAt(viewport, viewport.map.unproject([discarded.x, discarded.y]).toArray(), 8000, 'shader-discarded icon');
      check(pixel.red > 245 && pixel.blue < 10, 'Expected only red under the discarded icon');
      await pointer('move', discarded);
      await pointer('click', discarded);
      check(hovered === 'dot' && ids[0] === 'dot', 'Discarded icon won over visible artwork');
    } finally { ui.destroy(); }
  },
  "Icon-only points retain transformed artwork and retire hidden targets": async ({ container, own, until }) => {
    let missing = false, hidden = false, oversized = false;
    const basemap = style('#ffffff');
    basemap.glyphs = new URL('../fixtures/noto-sans/0-255.pbf', import.meta.url).href + '?fontstack={fontstack}&range={range}';
    const viewport = own(createViewport({ container, basemap, camera: { center: [0, 0], zoom: 14 },
      style: () => ({ icon: missing ? 'absent' : 'arrow', iconSize: oversized ? 512 : 4, iconRotation: oversized ? 0 : 90, iconAnchor: oversized ? 'left' : 'bottom',
        circleVisible: false, pickRadius: 15, label: 'LABEL', labelStyle: { color: '#ff0000', offset: [0, 6] },
        selected: { iconOpacity: hidden ? 0 : 1, labelColor: '#ff0000' } }) }));
    await viewport.ready;
    viewport.registerIcon('arrow', { image: arrow() });
    viewport.upsert([point('subject')]);
    await idle(viewport);
    let clicked = '';
    viewport.on('click', e => { clicked = e.features.map(feature => feature.id).join(); });
    const painted = await colorCenter(viewport, 'blue');
    const origin = viewport.map.project([0, 0]);
    check(Math.hypot(origin.x - painted.x, origin.y - painted.y) > 25, 'Transformed artwork must extend beyond target');
    await pointer('click', painted);
    check(clicked === 'subject', 'Transformed artwork outside the radius lost its hit');
    for (const mode of ['zero opacity', 'missing']) {
      hidden = mode === 'zero opacity'; missing = mode === 'missing';
      viewport.setSelection(['subject']); viewport.refreshStyles();
      await until(() => viewport.map.querySourceFeatures('rl:features').some(feature =>
        feature.properties._rl_feature_id === 'subject' && feature.properties._rl_icon === (missing ? '' : 'rl:icon:arrow')
        && feature.properties._rl_selected_iconOpacity === (hidden ? 0 : 1)), mode + ' style publication');
      await idle(viewport);
      await pointer('click', origin);
      check(clicked === '', mode + ' retained a hidden pointer target');
      await pointer('click', await colorCenter(viewport, 'red'));
      check(clicked === 'subject', mode + ' removed the independently visible label hit');
    }
    missing = hidden = false;
    oversized = true;
    const large = new ImageData(2, 2);
    large.data.set([0, 0, 255, 255], 4);
    large.data.set([0, 0, 255, 255], 12);
    viewport.registerIcon('arrow', { image: large });
    viewport.refreshStyles();
    await until(() => viewport.map.querySourceFeatures('rl:features').some(feature =>
      feature.properties._rl_feature_id === 'subject' && feature.properties._rl_icon_size === 512), 'oversized icon publication');
    await idle(viewport);
    const enlarged = { x: origin.x + 200, y: origin.y };
    const color = await pixelAt(viewport, viewport.map.unproject([enlarged.x, enlarged.y]).toArray(), 8000, 'packed icon scale');
    check(color.blue > color.red + 30, 'Expected visible blue at the rendered symbol scale');
    await pointer('click', enlarged);
    check(clicked === 'subject', 'Missed enlarged icon artwork');
  },
  "Icon-only points follow airborne altitude and retire the margin on model switch": async ({ container, own, until }) => {
    const viewport = own(createEntityViewport({ container, basemap: style('#ffffff'), camera: { center: [0, 0], zoom: 17, pitch: 50 },
      elevationSampler: { sample: () => 0 }, entityModels: { switchDistanceMeters: 1e7, deadZoneMeters: 0, minimumSizePixels: 4 },
      style: () => ({ icon: 'arrow', circleVisible: false, radius: 8, pickRadius: 42, color: '#ff0000', label: '' }) }));
    await viewport.ready;
    viewport.registerIcon('arrow', { image: arrow() });
    viewport.upsert([{ ...point('air'), entity: { altitude: { reference: 'ground', meters: 60 }, heading: 0, model: { id: 'body' } } }]);
    await until(() => viewport.getEntityState('air')?.representation === 'icon', 'Airborne icon publication');
    await idle(viewport);
    const air = await colorCenter(viewport, 'blue'), ground = viewport.map.project([0, 0]);
    check(ground.y - air.y > 42, 'Airborne target must be visibly separate from ground');
    let clicked = '';
    viewport.on('click', e => { clicked = e.features.map(feature => feature.id).join(); });
    const margin = { x: air.x + 39, y: air.y };
    await pointer('click', margin); check(clicked === 'air', 'Airborne margin missed at displayed altitude');
    await pointer('click', ground); check(clicked === '', 'Airborne margin remained at ground position');
    viewport.map.jumpTo({ center: [178, 0], zoom: 0, pitch: 0 });
    await idle(viewport);
    for (const longitude of [0, 360]) {
      const copy = viewport.map.project([longitude, 0]);
      await pointer('click', copy);
      check(clicked === 'air', 'Expected a visible airborne icon on world copy at ' + longitude);
      await pointer('click', { x: copy.x + 30, y: copy.y });
      check(clicked === 'air', 'Missing airborne margin on world copy at ' + longitude);
      await pointer('click', { x: copy.x - 45, y: copy.y });
      check(clicked === '', 'Airborne margin exceeded its radius on world copy at ' + longitude);
    }
    viewport.map.jumpTo({ center: [0, 0], zoom: 17, pitch: 50 });
    await idle(viewport);
    await viewport.registerModel('body', { bytes: solidGlb() });
    await until(() => viewport.getEntityState('air')?.representation === 'model', 'Model replaces airborne icon');
    await idle(viewport);
    await pointer('click', margin); check(clicked === '', 'Model inherited invisible icon margin');
    await pointer('click', air); check(clicked === 'air', 'Displayed model lost its own picking');

    const groundAt = (dx: number, dy: number) => viewport.map.unproject([air.x + dx, air.y + dy]).toArray();
    viewport.upsert([
      { ...point('area'), geometry: { type: 'Polygon', coordinates: [[
        groundAt(-20, -20), groundAt(20, -20), groundAt(20, 20), groundAt(-20, 20), groundAt(-20, -20),
      ]] } },
      { ...point('neighbor'), geometry: { type: 'Point', coordinates: groundAt(30, 0) } },
    ]);
    await idle(viewport);
    await pointer('click', air);
    check(clicked === 'air,area,neighbor', 'Model, ground area and neighboring margin were ordered as ' + clicked);
  },
} satisfies BrowserCaseModule;
