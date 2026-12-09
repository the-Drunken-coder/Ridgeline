import type { Viewport } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from './demo';

const options = document.querySelector<HTMLElement>('#options')!;
const log = document.querySelector<HTMLOListElement>('#log')!;
const snippet = document.querySelector<HTMLElement>('#snippet')!;
const copy = document.querySelector<HTMLButtonElement>('#copy')!;
const emptyEvents = document.querySelector<HTMLElement>('#empty-events')!;
const count = document.querySelector<HTMLElement>('#event-count')!;

copy.addEventListener('click', async () => {
  const code = snippet.textContent;
  try {
    await navigator.clipboard.writeText(code);
    if (code === snippet.textContent) copy.textContent = 'Copied';
  } catch {
    if (code === snippet.textContent) copy.textContent = 'Select code to copy';
  }
});

export function clearDemo() {
  options.replaceChildren();
  log.replaceChildren();
  snippet.textContent = '';
  copy.textContent = 'Copy code';
  copy.disabled = true;
  emptyEvents.hidden = false;
  count.textContent = '';
  document.querySelector('#subscriptions')!.textContent = '';
}

function record(name: string, payload: unknown) {
  const item = document.createElement('li');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString('en-GB');
  summary.append(name, time);
  const pre = document.createElement('pre');
  pre.textContent = JSON.stringify(payload, (_key, value: unknown) =>
    value instanceof Error ? { ...value, message: value.message } : value, 2) ?? 'No payload';
  details.append(summary, pre);
  item.append(details);
  log.prepend(item);
  if (log.childElementCount > 100) log.lastElementChild!.remove();
  emptyEvents.hidden = true;
  count.textContent = String(log.childElementCount);
}

export function mountDemo(viewport: Viewport, demo: CapabilityDemo, signal: AbortSignal) {
  const changes: ((values: OptionValues) => void)[] = [];
  const values: Record<string, string | number | boolean> = Object.fromEntries(demo.options.map(option => [option.id, option.initial]));
  for (const name of demo.events) {
    const off = viewport.on(name, payload => record(name, payload));
    signal.addEventListener('abort', off, { once: true });
  }
  document.querySelector('#subscriptions')!.textContent = demo.events.length ? `Listening for ${demo.events.join(', ')}.` : 'This demo declares no viewport events.';
  const render = demo.mount(viewport, { values, signal, onChange: listener => changes.push(listener) });
  function updateSnippet() {
    snippet.textContent = render(values);
    copy.textContent = 'Copy code';
    copy.disabled = false;
  }
  for (const option of demo.options) {
    const label = document.createElement('label');
    const caption = document.createElement('span');
    caption.textContent = option.label;
    const control = option.kind === 'select' ? document.createElement('select') : document.createElement('input');
    if (control instanceof HTMLSelectElement && option.kind === 'select') {
      for (const [value, text] of option.choices) control.add(new Option(text, value));
      control.value = option.initial;
    } else if (control instanceof HTMLInputElement && option.kind === 'range') {
      Object.assign(control, { type: 'range', min: option.min, max: option.max, step: option.step, value: option.initial });
    } else if (control instanceof HTMLInputElement && option.kind === 'toggle') {
      control.type = 'checkbox';
      control.checked = option.initial;
    }
    control.addEventListener('input', () => {
      values[option.id] = control instanceof HTMLSelectElement ? control.value :
        control.type === 'checkbox' ? control.checked : control.valueAsNumber;
      for (const change of changes) change(values);
      updateSnippet();
    }, { signal });
    label.append(caption, control);
    options.append(label);
  }
  updateSnippet();
}

export function leftovers(viewport: Viewport): string[] {
  const features = viewport.getFeatures().length;
  const selection = viewport.getSelection().length;
  const owner = viewport.getInteractionOwner();
  return [features && `${features} feature(s)`, selection && `${selection} selected`, owner && `interaction owner "${owner}"`]
    .filter((detail): detail is string => Boolean(detail));
}
