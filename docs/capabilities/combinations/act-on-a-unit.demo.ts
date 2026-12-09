import type { CapabilityDemo } from '../../../catalog/demo';
import { mapPanel, mountFieldTeams } from './field-teams';
import { bindUnitActions } from './unit-actions';
import wiring from './unit-actions.ts?raw';

export default {
  options: [],
  events: ['selectionchange', 'doubleclick', 'contextmenu', 'camerachange'],
  mount(viewport, { signal }) {
    mountFieldTeams(viewport, signal);
    const panel = mapPanel(viewport, signal, 'Field check-in');
    const selected = document.createElement('span');
    const receipt = document.createElement('output');
    receipt.textContent = 'No check-ins yet';
    panel.append(selected, receipt);
    const names = (ids: string[]) => ids.map(id => {
      const team = viewport.getFeature(id);
      return team ? viewport.getName(team) : id;
    }).join(', ');
    selected.textContent = 'Selected: none';
    const off = viewport.on('selectionchange', ({ ids }) => {
      selected.textContent = 'Selected: ' + (names(ids) || 'none');
    });
    signal.addEventListener('abort', off, { once: true });
    bindUnitActions(viewport, ids => { receipt.textContent = 'Last check-in: ' + names(ids); }, signal);
    return () => wiring + '\n// Given a viewport containing team points:\nbindUnitActions(viewport, ids => console.log("Checked in", ids), signal);';
  },
} satisfies CapabilityDemo;
