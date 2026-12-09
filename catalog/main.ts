import { createViewport } from 'ridgeline-map';
import type { Viewport } from 'ridgeline-map';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ridgeline-map/style.css';
import './style.css';
import { entries, demoFor } from './discover';
import { entryAtPath, entryPath } from './entries';
import type { Entry } from './entries';
import { showGuide } from './details';
import { clearDemo, leftovers, mountDemo } from './live-demo';
import { setupNavigation } from './navigation';

const status = document.querySelector<HTMLElement>('#status')!;
let viewport: Viewport | undefined;
let ready = false;
let failure = '';
let entry: Entry | undefined;
let lifetime: AbortController | undefined;

function announce(message: string, warning = false) {
  status.textContent = message;
  status.classList.toggle('warning', warning);
}

function mount(warning: string) {
  if (!entry || !ready || !viewport) return;
  lifetime = new AbortController();
  try {
    mountDemo(viewport, demoFor(entry), lifetime.signal);
    announce([`${entry.title} demo ready`, warning].filter(Boolean).join('. '), !!warning);
  } catch (cause) {
    lifetime.abort();
    clearDemo();
    announce([`${entry.title} demo could not mount. ${cause}`, warning].filter(Boolean).join('. '), true);
  }
}

function showLocation() {
  const next = entryAtPath(entries, location.pathname);
  let warning = '';
  if (next !== entry || !entry) {
    if (lifetime && viewport) {
      lifetime.abort();
      lifetime = undefined;
      const leaks = leftovers(viewport);
      if (leaks.length) warning = `${entry?.title} demo did not release: ${leaks.join(', ')}`;
    }
    entry = next;
    clearDemo();
    showGuide(entry);
    document.title = `${entry?.title ?? 'Entry not found'} · Ridgeline`;
    if (!entry) announce(warning || 'Entry not found', true);
    else if (!ready) announce(failure || `Loading ${entry.title}…`, !!failure);
    else mount(warning);
  }
  markCurrent();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'nearest' });
}

const markCurrent = setupNavigation(path => {
  if (location.pathname + location.hash !== path) history.pushState(null, '', path);
  showLocation();
});

if (location.pathname === '/' && entries[0]) history.replaceState(null, '', entryPath(entries[0]) + location.search + location.hash);
window.addEventListener('popstate', showLocation);
showLocation();
setWorkerUrl(workerUrl);
try {
  const map = createViewport({ container: document.querySelector<HTMLElement>('#map')! });
  viewport = map;
  const coordinates = document.querySelector<HTMLElement>('#coordinates')!;
  map.on('camerachange', () => {
    const { lng, lat } = map.map.getCenter();
    coordinates.textContent = `${Math.abs(lat).toFixed(3)}°${lat < 0 ? 'S' : 'N'}  ${Math.abs(lng).toFixed(3)}°${lng < 0 ? 'W' : 'E'}`;
  });
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    lifetime?.abort();
    map.destroy();
  });
  await map.ready;
  ready = true;
  mount('');
} catch (cause) {
  failure = `Viewport unavailable. ${cause instanceof Error ? cause.message : String(cause)}`;
  announce(failure, true);
}
