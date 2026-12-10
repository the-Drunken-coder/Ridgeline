---
title: Keep an in-view asset list in step with the map
summary: Pan the map to update a field-team list, or choose a row to fly to that team.
uses: [visible-features, feature-groups, selection-hover-state, camera-control]
---

## What it does

Pan or zoom to change the list of field teams. The visitor center appears on the map and belongs to a separate group. Hover over a team on the map to highlight its row. Click a marker to select it, or choose its row to select it and fly closer.

## Uses

Keep a field coordinator's roster short enough to scan while they inspect one part of a valley.

## Adopt

Given a populated field-team group, connect its roster to a ready viewport. The list renderer takes the visible IDs, selected IDs and hovered ID. Call `choose` from a row's click handler. The Code tab includes the button rendering.

```ts
import type { Viewport } from 'ridgeline-map';

function bindRoster(viewport: Viewport,
  render: (visible: string[], selected: string[], hovered?: string) => void) {
  let hovered: string | undefined;
  function refresh() {
    const teams = viewport.getVisibleFeatures().filter(id => viewport.getGroupName(id) === 'field-teams');
    render(teams, viewport.getSelection(), hovered);
  }
  const canvas = viewport.map.getCanvas();
  const clearHover = () => { hovered = undefined; refresh(); };
  canvas.addEventListener('mouseleave', clearHover);
  const listeners = [
    viewport.on('visiblechange', refresh),
    viewport.on('selectionchange', refresh),
    viewport.on('hover', ({ features }) => { hovered = features[0]?.id; refresh(); }),
  ];
  refresh();
  return {
    choose(id: string) {
      const team = viewport.getFeature(id);
      if (team?.geometry.type !== 'Point') return;
      const [lng, lat] = team.geometry.coordinates;
      viewport.setSelection([id]);
      viewport.setCamera({ center: [lng!, lat!], zoom: 16 }, { duration: 650 });
    },
    dispose() {
      canvas.removeEventListener('mouseleave', clearHover);
      for (const off of listeners) off();
    },
  };
}
```

## Options and contract

- Read initial membership and subscribe to changes with [Visible features](../visible-features.md#options-and-contract).
- Filter IDs by the field-team group with [Feature groups](../feature-groups.md#options-and-contract).
- Highlight the applied selection and set it from a row with [Selection & hover state](../selection-hover-state.md#options-and-contract).
- Set the destination center, zoom and duration with [Camera control](../camera-control.md#options-and-contract).

## Limits and constraints

- [Visible feature membership](../visible-features.md#limits-and-constraints)
- [Group membership and interaction](../feature-groups.md#limits-and-constraints)
- [Selection and preview](../selection-hover-state.md#limits-and-constraints)
- [Camera movement](../camera-control.md#limits-and-constraints)

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Act on a unit from the map](act-on-a-unit.md)
