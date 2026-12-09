---
title: Context menus
group: Selection & interaction
summary: Offer application actions at a screen point or pin a menu to a geographic location.
order: 5
covers:
  - InteractionOptions.contextMenu
  - event:contextmenu
---

## What it does

Right-click the map and choose **Mark this location** to place a field note at the clicked coordinates. Open another menu and pan the map. The geographic option keeps the menu beside its anchor as long as that location stays visible.

## Uses

- Mark a field observation at the original clicked location.
- Offer actions for the feature under the pointer, including disabled actions when appropriate.

## Adopt

Return action items from the context menu callback on a mounted viewport.

```ts
import { attachInteractions } from 'ridgeline-map';

const interactions = attachInteractions(viewport, {
  contextMenu: ({ lngLat }) => ({
    anchor: 'geographic',
    items: [{ label: 'Center here', onSelect: () => viewport.setCamera({ center: lngLat }) }],
  }),
});

// On unmount: interactions.destroy();
```

## Options and contract

- `event:contextmenu` supplies the right-click's screen point, original geographic location, ordered feature hits, attachment hits and original mouse event. It also fires on empty map.
- `InteractionOptions.contextMenu(interaction, close)` installs an application callback. Return `null` for no UI, `{ items }` for a keyboard-operated menu, or an element or `{ element, dispose? }` for custom markup. The callback can dismiss its own menu with `close()`.
- Each item has a `label`, an `onSelect` callback and optional `disabled` and `icon` fields. The icon names a registered viewport icon with a URL. Use `{ separator: true }` for dividers. A list without actions opens no menu.
- Click, Enter or Space runs an enabled action once and closes the menu. Thrown actions report `CALLBACK_FAILED` and still close it. Focus starts on the first enabled action, or the first disabled action when all are disabled. Disabled actions remain readable to assistive technology and cannot run. Arrow Up/Down cycle through enabled actions, Home/End jump to the ends, and typing a character finds the next matching label. Long menus scroll to keep focus visible. Escape restores previous focus. Tab or Shift+Tab closes the menu and continues normal focus traversal.
- Add `anchor: 'geographic'` beside `items` or `element` to mark the original location and follow it through pan, zoom and resize. The menu flips at viewport edges and adjusts to content size. Use the original `lngLat` in the action. Style the marker with `--rl-context-anchor-color`, and style the UI with `--rl-surface`, `--rl-text`, `--rl-border`, `--rl-active` and `--rl-muted` on `.rl-ui`.

## Limits and constraints

Screen-anchored menus close on camera movement or resize. A geographic menu requires a click on the map surface and closes when the anchor leaves view. Clicking the map closes a geographic menu, returns focus to the map and performs the ordinary click action. Acquiring interaction ownership dismisses open menus and suppresses new context events.

Calling `close` synchronously inside the callback keeps that operation closed. If closure, replacement or destruction supersedes custom markup, its disposer runs once without letting the stale result take focus. Custom markup owns its own keyboard behavior.

## Related

<!-- used-in:start -->

Used in

- [Act on a unit from the map](combinations/act-on-a-unit.md)

<!-- used-in:end -->

- [Clicking & hovering features](clicking-hovering-features.md)
- [Selection & hover state](selection-hover-state.md)
