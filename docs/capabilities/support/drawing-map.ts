import type { Viewport } from 'ridgeline-map';
import { restoreCameraOnExit } from '../map-demo-view';

export function showDrawingArea(viewport: Viewport, signal: AbortSignal) {
  restoreCameraOnExit(viewport, signal);
  viewport.setCamera({ center: [6.869, 45.924], zoom: 13, pitch: 0, bearing: 0 });
}

export function mapReadout(viewport: Viewport, label: string, signal: AbortSignal) {
  const output = document.createElement('output');
  output.setAttribute('aria-label', label);
  output.className = 'rl-map-control';
  Object.assign(output.style, { position: 'absolute', bottom: '2rem', left: '0.75rem', maxWidth: '90%' });
  viewport.container.append(output);
  signal.addEventListener('abort', () => output.remove(), { once: true });
  return output;
}
