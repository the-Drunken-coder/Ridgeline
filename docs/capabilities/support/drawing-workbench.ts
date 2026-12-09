import { attachDrawing, attachDrawingControls, DRAWING_TOOLS } from 'ridgeline-map';
import type { Viewport } from 'ridgeline-map';
import { showDrawingArea } from './drawing-map';

export function drawingWorkbench(viewport: Viewport, signal: AbortSignal) {
  showDrawingArea(viewport, signal);
  const owned = new Set<string>();
  let submitted: string | undefined;
  const editor = attachDrawing(viewport, {
    tools: DRAWING_TOOLS,
    createFeature: () => ({ id: crypto.randomUUID(), properties: { name: 'Drawing' } }),
    submit(change) {
      submitted = change.after?.id;
      return { accepted: true };
    },
  });
  signal.addEventListener('abort', () => editor.destroy(), { once: true });
  const offData = viewport.on('datachange', ({ ids }) => {
    if (submitted && ids.includes(submitted)) {
      owned.add(submitted);
      viewport.setSelection([submitted]);
      submitted = undefined;
    }
  });
  const offClick = viewport.on('click', ({ features }) => viewport.setSelection(features.slice(0, 1).map(feature => feature.id)));
  signal.addEventListener('abort', () => {
    offData();
    offClick();
    viewport.setSelection([]);
    viewport.remove([...owned]);
  }, { once: true });

  const tools = document.createElement('div');
  const inspector = document.createElement('div');
  Object.assign(tools.style, { position: 'absolute', top: '0.75rem', left: '0.75rem' });
  Object.assign(inspector.style, { position: 'absolute', right: '0.75rem', bottom: '2rem', width: 'min(48%, 16rem)', maxHeight: '45%', overflow: 'auto' });
  viewport.container.append(tools, inspector);
  signal.addEventListener('abort', () => { tools.remove(); inspector.remove(); }, { once: true });
  const controls = attachDrawingControls(viewport, editor, { tools, inspector });
  signal.addEventListener('abort', () => controls.destroy(), { once: true });
  return editor;
}
