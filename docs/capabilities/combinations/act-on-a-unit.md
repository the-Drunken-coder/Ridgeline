---
title: Act on a unit from the map
summary: Center a field team at the current zoom, then check in the selected teams from their map menu.
uses: [clicking-hovering-features, context-menus, selection-hover-state, camera-control]
---

## What it does

Double-click a field team to center it at the current scale. Click one team and Shift-click another to select both. Right-click either selected team and choose **Check in selected teams**. The receipt names both teams. Right-click a different team to select it before opening its menu.

## Uses

Record a local check-in for one or several field teams while keeping the surrounding area in view.

## Adopt

Install the interactions on a ready viewport containing team points. Supply your application's check-in callback.

```ts
import { attachInteractions, type Viewport } from 'ridgeline-map';

function mountCheckIn(viewport: Viewport, checkIn: (ids: string[]) => void) {
  const { featureDoubleClickZoom } = viewport.getConfiguration();
  viewport.configure({ featureDoubleClickZoom: false });
  const accept = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
  const focus = viewport.on('doubleclick', ({ features }) => {
    const team = features[0];
    if (team?.geometry.type !== 'Point') return;
    const [lng, lat] = team.geometry.coordinates;
    viewport.setCamera({ center: [lng!, lat!] });
  });
  const actions = attachInteractions(viewport, {
    additiveSelection: true,
    contextMenu: ({ features }) => {
      const team = features[0];
      if (!team) return null;
      if (!viewport.getSelection().includes(team.id)) viewport.setSelection([team.id]);
      return { items: [{ label: 'Check in selected teams',
        onSelect: () => checkIn(viewport.getSelection()) }] };
    },
  });
  return () => {
    actions.destroy();
    accept();
    focus();
    viewport.configure({ featureDoubleClickZoom });
  };
}
```

## Options and contract

- Set `featureDoubleClickZoom` to false and listen for [feature double-clicks](../clicking-hovering-features.md#options-and-contract).
- Return action items from [the context menu callback](../context-menus.md#options-and-contract).
- Accept selection requests, retain a selected team set and read it when the action runs with [Selection & hover state](../selection-hover-state.md#options-and-contract). The demo enables [Shift-click](../multi-selection.md#options-and-contract).
- Set only the center with [Camera control](../camera-control.md#options-and-contract).

## Limits and constraints

- [Feature picking and double-click ownership](../clicking-hovering-features.md#limits-and-constraints)
- [Menu lifetime and interaction ownership](../context-menus.md#limits-and-constraints)
- [Applied selection](../selection-hover-state.md#limits-and-constraints)
- [Camera movement](../camera-control.md#limits-and-constraints)

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Keep an in-view asset list in step with the map](in-view-asset-list.md)
