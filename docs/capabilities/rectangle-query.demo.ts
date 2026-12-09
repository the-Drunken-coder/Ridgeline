import type { ScreenBounds } from 'ridgeline-map';
import type { CapabilityDemo } from '../../catalog/demo';
import { mountTrailStations } from './trail-stations';

export default {
  options: [{ kind: 'range', id: 'width', label: 'Box width (CSS px)', initial: 120, min: 40, max: 320, step: 10 }],
  events: ['selectionchange'],
  mount(viewport, { values, signal, onChange }) {
    const readout = mountTrailStations(viewport, signal);
    const frame = document.createElement('div');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);border:2px dashed #246c53;background:#246c5310;pointer-events:none';
    viewport.map.getCanvasContainer().append(frame);
    let width = Number(values.width);
    function query() {
      const canvas = viewport.map.getCanvas();
      const x = canvas.clientWidth / 2, y = canvas.clientHeight / 2;
      const half = width / 2;
      frame.style.width = frame.style.height = `${width}px`;
      const bounds: ScreenBounds = [{ x: x - half, y: y - half }, { x: x + half, y: y + half }];
      const { features } = viewport.queryFeatures(bounds);
      const ids = features.map(feature => feature.id);
      const selected = viewport.getSelection();
      if (ids.length !== selected.length || ids.some((id, i) => id !== selected[i])) viewport.setSelection(ids);
      readout.textContent = 'In box: ' + (ids.join(', ') || 'none');
    }
    const idle = viewport.map.on('idle', query);
    signal.addEventListener('abort', () => {
      idle.unsubscribe();
      frame.remove();
    }, { once: true });
    onChange(next => {
      width = Number(next.width);
      query();
    });
    query();
    return next => `import type { Viewport } from 'ridgeline-map';

function queryCenterBox(viewport: Viewport) {
  const canvas = viewport.map.getCanvas();
  const x = canvas.clientWidth / 2, y = canvas.clientHeight / 2;
  const half = ${next.width} / 2;
  return viewport.queryFeatures([
    { x: x - half, y: y - half },
    { x: x + half, y: y + half },
  ]);
}

const { features, attachments } = queryCenterBox(viewport);
viewport.setSelection(features.map(feature => feature.id));`;
  },
} satisfies CapabilityDemo;
