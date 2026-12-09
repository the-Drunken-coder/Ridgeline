import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { drawingWorkbench } from './support/drawing-workbench';

function tool(values: OptionValues) {
  return values.shape === 'rectangle' ? 'rectangle' : 'circle';
}

export default {
  options: [{ kind: 'select', id: 'shape', label: 'Shape to inspect', initial: 'circle',
    choices: [['circle', 'Circle'], ['rectangle', 'Rectangle']] }],
  events: ['interactionchange', 'datachange', 'selectionchange'],
  mount(viewport, { values, signal, onChange }) {
    const editor = drawingWorkbench(viewport, signal);
    function inspect(next: OptionValues) {
      editor.cancel();
      editor.start(tool(next));
      editor.addPoint([6.869, 45.924]);
      editor.addPoint([6.877, 45.928]);
    }
    inspect(values);
    onChange(inspect);
    return next => `import { attachDrawing, attachDrawingControls } from 'ridgeline-map';
import 'ridgeline-map/style.css';

const editor = attachDrawing(viewport, {
  createFeature: () => ({ id: crypto.randomUUID(), properties: {} }),
  submit: () => ({ accepted: true }),
});
const controls = attachDrawingControls(viewport, editor, {
  tools: document.querySelector<HTMLElement>('#drawing-tools')!,
  inspector: document.querySelector<HTMLElement>('#drawing-inspector')!,
  units: 'metric',
});
editor.start('${tool(next)}');
editor.addPoint([6.869, 45.924]);
editor.addPoint([6.877, 45.928]);

// On unmount, call controls.destroy() and editor.destroy().`;
  },
} satisfies CapabilityDemo;
