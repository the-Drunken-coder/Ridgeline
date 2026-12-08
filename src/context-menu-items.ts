import type { Viewport } from './types';

export type ContextMenuEntry = {
  label: string;
  icon?: string;
  disabled?: boolean;
  onSelect: () => void;
} | { separator: true };

export function createContextMenuItems(host: Pick<Viewport, 'getIcon'>, items: ContextMenuEntry[], select: (action: () => void) => void) {
  const menu = document.createElement('div');
  menu.className = 'rl-context-items';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Map actions');
  const choices: { button: HTMLButtonElement; disabled: boolean; label: string }[] = [];
  for (const entry of items) {
    if ('separator' in entry) {
      const separator = document.createElement('div');
      separator.setAttribute('role', 'separator');
      menu.append(separator);
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.setAttribute('role', 'menuitem');
    const url = entry.icon ? host.getIcon(entry.icon)?.url : undefined;
    if (url) {
      const image = document.createElement('img');
      image.src = url;
      image.alt = '';
      button.append(image);
    }
    button.append(entry.label);
    const { onSelect, disabled = false } = entry;
    if (disabled) button.setAttribute('aria-disabled', 'true');
    else button.addEventListener('click', () => select(onSelect));
    menu.append(button);
    choices.push({ button, disabled, label: entry.label.trimStart().toLocaleLowerCase() });
  }
  if (choices.length === 0) return;
  const enabled = choices.filter(choice => !choice.disabled);

  function nextEnabled(direction: 1 | -1, prefix = '') {
    const current = choices.findIndex(choice => choice.button === document.activeElement);
    for (let offset = 1; offset <= choices.length; offset++) {
      const index = (current + offset * direction + choices.length) % choices.length;
      const choice = choices[index];
      if (choice && !choice.disabled && choice.label.startsWith(prefix)) return choice.button;
    }
  }

  menu.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    let next: HTMLButtonElement | undefined;
    switch (event.key) {
      case 'ArrowDown': next = nextEnabled(1); break;
      case 'ArrowUp': next = nextEnabled(-1); break;
      case 'Home': next = enabled[0]?.button; break;
      case 'End': next = enabled.at(-1)?.button; break;
      default:
        if (event.key === ' ' || Array.from(event.key).length !== 1) return;
        next = nextEnabled(1, event.key.toLocaleLowerCase());
    }
    event.preventDefault();
    event.stopPropagation();
    next?.focus();
  });
  return {
    element: menu,
    focus: () => (enabled[0] ?? choices[0])?.button.focus({ preventScroll: true }),
  };
}
