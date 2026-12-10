---
title: Clicking & hovering features
group: Selection & interaction
summary: Find the features under the pointer and control what a double-click does to the camera.
order: 2
covers:
  - attachInteractions
  - InteractionOptions.hover
  - InteractionOptions.visualFeedback
  - MapConfiguration.featureDoubleClickZoom
  - event:click
  - event:doubleclick
  - event:hover
---

## What it does

Click or hover near the river gauge at the center of the demo and inspect the hits in Events. Increase the pick radius to reach it from farther away. Toggle double-click zoom and try double-clicking both the gauge and an empty part of the map.

## Uses

- Give a small marker a larger pointer target while keeping its artwork the same size.
- Let a double-click open a feature inspector while preserving the current zoom.

## Adopt

Subscribe on a mounted viewport. Add the optional interaction UI for hover cards, cursor feedback and overlapping choices.

```ts
import { attachInteractions } from 'ridgeline-map';

const interactions = attachInteractions(viewport);
viewport.configure({ featureDoubleClickZoom: false });
const off = viewport.on('doubleclick', ({ features }) => console.log(features[0]?.id));

// On unmount: off(); interactions.destroy();
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `event:click` | Fires immediately for each map click, including empty map. |
| `event:doubleclick` | A mouse double-click emits two clicks followed by one double-click. Both use the same picking rules, with 12 CSS pixels of tolerance for artwork. |
| `event:hover` | Reports changes to the top hit, including a move onto empty map. The viewport rechecks the scene after drawing, so features can move under a stationary pointer. |
| `attachInteractions` | Adds optional UI to a viewport. A single hit requests that feature, an ordinary empty click requests clearing, and overlapping hits open the picker by default. The returned handle has `close()` and `destroy()`. Import `ridgeline-map/style.css` for the UI. |
| `InteractionOptions.hover` | Defaults to true. Set false to disable the attachment's hover card and its preview while continuing to receive viewport hover events. |
| `InteractionOptions.visualFeedback` | Defaults to true. Shows grab over the map, grabbing while pressed, and a pointer over selectable features. Set false to manage cursors yourself. |
| `MapConfiguration.featureDoubleClickZoom` | Defaults to true. Set false at viewport creation or through `configure` to suppress zoom on interactive feature hits. Empty map and non-interactive features retain native double-click zoom. |

Each pointer event supplies the consumer `features` in topmost-first order, `attachments` as entity/attachment ID pairs, canvas `point` in CSS pixels, `lngLat` in degrees and the `originalEvent`. An empty hit has an empty feature list.

Set `pickRadius` in a point's style to a finite, nonnegative radius in CSS pixels from its projected position. Click, hover and right-click use that exact circle. Visible artwork remains pickable beyond it. Directly hit artwork has priority over another point's invisible margin.

## Limits and constraints

Drawing suppresses double-click events while it owns interaction. Other active owners also suppress ordinary feature clicks and hover and take cursor priority. The interaction attachment supports mouse and keyboard. Drawing supplies its own touch gestures. Physical-device acceptance and a complete accessibility audit remain pending. A double-click handler may already have received both clicks before it runs.

Non-interactive groups, the feature under edit and withheld representations are excluded. Independently visible parts can still be hit. A hidden circle with a missing or fully transparent icon adds no invisible target. Rectangle selection ignores the pick radius. Model hits use projected bounds and can include gaps in the artwork.

## Related

<!-- used-in:start -->

Used in

- [Act on a unit from the map](combinations/act-on-a-unit.md)

<!-- used-in:end -->

- [Selection & hover state](selection-hover-state.md)
- [Hover cards](hover-cards.md)
- [Radial picker](radial-picker.md)
- [Context menus](context-menus.md)
