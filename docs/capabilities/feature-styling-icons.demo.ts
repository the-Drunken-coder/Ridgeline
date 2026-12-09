import type { CapabilityDemo } from '../../catalog/demo';
import { showValley, station } from './valley-scene';

const post = station('lookout', 'Lookout', [6.864, 45.921]);

export default {
  options: [{ kind: 'select', id: 'color', label: 'Marker color', initial: '#17665a',
    choices: [['#17665a', 'Forest green'], ['#c34821', 'Signal orange']] }],
  events: ['hover', 'click'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    let color = String(values.color);
    const posts = viewport.addGroup('lookouts', {
      style: feature => ({ color, radius: 14, label: viewport.getName(feature) }),
    });
    signal.addEventListener('abort', () => posts.destroy(), { once: true });
    posts.upsert([post]);
    onChange(next => {
      color = String(next.color);
      viewport.refreshStyles([post.id]);
    });
    return next => `// With a ready viewport:
let color = '#17665a';
const posts = viewport.addGroup('lookouts', {
  style: feature => ({
    color, radius: 14, label: viewport.getName(feature),
  }),
});
posts.upsert([${JSON.stringify(post, null, 2)}]);

// Apply a new palette to features already on the map.
color = '${next.color}';
viewport.refreshStyles(['lookout']);

// Call posts.destroy() when the view closes.`;
  },
} satisfies CapabilityDemo;
