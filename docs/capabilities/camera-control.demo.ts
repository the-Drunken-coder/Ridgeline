import type { Viewport } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { restoreCameraOnExit } from './map-demo-view';

const views = {
  lake: { center: [6.15, 46.21], zoom: 12, pitch: 0, bearing: 0 },
  valley: { center: [6.87, 45.92], zoom: 13, pitch: 55, bearing: 35 },
} satisfies Record<string, Parameters<Viewport['setCamera']>[0]>;
const bounds: [[number, number], [number, number]] = [[6.14, 45.91], [6.88, 46.22]];

function view(values: OptionValues) {
  return values.view === 'lake' ? views.lake : views.valley;
}

export default {
  options: [
    { kind: 'select', id: 'view', label: 'Destination', initial: 'valley',
      choices: [['valley', 'Chamonix valley'], ['lake', 'Geneva lakefront'], ['both', 'Fit both places']] },
  ],
  events: ['camerachange'],
  mount(viewport, { values, signal, onChange }) {
    restoreCameraOnExit(viewport, signal);
    function apply(next: OptionValues) {
      if (next.view === 'both') viewport.fitBounds(bounds, { padding: 40 });
      else viewport.setCamera(view(next));
    }
    apply(values);
    onChange(apply);
    return next => next.view === 'both'
      ? `viewport.fitBounds(${JSON.stringify(bounds)}, { padding: 40 });`
      : `viewport.setCamera(${JSON.stringify(view(next), null, 2)});`;
  },
} satisfies CapabilityDemo;
