import type { Map as GLMap, MapGeoJSONFeature } from 'maplibre-gl';
import { DRAFT_ARROW_LAYER, DRAFT_GEOMETRY_LAYERS, DRAFT_LABEL_LAYER, DRAFT_SEGMENT_ARROW_LAYER, DRAFT_SOURCE } from './drawing-display';
import type { EntityRuntime } from './entity-runtime';
import { RidgelineError } from './errors';
import { drawsPaint, nativeDefaults } from './feature-style';
import type { resolveNativeAppearance } from './feature-style';
import { iconArtworkTest } from './icon-picking';
import { FEATURE_SOURCE } from './maplibre-feature-publication';
import { projectedVisibility } from './projected-visibility';
import type { FeatureStyle, Properties, ViewportEvents } from './types';

type VisibleChange = ViewportEvents<Properties>['visiblechange'];
type Appearance = ReturnType<typeof resolveNativeAppearance>;
const draftLayers = new Set<string>([...DRAFT_GEOMETRY_LAYERS, DRAFT_LABEL_LAYER, DRAFT_ARROW_LAYER, DRAFT_SEGMENT_ARROW_LAYER]);

type Options<P extends Properties> = {
  map: GLMap;
  layerIds: readonly string[];
  diagnostic(error: RidgelineError): void;
  available(): boolean;
  editing(): string | null;
  has(id: string): boolean;
  appearance(id: string): { style?: FeatureStyle; resolved: Appearance };
  nativeHitIsDisplayed(hit: MapGeoJSONFeature, id: string): boolean;
  entities(): EntityRuntime<P>;
  onRemoval(listener: () => void): () => void;
  changed(change: VisibleChange, current: () => boolean): void;
};

function circleRadius(appearance: Appearance) {
  const stroke = drawsPaint({ color: appearance.circleStrokeColor, size: appearance.circleStrokeWidth });
  return stroke ? appearance.circleRadius + appearance.circleStrokeWidth
    : drawsPaint({ color: appearance.circleColor }) ? appearance.circleRadius : 0;
}

/** Draft paint comes from a separate source that publishes its own styled geometry. */
function draftHitDraws(hit: MapGeoJSONFeature) {
  const { layer, properties } = hit;
  switch (layer.type) {
    case 'circle': return drawsPaint({ color: properties.color });
    case 'line': return drawsPaint({ color: properties.color, size: properties.width });
    case 'fill': return drawsPaint({ color: properties.fill, opacity: properties.opacity });
    case 'symbol': return layer.id === DRAFT_LABEL_LAYER || drawsPaint({ color: properties.color });
    default: return false;
  }
}

export function createVisibleFeatures<P extends Properties>(options: Options<P>) {
  const { map } = options;
  let stopTracking: (() => void) | undefined;

  function read() {
    if (!options.available()) return [];
    const canvas = map.getCanvas();
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return [];
    const rectangle = { minX: 0, minY: 0, maxX: width, maxY: height };
    const projectGeometry = map._camera.transform.getClippingPlane() !== null || Boolean(map.getTerrain());
    const editing = options.editing();
    const ids = new Set<string>();
    const layers = (editing ? [...options.layerIds, ...draftLayers] : options.layerIds).filter(id => {
      const layer = map.getLayer(id);
      return layer && (!projectGeometry || layer.type === 'symbol');
    });
    const iconIntersects = iconArtworkTest(map, rectangle);
    for (const hit of map.queryRenderedFeatures({ layers })) {
      const id = hit.properties?._rl_feature_id;
      if (typeof id !== 'string' || ids.has(id) || !options.has(id)) continue;
      if (draftLayers.has(hit.layer.id)) {
        if (id === editing && draftHitDraws(hit)) ids.add(id);
        continue;
      }
      if (!options.nativeHitIsDisplayed(hit, id)) continue;
      const { style, resolved } = options.appearance(id);
      switch (hit.layer.id) {
        case 'rl:icons':
        case 'rl:map-icons':
          if (drawsPaint({ opacity: resolved.iconOpacity }) && iconIntersects(hit)) ids.add(id);
          break;
        case 'rl:labels':
          if (drawsPaint({ color: resolved.labelColor }) || drawsPaint({
            color: style?.labelStyle?.haloColor ?? nativeDefaults.labelHaloColor,
            size: style?.labelStyle?.haloWidth ?? nativeDefaults.labelHaloWidth,
          })) ids.add(id);
          break;
        case 'rl:arrowheads':
          if (drawsPaint({ color: hit.properties.color })) ids.add(id);
          break;
        case 'rl:points':
          if (circleRadius(resolved) > 0) ids.add(id);
          break;
        case 'rl:fill':
          if (drawsPaint({ opacity: resolved.fillOpacity, color: resolved.fillColor })) ids.add(id);
          break;
        case 'rl:line':
        case 'rl:dashed':
          if (drawsPaint({ size: resolved.lineWidth, color: resolved.lineColor })) ids.add(id);
          break;
      }
    }

    const entities = options.entities();
    if (projectGeometry) {
      const intersects = projectedVisibility(map, rectangle);
      for (const { geometry, properties } of map.querySourceFeatures(FEATURE_SOURCE)) {
        const id = properties?._rl_feature_id;
        if (typeof id !== 'string' || ids.has(id) || !options.has(id) || id === editing || properties._rl_hidden === true) continue;
        const { resolved } = options.appearance(id);
        if (geometry.type === 'Point') {
          const representation = entities.getState(id)?.representation;
          if (properties._rl_airborne || properties._rl_circle_visible === false || representation === 'model' || representation === 'withheld') continue;
          const radius = circleRadius(resolved);
          if (radius && intersects(geometry, { radius })) ids.add(id);
        } else {
          const lineWidth = drawsPaint({ size: resolved.lineWidth, color: resolved.lineColor }) ? resolved.lineWidth : 0;
          const fill = (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon')
            && drawsPaint({ opacity: resolved.fillOpacity, color: resolved.fillColor });
          if ((lineWidth || fill) && intersects(geometry, { lineWidth, fill })) ids.add(id);
        }
      }
      if (editing && options.has(editing) && !ids.has(editing) && map.getSource(DRAFT_SOURCE)) {
        for (const { geometry, properties } of map.querySourceFeatures(DRAFT_SOURCE)) {
          if (properties._rl_feature_id !== editing) continue;
          const lineWidth = drawsPaint({ color: properties.color }) && typeof properties.width === 'number' ? properties.width : 0;
          const fill = properties.opacity > 0 && drawsPaint({ color: properties.fill });
          const radius = geometry.type === 'Point' && drawsPaint({ color: properties.color }) ? 4 : 0;
          if ((geometry.type === 'Point' ? radius : lineWidth || fill) && intersects(geometry, { lineWidth, fill, radius })) {
            ids.add(editing);
            break;
          }
        }
      }
    }
    if (entities.attached) for (const { entityId } of entities.query(rectangle, 'visibility')) {
      if (options.has(entityId)) ids.add(entityId);
    }
    return [...ids].sort();
  }

  function reportError(operation: 'getVisibleFeatures' | 'visiblechange', cause: unknown) {
    if (cause instanceof RidgelineError) return cause;
    const error = new RidgelineError('ASSET_FAILED', 'Unable to query visible features.', { operation, recoverable: true }, cause);
    options.diagnostic(error);
    return error;
  }

  function source() {
    return options.available() ? map.getSource(FEATURE_SOURCE) : undefined;
  }

  function start() {
    if (stopTracking) return;
    let previous: Set<string>;
    let displaySource: ReturnType<typeof source>;
    let displayTransform: typeof map._camera.transform;
    let frame: number | undefined;
    const current = () => stopTracking === stop;

    function schedule() {
      if (current() && frame === undefined) frame = requestAnimationFrame(reportVisibleChange);
    }
    function onRender() {
      if (!current()) return;
      try {
        const nextSource = source(), transform = map._camera.transform;
        // Source readiness can precede symbol placement after replacing a style.
        if (nextSource && (nextSource !== displaySource || transform !== displayTransform) &&
          map.isSourceLoaded(FEATURE_SOURCE) && !map._placementDirty) {
          displaySource = nextSource;
          displayTransform = transform;
        }
        schedule();
      } catch (cause) { reportError('visiblechange', cause); }
    }

    function reportVisibleChange() {
      frame = undefined;
      if (!current()) return;
      try {
        const nextSource = source();
        const canQuery = nextSource && nextSource === displaySource && map._camera.transform === displayTransform;
        // An accepted removal still takes effect while a source is loading.
        let ids = canQuery ? read() : [...previous].filter(options.has);
        const editing = options.editing();
        if (editing && previous.has(editing) && options.has(editing) && !ids.includes(editing) &&
          map.getSource(DRAFT_SOURCE) && !map.isSourceLoaded(DRAFT_SOURCE)) ids = [...ids, editing].sort();
        if (!current() || (ids.length === previous.size && ids.every(id => previous.has(id)))) return;
        const next = new Set(ids);
        const entered = ids.filter(id => !previous.has(id));
        const left = [...previous].filter(id => !next.has(id));
        previous = next;
        options.changed({ ids, entered, left }, current);
      } catch (cause) { reportError('visiblechange', cause); }
    }

    let offRemoval: (() => void) | undefined;
    let renderSubscription: { unsubscribe(): void } | undefined;
    function stop() {
      stopTracking = undefined;
      if (frame !== undefined) cancelAnimationFrame(frame);
      offRemoval?.();
      renderSubscription?.unsubscribe();
    }
    try {
      previous = new Set(read());
      displaySource = source();
      displayTransform = map._camera.transform;
      offRemoval = options.onRemoval(schedule);
      renderSubscription = map.on('render', onRender);
      stopTracking = stop;
    } catch (cause) {
      stop();
      throw reportError('visiblechange', cause);
    }
  }

  return {
    query() {
      try { return read(); }
      catch (cause) { throw reportError('getVisibleFeatures', cause); }
    },
    start,
    stop() { stopTracking?.(); },
  };
}
