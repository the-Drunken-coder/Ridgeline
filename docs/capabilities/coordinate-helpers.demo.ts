import { formatCoordinate, parseCoordinate, type CoordinateFormat } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mapReadout, showDrawingArea } from './support/drawing-map';

function format(values: OptionValues): CoordinateFormat {
  return values.format === 'dms' ? 'dms' : values.format === 'ddm' ? 'ddm' : 'dd';
}

export default {
  options: [
    { kind: 'select', id: 'position', label: 'Position', initial: '6.861 E, 45.927 N',
      choices: [['6.861 E, 45.927 N', 'West point'], ['6.88 E, 45.92 N', 'East point']] },
    { kind: 'select', id: 'format', label: 'Coordinate format', initial: 'dd',
      choices: [['dd', 'Decimal degrees'], ['ddm', 'Degrees and minutes'], ['dms', 'Degrees, minutes and seconds']] },
  ],
  events: ['datachange', 'click'],
  mount(viewport, { values, signal, onChange }) {
    showDrawingArea(viewport, signal);
    const output = mapReadout(viewport, 'Formatted position', signal);
    signal.addEventListener('abort', () => viewport.remove(['position']), { once: true });
    function show(next: OptionValues) {
      const coordinates = parseCoordinate(String(next.position));
      output.value = formatCoordinate(coordinates, { format: format(next) });
      viewport.upsert([{ type: 'Feature', id: 'position', properties: { name: output.value },
        geometry: { type: 'Point', coordinates } }]);
    }
    show(values);
    onChange(show);
    return next => `import { formatCoordinate, parseCoordinate } from 'ridgeline-map';

const coordinates = parseCoordinate('${next.position}');
const label = formatCoordinate(coordinates, { format: '${format(next)}' });
viewport.upsert([{ type: 'Feature', id: 'position', properties: { name: label },
  geometry: { type: 'Point', coordinates } }]);`;
  },
} satisfies CapabilityDemo;
