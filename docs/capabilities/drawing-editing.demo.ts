import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { shapeGeometry, type DrawingShape } from 'ridgeline-map';
import { drawingWorkbench } from './support/drawing-workbench';

function example(values: OptionValues): DrawingShape {
  const vertices: [number, number][] = [[6.855, 45.92], [6.868, 45.933], [6.883, 45.925]];
  return values.example === 'boundary' ? { kind: 'polygon', vertices } : { kind: 'line', vertices };
}

export default {
  options: [{ kind: 'select', id: 'example', label: 'Example to edit', initial: 'route',
    choices: [['route', 'Route'], ['boundary', 'Boundary']] }],
  events: ['selectionchange', 'datachange', 'interactionchange'],
  mount(viewport, { values, signal, onChange }) {
    const editor = drawingWorkbench(viewport, signal);
    const id = 'example-drawing';
    function show(next: OptionValues) {
      if (editor.getState().draft?.before?.id === id) editor.cancel();
      viewport.upsert([{ id, type: 'Feature', geometry: shapeGeometry(example(next)), properties: { name: 'Example drawing' } }]);
    }
    signal.addEventListener('abort', () => viewport.remove([id]), { once: true });
    show(values);
    onChange(show);
    return next => `import { attachDrawing, DRAWING_TOOLS, shapeGeometry } from 'ridgeline-map';

viewport.upsert([{ type: 'Feature', id: 'example-drawing', properties: {},
  geometry: shapeGeometry(${JSON.stringify(example(next))}) }]);

const editor = attachDrawing(viewport, {
  tools: DRAWING_TOOLS,
  createFeature: () => ({ id: crypto.randomUUID(), properties: {} }),
  submit: () => ({ accepted: true }),
});

editor.edit('example-drawing');
// Drag a handle on the map, then call await editor.finish().
// To create a new line, call editor.start('line').
// On unmount, call editor.destroy().`;
  },
} satisfies CapabilityDemo;
