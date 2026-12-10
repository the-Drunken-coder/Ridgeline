import type { CapabilityDemo } from '../../../catalog/demo';
import { installSnippet, openEntityView } from '../entity-demo-support';
import { trainingValley } from '../support/training-valley';
import { mountSurvey } from './survey-pass';
import wiring from './survey-pass.ts?raw';

const center: [number, number] = [0.011, 0.011];
export default {
  options: [{ kind: 'toggle', id: 'playing', label: 'Run survey pass', initial: true }],
  events: ['datachange', 'entitychange'],
  mount(viewport, { values, signal, onChange }) {
    openEntityView(viewport, signal, 15.8, center);
    const { basemap, terrain, hillshade, exaggeration, elevation } = viewport.getConfiguration();
    signal.addEventListener('abort', () => {
      viewport.configure({ basemap, terrain, hillshade, exaggeration, elevation });
    }, { once: true });
    viewport.configure(trainingValley);
    const setPlaying = mountSurvey(viewport, signal);
    setPlaying(Boolean(values.playing));
    onChange(next => setPlaying(Boolean(next.playing)));
    return next => `${installSnippet(15.8, center)}

// Serve the fictional relief tile at /training-valley/relief.png.
viewport.configure(${JSON.stringify(trainingValley, null, 2)});

${wiring}
const lifetime = new AbortController();
const setPlaying = mountSurvey(viewport, lifetime.signal);
setPlaying(${Boolean(next.playing)});
// Call lifetime.abort() when leaving the survey.`;
  },
} satisfies CapabilityDemo;
