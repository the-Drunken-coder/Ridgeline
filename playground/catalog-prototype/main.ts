// PROTOTYPE (wayfinder #168): three layouts for the Capability catalog, switchable via ?variant=A|B|C. Throwaway.
import { createViewport } from 'ridgeline-map';
import type { RidgelineError } from 'ridgeline-map';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ridgeline-map/style.css';
import './style.css';
import { entries, entryById, groups } from './catalog';
import type { Entry } from './catalog';
import { baseConfig, demos, styleRule } from './demos';
import type { Demo, EventName, Values } from './demos';
import { registerSampleIcons } from '../samples';
import type { Sample } from '../samples';

setWorkerUrl(workerUrl);

const variants = { A: 'Workbench', B: 'Stage', C: 'Reference' } as const;
type VariantKey = keyof typeof variants;
const params = new URLSearchParams(location.search);
const variant: VariantKey = (['A', 'B', 'C'] as const).find(key => key === params.get('variant')) ?? 'A';
document.body.className = `cp v-${variant}`;

const layouts: Record<VariantKey, string> = {
  A: `<aside class="a-index"><div class="brand">Ridgeline <span>Capabilities</span></div><div data-slot="search"></div><nav data-slot="index"></nav></aside>
    <main class="a-center"><div class="stage" data-slot="stage"></div><div class="a-bar" data-slot="options"></div></main>
    <section class="a-doc"><header data-slot="title"></header><div class="tabs" data-slot="tabs"></div><div class="a-panel" data-slot="panel"></div></section>`,
  B: `<div class="stage" data-slot="stage"></div>
    <aside class="b-index" data-open="false"><button class="b-current" data-slot="current"></button><div class="b-drop"><div data-slot="search"></div><nav data-slot="index"></nav></div></aside>
    <section class="b-inspector"><header data-slot="title"></header><div data-slot="options"></div><div data-slot="limits"></div></section>
    <section class="b-drawer" data-open="false"><div class="tabs" data-slot="tabs"></div><div class="b-panel" data-slot="panel"></div></section>`,
  C: `<aside class="c-index"><div class="brand">Ridgeline <span>Capabilities</span></div><div data-slot="search"></div><nav data-slot="index"></nav></aside>
    <main class="c-article" data-slot="article"><header data-slot="title"></header>
      <figure class="c-figure"><div class="stage" data-slot="stage"></div><figcaption><div data-slot="options"></div><div class="c-events" data-slot="events"></div></figcaption></figure>
      <div class="c-body" data-slot="body"></div></main>`,
};
document.body.insertAdjacentHTML('afterbegin', `<div class="root">${layouts[variant]}</div>`);
const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const stage = slot('stage')!;
stage.innerHTML = '<div class="map"></div><div class="stage-hint"></div><output class="stage-note" hidden></output><div class="stage-empty" hidden>No live demo in this prototype. The real catalog has one for every entry.</div>';
const note = stage.querySelector<HTMLOutputElement>('.stage-note')!;

const viewport = createViewport<Sample>({
  container: stage.querySelector<HTMLElement>('.map')!, ...baseConfig,
  camera: { center: [6.874, 45.925], zoom: 13, pitch: 0, bearing: 0 },
  style: feature => styleRule.current(feature),
  onError: (error: RidgelineError) => log('diagnostic', error.code),
});
registerSampleIcons(viewport);

// ---------- state ----------
let current: Entry = entryById.get(params.get('cap') ?? '') ?? entryById.get('radial-picker')!;
let values: Values = {};
let mounted: ReturnType<Demo['mount']> | undefined;
let tab = variant === 'A' ? 'Guide' : 'Code';
let filter = '';
const events: { name: string; text: string; at: number }[] = [];

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const inline = (text: string) => escape(text).replace(/`([^`]+)`/g, '<code>$1</code>');
function highlight(code: string) {
  return escape(code).replace(/(\/\/[^\n]*)|('[^'\n]*')|\b(import|from|const|return|await|if|true|false|null)\b/g,
    (m, comment, string, keyword) => comment ? `<i class="t-c">${m}</i>` : string ? `<i class="t-s">${m}</i>` : keyword ? `<i class="t-k">${m}</i>` : m);
}

function select(id: string) {
  const entry = entryById.get(id); if (!entry) return;
  mounted?.destroy(); mounted = undefined;
  current = entry; events.length = 0;
  const demo = demos[id];
  values = Object.fromEntries((demo?.options ?? []).flatMap(option => option.kind === 'action' ? [] : [[option.id, option.initial]]));
  viewport.clear(); viewport.setSelection([]); styleRule.reset(); viewport.refreshStyles();
  viewport.configure({ ...baseConfig, ...demo?.config });
  note.hidden = true;
  stage.querySelector<HTMLElement>('.stage-empty')!.hidden = !!demo;
  stage.querySelector<HTMLElement>('.stage-hint')!.textContent = demo?.hint ?? '';
  if (demo) {
    viewport.setCamera(demo.camera, { duration: 0 });
    mounted = demo.mount({ viewport, stage, values, note: text => { note.hidden = false; note.textContent = text; } });
  } else viewport.setCamera({ center: [6.874, 45.925], zoom: 12.5, pitch: 0, bearing: 0 }, { duration: 0 });
  const url = new URL(location.href); url.searchParams.set('cap', id); history.replaceState(null, '', url);
  render();
}

// ---------- pieces ----------
function renderIndex() {
  const nav = slot('index')!;
  const query = filter.toLowerCase();
  nav.innerHTML = groups.map(group => {
    const items = entries.filter(entry => entry.group === group && (!query || `${entry.title} ${entry.summary}`.toLowerCase().includes(query)));
    if (!items.length) return '';
    return `<section><h3>${escape(group)}</h3><ul>${items.map(entry => `<li><button data-id="${entry.id}" aria-current="${entry.id === current.id}"${demos[entry.id] ? '' : ' class="no-demo"'}>${escape(entry.title)}</button></li>`).join('')}</ul></section>`;
  }).join('') || '<p class="muted">No capability matches.</p>';
  for (const button of nav.querySelectorAll<HTMLButtonElement>('button[data-id]')) button.onclick = () => { select(button.dataset.id!); closeIndex(); };
}
function renderSearch() {
  const host = slot('search'); if (!host || host.firstChild) return;
  host.innerHTML = '<input class="search" type="search" placeholder="Find a capability  /" aria-label="Find a capability">';
  const input = host.querySelector('input')!;
  input.oninput = () => { filter = input.value; renderIndex(); };
  input.onkeydown = event => { if (event.key === 'Enter') { const first = slot('index')!.querySelector<HTMLButtonElement>('button[data-id]'); if (first) { first.click(); input.blur(); } } };
}
function renderTitle() {
  const host = slot('title')!;
  host.innerHTML = `<p class="eyebrow">${escape(current.group)}</p><h1>${escape(current.title)}</h1><p class="summary">${inline(current.summary)}</p>`;
  const currentButton = slot('current');
  if (currentButton) currentButton.innerHTML = `<span class="eyebrow">${escape(current.group)}</span><strong>${escape(current.title)}</strong><kbd>/</kbd>`;
}
function renderOptions() {
  const host = slot('options')!;
  const demo = demos[current.id];
  if (!demo?.options.length) { host.innerHTML = demo ? '<p class="muted options-empty">No options. Interact with the map.</p>' : ''; return; }
  host.innerHTML = `<div class="options">${demo.options.map(option => {
    const value = values[option.id];
    switch (option.kind) {
      case 'toggle': return `<label class="opt opt-toggle"><input type="checkbox" data-opt="${option.id}"${value ? ' checked' : ''}><span>${escape(option.label)}</span></label>`;
      case 'select': return `<label class="opt"><span>${escape(option.label)}</span><span class="seg">${option.choices.map(([v, label]) => `<button data-opt="${option.id}" data-value="${v}" aria-pressed="${v === value}">${escape(label)}</button>`).join('')}</span></label>`;
      case 'range': return `<label class="opt"><span>${escape(option.label)}</span><input type="range" data-opt="${option.id}" min="${option.min}" max="${option.max}" step="${option.step}" value="${String(value)}"><output>${String(value)}${option.unit ?? ''}</output></label>`;
      case 'action': return `<button class="opt-action" data-action="${option.id}">${escape(option.label)}</button>`;
    }
  }).join('')}</div>`;
  const change = (id: string, value: string | number | boolean) => { values = { ...values, [id]: value }; mounted?.update?.(id, values); renderCode(); };
  for (const input of host.querySelectorAll<HTMLInputElement>('input[data-opt]')) input.oninput = () => {
    const option = demo.options.find(o => o.id === input.dataset.opt)!;
    if (input.type === 'checkbox') change(option.id, input.checked);
    else { change(option.id, Number(input.value)); input.nextElementSibling!.textContent = `${input.value}${option.kind === 'range' ? option.unit ?? '' : ''}`; }
  };
  for (const button of host.querySelectorAll<HTMLButtonElement>('button[data-opt]')) button.onclick = event => {
    event.preventDefault(); change(button.dataset.opt!, button.dataset.value!);
    for (const sibling of button.parentElement!.children) sibling.setAttribute('aria-pressed', String(sibling === button));
  };
  for (const button of host.querySelectorAll<HTMLButtonElement>('button[data-action]')) button.onclick = () => mounted?.action?.(button.dataset.action!);
}
function codeBlock() {
  const demo = demos[current.id];
  const importLine = current.importPath ? `import { … } from '${current.importPath}';` : '';
  const code = demo?.code(values) ?? (importLine || '// Snippet arrives with the capability entry.');
  return `<div class="code"><button class="copy" data-copy>Copy</button><pre>${highlight(code)}</pre></div>`;
}
function wireCopy(host: HTMLElement) {
  const button = host.querySelector<HTMLButtonElement>('[data-copy]');
  if (button) button.onclick = () => { void navigator.clipboard.writeText(button.nextElementSibling!.textContent ?? ''); button.textContent = 'Copied'; setTimeout(() => { button.textContent = 'Copy'; }, 1200); };
}
function eventList() {
  const demo = demos[current.id];
  if (!demo) return '<p class="muted">No demo, no events.</p>';
  if (!demo.events.length) return '<p class="muted">This capability emits no events.</p>';
  const rows = events.slice(-14).reverse();
  return `<p class="event-legend">Listening to ${demo.events.map(name => `<code>${name}</code>`).join(' ')}</p>${rows.length
    ? `<ol class="events">${rows.map(row => `<li><code>${row.name}</code><span>${escape(row.text)}</span></li>`).join('')}</ol>` : '<p class="muted">Nothing yet. Use the map.</p>'}`;
}
function section(title: string, body: string) { return body ? `<section class="doc"><h2>${title}</h2>${body}</section>` : ''; }
function list(items?: string[]) { return items?.length ? `<ul>${items.map(item => `<li>${inline(item)}</li>`).join('')}</ul>` : ''; }
function contract() {
  return current.contract?.length ? `<table class="contract"><tbody>${current.contract.map(([name, type, note]) => `<tr><td><code>${escape(name)}</code></td><td><code>${escape(type)}</code></td><td>${inline(note)}</td></tr>`).join('')}</tbody></table>` : '';
}
function related() {
  return current.related?.length ? `<div class="related">${current.related.map(id => { const entry = entryById.get(id); return entry ? `<button data-id="${id}">${escape(entry.title)}<span>${escape(entry.group)}</span></button>` : ''; }).join('')}</div>` : '';
}
function guide(withCode: boolean) {
  const missing = !current.uses ? '<p class="muted">Sample text only. The real entry comes from <code>docs/capabilities/' + current.id + '.md</code>.</p>' : '';
  return missing + section('Uses', list(current.uses)) + (withCode ? section('Adopt', codeBlock()) : '')
    + section('Limits and constraints', list(current.limits)) + section('Options and contract', contract()) + section('Related', related());
}
function wireRelated(host: HTMLElement) { for (const button of host.querySelectorAll<HTMLButtonElement>('.related button')) button.onclick = () => select(button.dataset.id!); }

// ---------- variant-specific panels ----------
function renderPanel() {
  const tabsHost = slot('tabs'), panel = slot('panel');
  if (tabsHost && panel) {
    const tabs = variant === 'A' ? ['Guide', 'Code', 'Events'] : ['Code', 'Events', 'Entry'];
    tabsHost.innerHTML = tabs.map(name => `<button data-tab="${name}" aria-pressed="${name === tab}">${name}${name === 'Events' && events.length ? ` <b>${events.length}</b>` : ''}</button>`).join('')
      + (variant === 'B' ? '<button class="b-toggle" data-toggle aria-label="Toggle drawer">▴</button>' : '');
    for (const button of tabsHost.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.onclick = () => {
      tab = button.dataset.tab!; if (variant === 'B') document.querySelector('.b-drawer')!.setAttribute('data-open', 'true'); renderPanel();
    };
    const toggle = tabsHost.querySelector<HTMLButtonElement>('[data-toggle]');
    if (toggle) toggle.onclick = () => { const drawer = document.querySelector('.b-drawer')!; drawer.setAttribute('data-open', String(drawer.getAttribute('data-open') !== 'true')); };
    panel.innerHTML = tab === 'Code' ? codeBlock() + (current.importPath ? `<p class="muted">From <code>${current.importPath}</code>. Reflects the options you set.</p>` : '')
      : tab === 'Events' ? eventList() : guide(false);
    wireCopy(panel); wireRelated(panel);
  }
  const limits = slot('limits');
  if (limits) limits.innerHTML = current.limits?.length ? `<details class="b-limits"><summary>Limits <span>${current.limits.length}</span></summary>${list(current.limits)}</details>` : '';
  const eventsHost = slot('events');
  if (eventsHost) eventsHost.innerHTML = eventList();
  const body = slot('body');
  if (body) { body.innerHTML = guide(true); wireCopy(body); wireRelated(body); }
}
function renderCode() {
  for (const block of document.querySelectorAll<HTMLElement>('.code pre')) block.innerHTML = highlight(demos[current.id]?.code(values) ?? '');
}
function render() { renderSearch(); renderIndex(); renderTitle(); renderOptions(); renderPanel(); slot('article')?.scrollTo({ top: 0 }); }

// ---------- events ----------
let lastAt = 0;
function log(name: string, text: string) {
  if (!demos[current.id]?.events.includes(name as EventName)) return;
  const now = performance.now(), last = events.at(-1);
  if (last?.name === name && now - lastAt < 250) last.text = text; else events.push({ name, text, at: now });
  lastAt = now;
  if (tab === 'Events' || variant === 'C') renderPanel(); else { const badge = document.querySelector('[data-tab="Events"]'); if (badge) badge.innerHTML = `Events <b>${events.length}</b>`; }
}
const nameOf = (id?: string) => { const feature = id ? viewport.getFeature(id) : undefined; return feature ? viewport.getName(feature) : id ?? ''; };
const ids = (list: string[]) => list.length ? list.slice(0, 3).map(nameOf).join(', ') + (list.length > 3 ? ` +${list.length - 3}` : '') : 'none';
for (const name of ['click', 'doubleclick', 'hover', 'contextmenu'] as const)
  viewport.on(name, ({ features, lngLat }) => log(name, features.length ? `${ids(features.map(f => f.id))}${features.length > 1 ? ` (${features.length} under pointer)` : ''}` : `map at ${lngLat.lng.toFixed(4)}, ${lngLat.lat.toFixed(4)}`));
viewport.on('selectionrequest', ({ ids: requested }) => log('selectionrequest', `asks for ${ids(requested)}`));
viewport.on('selectionchange', ({ ids: selected }) => log('selectionchange', `now ${ids(selected)}`));
viewport.on('datachange', ({ ids: changed, removed }) => log('datachange', `${changed.length} changed · ${removed.length} removed`));
viewport.on('visiblechange', ({ ids: visible, entered, left }) => log('visiblechange', `${visible.length} visible · +${entered.length} −${left.length}`));
viewport.on('camerachange', camera => log('camerachange', `zoom ${(camera.zoom ?? 0).toFixed(1)} · pitch ${Math.round(camera.pitch ?? 0)}° · bearing ${Math.round(camera.bearing ?? 0)}°`));
viewport.on('configurationchange', config => log('configurationchange', `${config.projection} · terrain ${config.terrain ? 'on' : 'off'} · hillshade ${config.hillshade ? 'on' : 'off'}`));
viewport.on('diagnostic', error => log('diagnostic', `${error.code}: ${error.message}`));

// ---------- variant B index popover ----------
function closeIndex() { document.querySelector('.b-index')?.setAttribute('data-open', 'false'); }
slot('current')?.addEventListener('click', () => {
  const index = document.querySelector('.b-index')!; const open = index.getAttribute('data-open') !== 'true';
  index.setAttribute('data-open', String(open)); if (open) slot('search')!.querySelector('input')!.focus();
});
addEventListener('keydown', event => {
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || (event.target as HTMLElement).isContentEditable;
  if (event.key === '/' && !typing) {
    event.preventDefault(); if (variant === 'B') document.querySelector('.b-index')!.setAttribute('data-open', 'true');
    slot('search')!.querySelector('input')!.focus();
  }
  if (event.key === 'Escape') closeIndex();
});

// ---------- prototype switcher ----------
if (!import.meta.env.PROD) {
  const keys = Object.keys(variants) as VariantKey[];
  const go = (step: number) => { const url = new URL(location.href); url.searchParams.set('variant', keys[(keys.indexOf(variant) + step + keys.length) % keys.length]!); location.assign(url); };
  document.body.insertAdjacentHTML('beforeend', `<div class="proto-switcher"><button aria-label="Previous variant">←</button><span>${variant} · ${variants[variant]}</span><button aria-label="Next variant">→</button></div>`);
  const [previous, next] = document.querySelectorAll<HTMLButtonElement>('.proto-switcher button');
  previous!.onclick = () => go(-1); next!.onclick = () => go(1);
  addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable]') || target.closest('.maplibregl-canvas-container')) return;
    if (event.key === 'ArrowLeft') go(-1); if (event.key === 'ArrowRight') go(1);
  });
}

render();
void viewport.ready.then(() => select(current.id));
