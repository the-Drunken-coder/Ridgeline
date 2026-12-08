import { LngLat, MercatorCoordinate, Point } from 'maplibre-gl';
import type { Map as GLMap } from 'maplibre-gl';
import type { Geometry, Position } from 'geojson';
import { circleIntersectsRectangle, clipToRectangle, expandRectangle } from './screen-rectangle';
import type { ScreenRectangle } from './screen-rectangle';

type GeometryPaint = { radius?: number; lineWidth?: number; fill?: boolean };

function contains(ring: Position[], lng: number, lat: number) {
  let inside = false;
  let previous = ring.at(-1);
  for (const current of ring) {
    if (previous) {
      const [ax = 0, ay = 0] = previous, [bx = 0, by = 0] = current;
      if ((ay > lat) !== (by > lat) && lng < ax + (bx - ax) * (lat - ay) / (by - ay)) inside = !inside;
    }
    previous = current;
  }
  return inside;
}

/** Screen tests for source geometry when unprojecting the canvas would pick the wrong surface. */
export function projectedVisibility(map: GLMap, rectangle: ScreenRectangle) {
  const transform = map._camera.transform;
  const globe = transform.getClippingPlane() !== null;
  const terrain = map.getTerrain();
  const worlds = map.coveringTiles({ tileSize: 512, maxzoom: 0 }).map(tile => tile.toUnwrapped());
  const step = Math.min(1 / 128, 32 / transform.worldSize);
  const { minX, minY, maxX, maxY } = rectangle;
  const samples = [new Point((minX + maxX) / 2, (minY + maxY) / 2), map.project(map.getCenter())]
    .filter(point => point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY && transform.isPointOnMapSurface(point))
    .map(point => transform.screenPointToLocation(point));

  function intersects(geometry: Geometry, paint: GeometryPaint): boolean {
    const boundary = paint.lineWidth ? expandRectangle(rectangle, paint.lineWidth / 2) : rectangle;
    return worlds.some(tile => {
      function project(coordinate: MercatorCoordinate) {
        const elevation = terrain ? map.queryTerrainElevation(coordinate.toLngLat()) ?? 0 : undefined;
        const projected = transform.projectTileCoordinates(coordinate.x * 8192, coordinate.y * 8192, tile, elevation);
        if (projected.isOccluded || projected.signedDistanceFromCamera <= 0) return;
        const { x, y } = projected.point;
        return { x: (x + 1) * transform.width / 2, y: (1 - y) * transform.height / 2, depth: projected.signedDistanceFromCamera };
      }
      const coordinate = ([lng = 0, lat = 0]: Position) => MercatorCoordinate.fromLngLat(new LngLat(lng, lat));
      function path(points: Position[]) {
        let start: MercatorCoordinate | undefined;
        for (const position of points) {
          const end = coordinate(position);
          if (start) {
            const dx = end.x - start.x, dy = end.y - start.y;
            const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / step));
            let previous = project(start);
            for (let i = 1; i <= steps; i++) {
              const current = project(new MercatorCoordinate(start.x + dx * i / steps, start.y + dy * i / steps));
              if (current && previous && clipToRectangle([previous, current], boundary).length) return true;
              if ((current && circleIntersectsRectangle(current, 0, boundary)) ||
                  (previous && circleIntersectsRectangle(previous, 0, boundary))) return true;
              previous = current;
            }
          }
          start = end;
        }
        return false;
      }
      function polygon(rings: Position[][]) {
        if (rings.some(path)) return true;
        return paint.fill && samples.some(({ lng, lat }) => {
          const local = globe ? lng + Math.round(((rings[0]?.[0]?.[0] ?? 0) - lng) / 360) * 360 : lng - 360 * tile.wrap;
          return rings.reduce((inside, ring) => contains(ring, local, lat) ? !inside : inside, false);
        });
      }
      switch (geometry.type) {
        case 'Point': {
          const center = project(coordinate(geometry.coordinates));
          return Boolean(center && circleIntersectsRectangle(center,
            (paint.radius ?? 0) * transform.cameraToCenterDistance / center.depth, rectangle));
        }
        case 'LineString': return path(geometry.coordinates);
        case 'MultiLineString': return geometry.coordinates.some(path);
        case 'Polygon': return Boolean(polygon(geometry.coordinates));
        case 'MultiPolygon': return geometry.coordinates.some(polygon);
        default: return false;
      }
    });
  }
  return intersects;
}
