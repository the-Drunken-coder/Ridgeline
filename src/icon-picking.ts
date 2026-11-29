import { MercatorCoordinate } from 'maplibre-gl';
import type { Map as GLMap, MapGeoJSONFeature, OverscaledTileID } from 'maplibre-gl';

type Point = { x: number; y: number };

/** Read the installed texture through the same anchor, rotation and projection used by the symbol. */
export function iconPaintTest(map: GLMap, pointer: Point, longitude: number) {
  let worldTiles: OverscaledTileID[] | undefined;
  return (hit: MapGeoJSONFeature) => {
    const properties = hit.properties;
    const image = map.getImage(properties._rl_icon);
    if (!image || hit.geometry.type !== 'Point') return false;
    const [lng, lat] = hit.geometry.coordinates;
    if (lng === undefined || lat === undefined) return false;
    const location = MercatorCoordinate.fromLngLat([lng, lat]);
    worldTiles ??= map.coveringTiles({ tileSize: 512, maxzoom: 0 });
    const wrap = Math.round((longitude - lng) / 360);
    const tile = (worldTiles.find(tile => tile.wrap === wrap) ?? worldTiles[0])?.toUnwrapped();
    if (!tile) return false;

    // MapLibre tile coordinates span 8192 units. Project at the symbol's
    // displayed elevation, including the terrain under its anchor.
    const transform = map._camera.transform;
    const tileExtent = 8192;
    const x = location.x * tileExtent, y = location.y * tileExtent;
    const elevation = (map.queryTerrainElevation([lng, lat]) ?? 0) + properties._rl_height;
    const project = (u: number, v: number) => transform.projectTileCoordinates(u, v, tile, elevation);
    const origin = project(x, y);
    if (origin.isOccluded || origin.signedDistanceFromCamera <= 0) return false;
    const depth = origin.signedDistanceFromCamera;
    const mapAligned = properties._rl_icon_alignment === 'map';
    const distanceRatio = mapAligned ? depth / transform.cameraToCenterDistance : transform.cameraToCenterDistance / depth;
    const scale = properties._rl_icon_size / image.pixelRatio * Math.min(4, .5 + .5 * distanceRatio);
    let dx = pointer.x - (origin.point.x + 1) * transform.width / 2;
    let dy = pointer.y - (1 - origin.point.y) * transform.height / 2;
    if (mapAligned) {
      const unit = tileExtent / transform.worldSize * transform.getPitchedTextCorrection(x, y, tile);
      const east = project(x + unit, y), south = project(x, y + unit);
      // Invert the pitched symbol plane at the pointer, retaining perspective.
      const basis = (p: typeof origin) => {
        const w = p.signedDistanceFromCamera / depth;
        return { x: (p.point.x - origin.point.x) * transform.width / 2 * w - dx * (w - 1),
          y: (origin.point.y - p.point.y) * transform.height / 2 * w - dy * (w - 1) };
      };
      const a = basis(east), b = basis(south), determinant = a.x * b.y - a.y * b.x;
      if (!determinant) return false;
      [dx, dy] = [(dx * b.y - dy * b.x) / determinant, (dy * a.x - dx * a.y) / determinant];
    }
    const radians = properties._rl_icon_rotation * Math.PI / 180;
    const anchor: string = properties._rl_icon_anchor;
    const { width, height, data } = image.data;
    const ox = anchor.includes('left') ? 0 : anchor.includes('right') ? width : width / 2;
    const oy = anchor.includes('top') ? 0 : anchor.includes('bottom') ? height : height / 2;
    const u = Math.floor(ox + (Math.cos(radians) * dx + Math.sin(radians) * dy) / scale);
    const v = Math.floor(oy + (Math.cos(radians) * dy - Math.sin(radians) * dx) / scale);
    return u >= 0 && v >= 0 && u < width && v < height && data[(v * width + u) * 4 + 3]! > 0;
  };
}
