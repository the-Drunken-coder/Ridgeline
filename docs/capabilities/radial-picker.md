---
title: Radial picker
group: Selection & interaction
summary: Choose one of several features that share a pointer hit.
order: 4
covers:
  - InteractionOptions.picker
---

## What it does

Click the center marker where three bridge sensors coincide. The picker gives each sensor its own button. Hover or focus a choice to preview it, then activate it to request selection. Turn the picker off and click again to request the top sensor immediately.

## Uses

- Distinguish co-located instruments whose symbols overlap.
- Inspect a crowded map with a keyboard after opening the picker.

## Adopt

Enable the picker on a mounted viewport. The application accepts a choice by applying the requested selection.

```ts
import { attachInteractions } from 'ridgeline-map';

const interactions = attachInteractions(viewport, { picker: true });
const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));

// On unmount: off(); interactions.destroy();
```

## Options and contract

`InteractionOptions.picker` defaults to true. Two or more hits open the picker. A single hit requests its ID directly. With the picker disabled, an overlapping click requests the top candidate. Matching attachment hits accompany the request.

The picker shows up to eight candidates per page. Previous and next controls appear only when there is more than one page. Arrow keys cycle among enabled candidates on that page. Enter activates the focused choice. Escape or Close dismisses the picker. Hovering or focusing a button previews its feature independently of selection.

## Limits and constraints

The clicked candidate list stays fixed as features move. Names, icons and availability update in place, retaining the button and its focus even when custom content is recreated. Removed choices become disabled and reintroducing the same ID enables its original slot. Opening another page or closing the picker releases the old content. Clicking outside or moving the camera dismisses the picker and preserves the applied selection. The attachment provides mouse and keyboard interaction.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

- [Selection & hover state](selection-hover-state.md)
- [Hover cards and custom choice content](hover-cards.md)
