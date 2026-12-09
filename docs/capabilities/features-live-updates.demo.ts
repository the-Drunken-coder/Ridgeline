import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { showValley, station } from './valley-scene';

function report(values: OptionValues) {
  return station('patrol-1', 'Patrol 1', values.report === 'east' ? [6.877, 45.925] : [6.852, 45.917]);
}

export default {
  options: [{ kind: 'select', id: 'report', label: 'Position report', initial: 'west',
    choices: [['west', 'West approach'], ['east', 'East approach'], ['retired', 'Off the map']] }],
  events: ['datachange', 'click'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    const remove = () => viewport.remove(['patrol-1']);
    signal.addEventListener('abort', remove, { once: true });
    function update(next: OptionValues) {
      if (next.report === 'retired') remove();
      else viewport.upsert([report(next)]);
    }
    update(values);
    onChange(update);
    return next => `// With a ready viewport, observe updates to the same feature ID.
const unsubscribe = viewport.on('datachange', ({ ids, removed }) => {
  console.log('Updated', ids, 'Removed', removed);
});

${next.report === 'retired' ? "viewport.remove(['patrol-1']);" : `viewport.upsert([${JSON.stringify(report(next), null, 2)}]);`}

// When the view closes:
// unsubscribe();
// viewport.remove(['patrol-1']);`;
  },
} satisfies CapabilityDemo;
