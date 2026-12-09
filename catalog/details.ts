import type { Entry } from './entries';
import { entryPath } from './entries';

const guide = document.querySelector<HTMLElement>('#guide')!;
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

export function selectTab(tab: HTMLButtonElement = tabs[0]!) {
  for (const button of tabs) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')!)!.hidden = !selected;
  }
}

for (const [index, button] of tabs.entries()) {
  button.addEventListener('click', () => selectTab(button));
  button.addEventListener('keydown', event => {
    const destination: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
    const target = destination[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = tabs[(target + tabs.length) % tabs.length]!;
    selectTab(next);
    next.focus();
  });
}

export function showGuide(entry: Entry | undefined) {
  document.querySelector('#group')!.textContent = entry?.group ?? 'Capability catalog';
  document.querySelector('#entry-title')!.textContent = entry?.title ?? 'Entry not found';
  document.querySelector('#summary')!.textContent = entry?.summary ?? 'Choose an entry from the index.';
  guide.replaceChildren();
  for (const section of entry?.sections ?? []) {
    const block = document.createElement('section');
    // HTML compiled from the repository's Markdown during the Vite build.
    block.innerHTML = section.html;
    const heading = document.createElement('h2');
    heading.textContent = section.title;
    heading.id = section.title.toLowerCase().replaceAll(' ', '-');
    block.prepend(heading);
    guide.append(block);
  }
  if (entry) {
    for (const anchor of guide.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      const url = new URL(anchor.getAttribute('href')!, location.origin + entryPath(entry));
      if (url.origin === location.origin && url.pathname.endsWith('.md')) anchor.href = url.pathname.slice(0, -3) + url.hash;
    }
  }
  guide.scrollTop = 0;
  selectTab();
}
