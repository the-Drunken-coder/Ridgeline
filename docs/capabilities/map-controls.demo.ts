import { attachMapControls, DEFAULT_BASEMAP } from 'ridgeline-map';
import type { MapControlsOptions } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { restoreCameraOnExit } from './map-demo-view';

const choices = [
  { id: 'liberty', name: 'Liberty', basemap: DEFAULT_BASEMAP },
  { id: 'bright', name: 'Bright', basemap: 'https://tiles.openfreemap.org/styles/bright' },
];

function settings(values: OptionValues): MapControlsOptions {
  return {
    navigation: values.navigation === true,
    scale: values.scale === true,
    fullscreen: values.fullscreen === true,
    geolocate: values.geolocate === true,
    coordinates: values.coordinates === true,
    basemaps: values.basemaps ? choices : [],
  };
}

export default {
  options: [
    { kind: 'toggle', id: 'navigation', label: 'Navigation', initial: true },
    { kind: 'toggle', id: 'scale', label: 'Scale', initial: true },
    { kind: 'toggle', id: 'fullscreen', label: 'Fullscreen', initial: true },
    { kind: 'toggle', id: 'geolocate', label: 'Geolocation', initial: false },
    { kind: 'toggle', id: 'coordinates', label: 'Coordinates', initial: true },
    { kind: 'toggle', id: 'basemaps', label: 'Basemap selector', initial: true },
  ],
  events: ['camerachange', 'configurationchange'],
  mount(viewport, { values, signal, onChange }) {
    const { basemap } = viewport.getConfiguration();
    restoreCameraOnExit(viewport, signal);
    let controls = attachMapControls(viewport, settings(values));
    signal.addEventListener('abort', () => {
      controls.destroy();
      viewport.configure({ basemap });
    }, { once: true });
    onChange(next => {
      controls.destroy();
      controls = attachMapControls(viewport, settings(next));
    });
    return next => `import { attachMapControls } from 'ridgeline-map';
import 'ridgeline-map/style.css';

const controls = attachMapControls(viewport, ${JSON.stringify(settings(next), null, 2)});

// When removing these controls:
controls.destroy();`;
  },
} satisfies CapabilityDemo;
