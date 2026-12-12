import { entries } from './discover';
import { entryPath, groups, searchEntries } from './entries';
import type { Entry } from './entries';

function link(entry: Entry) {
  const anchor = document.createElement('a');
  anchor.href = entryPath(entry);
  anchor.textContent = entry.title;
  return anchor;
}

export function setupNavigation(openEntry: (path: string) => void) {
  const filter = document.querySelector<HTMLInputElement>('#filter')!;
  const index = document.querySelector<HTMLElement>('#index')!;
  const dialog = document.querySelector<HTMLDialogElement>('#switcher')!;
  const query = dialog.querySelector<HTMLInputElement>('#query')!;
  const matches = dialog.querySelector<HTMLElement>('#matches')!;

  function markCurrent() {
    const path = location.pathname.replace(/\/$/, '');
    for (const anchor of index.querySelectorAll('a')) {
      if (anchor.pathname === path) anchor.setAttribute('aria-current', 'page');
      else anchor.removeAttribute('aria-current');
    }
  }

  function drawIndex() {
    const found = searchEntries(entries, filter.value);
    index.replaceChildren();
    for (const group of groups) {
      const members = found.filter(entry => entry.group === group);
      if (!members.length) continue;
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = group;
      section.append(heading);
      for (const entry of members) {
        section.append(link(entry));
      }
      index.append(section);
    }
    if (!found.length) index.textContent = 'No matching entries.';
    index.scrollTop = 0;
    markCurrent();
  }

  function drawMatches() {
    matches.replaceChildren();
    for (const entry of searchEntries(entries, query.value)) {
      const anchor = link(entry);
      const group = document.createElement('small');
      group.textContent = entry.group;
      anchor.append(group);
      matches.append(anchor);
    }
    if (!matches.childElementCount) matches.textContent = 'No matching entries.';
  }

  function openSwitcher() {
    query.value = '';
    drawMatches();
    dialog.showModal();
    query.focus();
  }

  filter.addEventListener('input', drawIndex);
  query.addEventListener('input', drawMatches);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      matches.querySelector('a')?.click();
    }
  });
  document.querySelector('#open-switcher')!.addEventListener('click', openSwitcher);
  document.querySelector('#close-switcher')!.addEventListener('click', () => dialog.close());
  document.addEventListener('keydown', event => {
    const target = event.target;
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || dialog.open ||
        (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]')))) return;
    event.preventDefault();
    openSwitcher();
  });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const anchor = event.target instanceof Element && event.target.closest('a');
    if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== location.origin ||
        !entries.some(entry => entryPath(entry) === anchor.pathname)) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    openEntry(anchor.pathname + anchor.hash);
  });
  drawIndex();
  return () => {
    markCurrent();
    const current = index.querySelector<HTMLElement>('[aria-current]');
    if (!current) return;
    // Reveal the entry without scrolling the page away from the demo.
    const top = current.offsetTop;
    const bottom = top + current.offsetHeight;
    if (top < index.scrollTop) index.scrollTop = top;
    else if (bottom > index.scrollTop + index.clientHeight) index.scrollTop = bottom - index.clientHeight;
  };
}
