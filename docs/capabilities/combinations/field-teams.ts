import type { Viewport } from 'ridgeline-map';
import { station, showValley } from '../valley-scene';
import './field-teams.css';

export function mountFieldTeams(viewport: Viewport, signal: AbortSignal) {
  showValley(viewport, signal);
  const teams = viewport.addGroup('field-teams', {
    style: feature => ({ label: viewport.getName(feature), radius: 9, pickRadius: 16 }),
  });
  signal.addEventListener('abort', () => teams.destroy(), { once: true });
  teams.set([
    station('creek', 'Creek team', [6.854, 45.918]),
    station('meadow', 'Meadow team', [6.864, 45.921]),
    station('ridge', 'Ridge team', [6.876, 45.927]),
  ]);
}

export function mapPanel(viewport: Viewport, signal: AbortSignal, title: string) {
  const panel = document.createElement('section');
  panel.className = 'field-team-panel';
  panel.setAttribute('aria-label', title);
  const heading = document.createElement('strong');
  heading.textContent = title;
  panel.append(heading);
  viewport.container.append(panel);
  signal.addEventListener('abort', () => panel.remove(), { once: true });
  return panel;
}
