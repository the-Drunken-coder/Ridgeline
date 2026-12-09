---
title: Hover cards
group: Selection & interaction
summary: Show a feature's name and icon or render live application content beside the pointer.
order: 3
covers:
  - InteractionOptions.renderFeature
---

## What it does

Hover over the gauge in the center of the map. The default card shows its display name and registered icon, when available. Switch on the water level to see custom card content. Ridgeline positions the card and previews the feature.

## Uses

- Identify a station without selecting it.
- Include the latest reading beside its name without opening a separate panel.

## Adopt

On a mounted viewport with named features, return a DOM element for each feature.

```ts
import { attachInteractions } from 'ridgeline-map';

const interactions = attachInteractions(viewport, {
  renderFeature(feature) {
    const title = document.createElement('strong');
    title.textContent = viewport.getName(feature);
    return title;
  },
});

// On unmount: interactions.destroy();
```

## Options and contract

`InteractionOptions.renderFeature` receives a feature and returns an `HTMLElement` or `{ element, dispose? }`. The same renderer supplies content inside radial picker choices. Ridgeline manages placement and lifetime. The optional disposer releases resources owned by the application.

The default renderer inserts the display name as text and uses the feature's registered icon. Position-only updates preserve unchanged default content. Affected visible custom content is recreated on feature updates. Its previous disposer runs once. A replaced registered icon refreshes affected choices.

## Limits and constraints

The card describes the top hit. Opening a picker or menu hides it. Removed features lose their cards. Disable cards through the hover option in [Clicking & hovering features](clicking-hovering-features.md).

If a custom renderer throws, Ridgeline reports `CALLBACK_FAILED` for that feature and uses default content. A failing name callback falls back to the ID. A failing style callback leaves the name available without its icon. Rendering or disposal can synchronously replace or close the UI. Superseded content is disposed once, including content returned after destruction.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

- [Clicking & hovering features](clicking-hovering-features.md)
- [Radial picker](radial-picker.md)
