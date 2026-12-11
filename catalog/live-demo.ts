import type { Viewport } from 'ridgeline-map';
import type { CapabilityDemo, DemoOption, OptionValues } from './demo';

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

function createControl(option: DemoOption) {
  if (option.kind === 'select') {
    const select = document.createElement('select');
    for (const [value, text] of option.choices) select.add(new Option(text, value));
    select.value = option.initial;
    return select;
  }
  const input = document.createElement('input');
  if (option.kind === 'range') {
    Object.assign(input, { type: 'range', min: option.min, max: option.max, step: option.step, value: option.initial });
  } else {
    input.type = 'checkbox';
    input.checked = option.initial;
  }
  return input;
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
    const control = createControl(option);
    label.append(caption, control);
    if (option.kind === 'range') {
      const value = document.createElement('span');
      value.className = 'range-value';
      value.setAttribute('aria-hidden', 'true');
      value.textContent = control.value;
      control.addEventListener('input', () => { value.textContent = control.value; }, { signal });
      label.append(value);
    }
    control.addEventListener('input', () => {
      values[option.id] = control instanceof HTMLSelectElement ? control.value :
        control.type === 'checkbox' ? control.checked : control.valueAsNumber;
      for (const change of changes) change(values);
      updateSnippet();
    }, { signal });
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
