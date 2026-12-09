import { DEFAULT_ELEVATION } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { showValley, station } from './valley-scene';

// Malformed TileJSON exercises the renderer's elevation error path without an external outage.
const unreadable = { url: 'data:application/json,%7B' };
const post = station('elevation-post', 'Elevation station', [6.864, 45.921]);

export default {
  options: [{ kind: 'select', id: 'provider', label: 'Elevation source', initial: 'unreadable',
    choices: [['unreadable', 'Unreadable TileJSON'], ['default', 'Default provider']] }],
  events: ['diagnostic', 'configurationchange'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    const { elevation, hillshade } = viewport.getConfiguration();
    let unavailable = false;
    const posts = viewport.addGroup('elevation-status', {
      style: () => ({
        radius: 12, color: unavailable ? '#bb421b' : '#216e5b',
        label: unavailable ? 'Elevation unavailable' : 'Elevation station',
      }),
    });
    signal.addEventListener('abort', () => posts.destroy(), { once: true });
    posts.set([post]);
    const off = viewport.on('diagnostic', error => {
      if (error.code === 'ELEVATION_UNAVAILABLE' && !unavailable) {
        unavailable = true;
        posts.refreshStyles();
      }
    });
    signal.addEventListener('abort', off, { once: true });
    signal.addEventListener('abort', () => viewport.configure({ elevation, hillshade }), { once: true });
    function update(next: OptionValues) {
      unavailable = false;
      posts.refreshStyles();
      viewport.configure({ hillshade: true, elevation: next.provider === 'unreadable' ? unreadable : DEFAULT_ELEVATION });
    }
    update(values);
    onChange(update);
    return next => `${next.provider === 'default' ? "import { DEFAULT_ELEVATION } from 'ridgeline-map';\n\n" : ''}// With a ready viewport, subscribe before changing the source.
const { elevation, hillshade } = viewport.getConfiguration();
const unsubscribe = viewport.on('diagnostic', error => {
  if (error.code === 'ELEVATION_UNAVAILABLE') {
    console.warn(error.message, error.context.sourceId);
  }
});

viewport.configure({
  hillshade: true,
  elevation: ${next.provider === 'unreadable' ? JSON.stringify(unreadable) : 'DEFAULT_ELEVATION'},
});

// On teardown:
// unsubscribe();
// viewport.configure({ elevation, hillshade });`;
  },
} satisfies CapabilityDemo;
