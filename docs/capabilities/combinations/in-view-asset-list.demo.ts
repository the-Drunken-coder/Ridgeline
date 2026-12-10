import type { CapabilityDemo } from '../../../catalog/demo';
import { station } from '../valley-scene';
import { mapPanel, mountFieldTeams } from './field-teams';
import { bindAssetList } from './asset-list';
import wiring from './asset-list.ts?raw';

export default {
  options: [],
  events: ['visiblechange', 'selectionchange', 'hover', 'camerachange'],
  mount(viewport, { signal }) {
    mountFieldTeams(viewport, signal);
    const base = viewport.addGroup('landmarks', {
      interactive: false, style: () => ({ label: 'Visitor center', color: '#77624b' }),
    });
    signal.addEventListener('abort', () => base.destroy(), { once: true });
    base.set([station('visitor-center', 'Visitor center', [6.873, 45.917])]);
    bindAssetList(viewport, 'field-teams', mapPanel(viewport, signal, 'Field teams in view'), signal);
    return () => wiring + "\n// Given a populated field-teams group and a list container:\nbindAssetList(viewport, 'field-teams', list, signal);";
  },
} satisfies CapabilityDemo;
