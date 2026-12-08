import type { MapGeoJSONFeature } from 'maplibre-gl';
import { drawsPaint } from './feature-style';

export const DRAFT_SOURCE = 'rl:draft';
export const DRAFT_GEOMETRY_LAYERS = ['rl:draft-fill', 'rl:draft-line', 'rl:draft-points', 'rl:draft-active-segment'] as const;
export const DRAFT_LABEL_LAYER = 'rl:draft-label';
export const DRAFT_ARROW_LAYER = 'rl:draft-arrow';
export const DRAFT_SEGMENT_ARROW_LAYER = 'rl:draft-segment-arrow';

export const DRAFT_PAINT_KEYS = { color: 'color', width: 'width', fill: 'fill', opacity: 'opacity' } as const;
export const DRAFT_POINT_RADIUS = 4;

export function draftHitDraws({ layer, properties }: MapGeoJSONFeature) {
  switch (layer.type) {
    case 'circle': return drawsPaint({ color: properties[DRAFT_PAINT_KEYS.color] });
    case 'line': return drawsPaint({ color: properties[DRAFT_PAINT_KEYS.color], size: properties[DRAFT_PAINT_KEYS.width] });
    case 'fill': return drawsPaint({ color: properties[DRAFT_PAINT_KEYS.fill], opacity: properties[DRAFT_PAINT_KEYS.opacity] });
    case 'symbol': return layer.id === DRAFT_LABEL_LAYER || drawsPaint({ color: properties.color });
    default: return false;
  }
}

export function projectedDraftPaint({ geometry, properties }: Pick<MapGeoJSONFeature, 'geometry' | 'properties'>) {
  const color = properties[DRAFT_PAINT_KEYS.color];
  const width = properties[DRAFT_PAINT_KEYS.width];
  const lineWidth = drawsPaint({ color }) && typeof width === 'number' ? width : 0;
  const fill = properties[DRAFT_PAINT_KEYS.opacity] > 0 && drawsPaint({ color: properties[DRAFT_PAINT_KEYS.fill] });
  const radius = geometry.type === 'Point' && drawsPaint({ color }) ? DRAFT_POINT_RADIUS : 0;
  if (geometry.type === 'Point' ? radius : lineWidth || fill) return { lineWidth, fill, radius };
}
