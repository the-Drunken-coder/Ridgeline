import { geographicBearing, geographicDestination, geographicDistance, measureDrawing, shapeGeometry,
  type DrawingPosition, type DrawingShape } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mapReadout, showDrawingArea } from './support/drawing-map';

export default {
  options: [{ kind: 'range', id: 'radius', label: 'Radius (m)', initial: 600, min: 200, max: 1200, step: 100 }],
  events: ['datachange'],
  mount(viewport, { values, signal, onChange }) {
    showDrawingArea(viewport, signal);
    const output = mapReadout(viewport, 'Circle measurements', signal);
    const center: DrawingPosition = [6.869, 45.924];
    signal.addEventListener('abort', () => viewport.remove(['circle', 'radius']), { once: true });
    function measure(next: OptionValues) {
      const radius = Number(next.radius);
      const shape: DrawingShape = { kind: 'circle', center, radius };
      const east = geographicDestination(center, radius, 90);
      const { length, area } = measureDrawing(shape);
      viewport.upsert([
        { type: 'Feature', id: 'circle', geometry: shapeGeometry(shape), properties: {} },
        { type: 'Feature', id: 'radius', geometry: shapeGeometry({ kind: 'line', vertices: [center, east] }), properties: {} },
      ]);
      output.value = `Radius: ${Math.round(geographicDistance(center, east))} m at ${Math.round(geographicBearing(center, east))}° · Perimeter: ${Math.round(length)} m · Area: ${((area ?? 0) / 1e6).toFixed(2)} km²`;
    }
    measure(values);
    onChange(measure);
    return next => `import { geographicBearing, geographicDestination, geographicDistance,
  measureDrawing, shapeGeometry, type DrawingShape } from 'ridgeline-map';

const circle: DrawingShape = { kind: 'circle', center: [6.869, 45.924], radius: ${next.radius} };
const east = geographicDestination(circle.center, circle.radius, 90);
const distance = geographicDistance(circle.center, east);
const bearing = geographicBearing(circle.center, east);
const { length, area } = measureDrawing(circle);
viewport.upsert([
  { type: 'Feature', id: 'circle', properties: {}, geometry: shapeGeometry(circle) },
  { type: 'Feature', id: 'radius', properties: {},
    geometry: shapeGeometry({ kind: 'line', vertices: [circle.center, east] }) },
]);`;
  },
} satisfies CapabilityDemo;
