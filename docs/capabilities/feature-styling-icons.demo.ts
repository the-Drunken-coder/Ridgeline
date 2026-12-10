import type { CapabilityDemo } from '../../catalog/demo';
import { lookoutIcon } from './lookout-icon';
import iconSource from './lookout-icon.ts?raw';
import { showValley, station } from './valley-scene';

const post = station('lookout', 'Lookout', [6.864, 45.921]);

export default {
  options: [{ kind: 'select', id: 'color', label: 'Marker color', initial: '#17665a',
    choices: [['#17665a', 'Forest green'], ['#c34821', 'Signal orange']] },
    { kind: 'toggle', id: 'icon', label: 'Show lookout icon', initial: true }],
  events: ['hover', 'click'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    if (!viewport.getIcon('lookout-peak')) {
      viewport.registerIcon('lookout-peak', { image: lookoutIcon(), pixelRatio: 2 });
    }
    let appearance = values;
    const posts = viewport.addGroup('lookouts', {
      style: feature => ({ color: String(appearance.color), radius: 14, label: viewport.getName(feature),
        icon: appearance.icon ? 'lookout-peak' : undefined }),
    });
    signal.addEventListener('abort', () => posts.destroy(), { once: true });
    posts.upsert([post]);
    onChange(next => {
      appearance = next;
      viewport.refreshStyles([post.id]);
    });
    return next => `${iconSource}
// With a ready viewport:
if (!viewport.getIcon('lookout-peak')) {
  viewport.registerIcon('lookout-peak', { image: lookoutIcon(), pixelRatio: 2 });
}
let color = '${next.color}';
let showIcon = ${next.icon};
const posts = viewport.addGroup('lookouts', {
  style: feature => ({
    color, radius: 14, label: viewport.getName(feature),
    icon: showIcon ? 'lookout-peak' : undefined,
  }),
});
posts.upsert([${JSON.stringify(post, null, 2)}]);

// After changing color or showIcon, restyle the existing feature.
viewport.refreshStyles(['lookout']);

// Call posts.destroy() when the view closes.`;
  },
} satisfies CapabilityDemo;
