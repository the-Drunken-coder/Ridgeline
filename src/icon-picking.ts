import { MercatorCoordinate } from 'maplibre-gl';
import type { Map as GLMap, MapGeoJSONFeature, OverscaledTileID } from 'maplibre-gl';
import { clipToRectangle } from './screen-rectangle';
import type { ScreenRectangle } from './screen-rectangle';

type Point = { x: number; y: number };
type WorldTile = ReturnType<OverscaledTileID['toUnwrapped']>;

function projectIcon(map: GLMap, hit: MapGeoJSONFeature, tile: WorldTile) {
  const properties = hit.properties;
  const image = map.getImage(properties._rl_icon);
  if (!image || hit.geometry.type !== 'Point') return;
  const [lng, lat] = hit.geometry.coordinates;
  if (lng === undefined || lat === undefined) return;
  const location = MercatorCoordinate.fromLngLat([lng, lat]);
  // MapLibre tile coordinates span 8192 units. Project at the symbol's
  // displayed elevation, including the terrain under its anchor.
  const transform = map._camera.transform;
  const tileExtent = 8192;
  const x = location.x * tileExtent, y = location.y * tileExtent;
  const elevation = (map.queryTerrainElevation([lng, lat]) ?? 0) + properties._rl_height;
  const project = (u: number, v: number) => transform.projectTileCoordinates(u, v, tile, elevation);
  const origin = project(x, y);
  if (origin.isOccluded || origin.signedDistanceFromCamera <= 0) return;
  const depth = origin.signedDistanceFromCamera;
  const mapAligned = properties._rl_icon_alignment === 'map';
  const distanceRatio = mapAligned ? depth / transform.cameraToCenterDistance : transform.cameraToCenterDistance / depth;
  // MapLibre packs data-driven symbol sizes in 1/128 increments, up to 255.
  const size = Math.min(255, Math.round(properties._rl_icon_size * 128) / 128);
  if (!size) return;
  const scale = size / image.pixelRatio * Math.min(4, .5 + .5 * distanceRatio);
  const cx = (origin.point.x + 1) * transform.width / 2, cy = (1 - origin.point.y) * transform.height / 2;
  const unit = mapAligned ? tileExtent / transform.worldSize * transform.getPitchedTextCorrection(x, y, tile) : 0;
  const basis = (p: typeof origin) => {
    const w = p.signedDistanceFromCamera / depth;
    return { x: (p.point.x - origin.point.x) * transform.width / 2 * w,
      y: (origin.point.y - p.point.y) * transform.height / 2 * w, dw: w - 1 };
  };
  const east = mapAligned ? basis(project(x + unit, y)) : undefined;
  const south = mapAligned ? basis(project(x, y + unit)) : undefined;
  const radians = properties._rl_icon_rotation * Math.PI / 180;
  const cos = Math.cos(radians), sin = Math.sin(radians);
  const anchor: string = properties._rl_icon_anchor;
  const { width, height, data } = image.data;
  const ox = anchor.includes('left') ? 0 : anchor.includes('right') ? width : width / 2;
  const oy = anchor.includes('top') ? 0 : anchor.includes('bottom') ? height : height / 2;
  function texturePoint(x: number, y: number) {
    let dx = x - cx, dy = y - cy;
    if (east && south) {
      const ax = east.x - dx * east.dw, ay = east.y - dy * east.dw;
      const bx = south.x - dx * south.dw, by = south.y - dy * south.dw;
      const determinant = ax * by - bx * ay;
      if (!determinant) return { x: NaN, y: NaN };
      [dx, dy] = [(dx * by - dy * bx) / determinant, (dy * ax - dx * ay) / determinant];
    }
    return { x: ox + (cos * dx + sin * dy) / scale, y: oy + (cos * dy - sin * dx) / scale };
  }
  function screenPoint(u: number, v: number) {
    const dx = ((u - ox) * cos - (v - oy) * sin) * scale;
    const dy = ((u - ox) * sin + (v - oy) * cos) * scale;
    if (!east || !south) return { x: cx + dx, y: cy + dy, depth };
    const w = 1 + dx * east.dw + dy * south.dw;
    return { x: cx + (dx * east.x + dy * south.x) / w,
      y: cy + (dx * east.y + dy * south.y) / w, depth: depth * w };
  }
  return { width, height, data, texturePoint, screenPoint };
}

/** Check the projected image quad, excluding the padding used for symbol placement. */
export function iconArtworkTest(map: GLMap, rectangle: ScreenRectangle) {
  let worldTiles: WorldTile[] | undefined;
  return (hit: MapGeoJSONFeature) => {
    worldTiles ??= map.coveringTiles({ tileSize: 512, maxzoom: 0 }).map(tile => tile.toUnwrapped());
    return worldTiles.some(tile => {
      const artwork = projectIcon(map, hit, tile);
      if (!artwork) return false;
      const { width, height, screenPoint } = artwork;
      const quad = [screenPoint(0, 0), screenPoint(width, 0), screenPoint(width, height), screenPoint(0, height)];
      const clipped = clipToRectangle(quad, rectangle);
      const origin = clipped[0];
      if (!origin || !clipped.some(point => point.depth > 0)) return false;
      return clipped.some((point, index) => {
        const next = clipped[index + 1];
        return next && Math.abs((point.x - origin.x) * (next.y - origin.y) - (point.y - origin.y) * (next.x - origin.x)) > 0;
      });
    });
  };
}

/** Read the installed texture through the same anchor, rotation and projection used by the symbol. */
export function iconPaintTest(map: GLMap, pointer: Point, longitude: number) {
  let worldTiles: OverscaledTileID[] | undefined;
  return (hit: MapGeoJSONFeature, tolerance = 0) => {
    if (hit.geometry.type !== 'Point') return false;
    const [lng] = hit.geometry.coordinates;
    if (lng === undefined) return false;
    worldTiles ??= map.coveringTiles({ tileSize: 512, maxzoom: 0 });
    const wrap = Math.round((longitude - lng) / 360);
    const tile = (worldTiles.find(tile => tile.wrap === wrap) ?? worldTiles[0])?.toUnwrapped();
    const artwork = tile && projectIcon(map, hit, tile);
    if (!artwork) return false;
    const { width, height, data, texturePoint } = artwork;

    const { x, y } = pointer;
    const corners = tolerance ? [texturePoint(x - tolerance, y - tolerance), texturePoint(x + tolerance, y - tolerance),
      texturePoint(x + tolerance, y + tolerance), texturePoint(x - tolerance, y + tolerance)] : [texturePoint(x, y)];
    // Linear texture filtering gives each texel positive weight within one texel of its center.
    // Intersect the projected gesture with each contributing row before reading alpha.
    const minY = Math.min(...corners.map(p => p.y)), maxY = Math.max(...corners.map(p => p.y));
    for (let row = Math.max(0, Math.floor(minY - .5)); row < height && row < maxY + .5; row++) {
      const low = row - .5, high = row + 1.5;
      if (minY >= high || maxY <= low) continue;
      let left = Infinity, right = -Infinity;
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i]!, b = corners[(i + 1) % corners.length]!;
        if (a.y >= low && a.y <= high) { left = Math.min(left, a.x); right = Math.max(right, a.x); }
        for (const edge of [low, high]) {
          if ((a.y < edge && b.y > edge) || (b.y < edge && a.y > edge)) {
            const u = a.x + (edge - a.y) * (b.x - a.x) / (b.y - a.y);
            left = Math.min(left, u); right = Math.max(right, u);
          }
        }
      }
      for (let col = Math.max(0, Math.floor(left - .5)); col < width && col < right + .5; col++) {
        if (left < col + 1.5 && data[(row * width + col) * 4 + 3]! > 0) return true;
      }
    }
    return false;
  };
}
