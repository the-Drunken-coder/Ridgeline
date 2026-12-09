import type { CapabilityDemo } from '../../catalog/demo';
import { showValley, station } from './valley-scene';

const base = station('field-base', 'Field base', [6.852, 45.917]);
const relay = station('ridge-relay', 'Ridge relay', [6.877, 45.925]);

export default {
  options: [{ kind: 'toggle', id: 'relays', label: 'Show relays', initial: true }],
  events: ['datachange', 'click'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    const bases = viewport.addGroup('bases', { style: () => ({ radius: 12, label: 'Field base' }) });
    signal.addEventListener('abort', () => bases.destroy(), { once: true });
    bases.set([base]);
    const relays = viewport.addGroup('relays', { style: () => ({ radius: 10, color: '#b64420', label: 'Ridge relay' }) });
    signal.addEventListener('abort', () => relays.destroy(), { once: true });
    relays.set(values.relays ? [relay] : []);
    onChange(next => relays.set(next.relays ? [relay] : []));
    return next => `// With a ready viewport:
const bases = viewport.addGroup('bases', {
  style: () => ({ radius: 12, label: 'Field base' }),
});
const relays = viewport.addGroup('relays', {
  style: () => ({ radius: 10, color: '#b64420', label: 'Ridge relay' }),
});

bases.set([${JSON.stringify(base)}]);
relays.set(${JSON.stringify(next.relays ? [relay] : [])});

console.log(viewport.getGroupName('field-base')); // 'bases'
// On teardown, call bases.destroy() and relays.destroy().`;
  },
} satisfies CapabilityDemo;
