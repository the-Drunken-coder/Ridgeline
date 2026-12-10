---
title: Selection & hover state
group: Selection & interaction
summary: Apply selected feature IDs and preview one feature independently.
order: 1
covers:
  - Viewport.setSelection
  - Viewport.getSelection
  - Viewport.preview
  - Viewport.requestSelection
  - event:selectionchange
  - event:selectionrequest
---

## What it does

The application decides which features are selected. A selection request gives it a chance to apply, change or decline the proposed IDs. In the demo, switch the selected station, then hover over the other station to see how a temporary highlight works alongside selection.

## Uses

- Keep a selected row in a station list highlighted on the map.
- Preview a candidate while the user decides which feature to select.

## Adopt

Given a mounted viewport containing a feature with ID `river`, accept requests and read back the applied selection.

```ts
import type { Viewport } from 'ridgeline-map';

function selectRiver(viewport: Viewport) {
  const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
  viewport.requestSelection(['river']);
  const selected = viewport.getSelection(); // ['river']
  off();
  return selected;
}
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.requestSelection` | Proposes distinct existing IDs. Optional attachment hits use `{ entityId, attachmentId }` and must belong to a proposed entity and an existing attachment. |
| `event:selectionrequest` | Delivers the proposed `{ ids, attachments }`. The application chooses whether to call `setSelection`. An empty ID list proposes clearing selection. |
| `Viewport.setSelection` | Replaces the selected IDs with distinct IDs present in the feature store. Pass `[]` to clear them. Programmatic selection can include a feature from a non-interactive group. |
| `event:selectionchange` | Each call to `setSelection` emits `{ ids }` with the applied IDs. |
| `Viewport.getSelection` | Returns a fresh array of selected IDs in insertion order. |
| `Viewport.preview` | Highlights one existing ID independently of selection. Pass `null` to clear the highlight. An unknown ID also clears it. |

Selected labels have placement priority. Per-feature style rules control the appearance of selection and preview.

## Limits and constraints

An active interaction owner suppresses selection requests. Removing a feature clears its selection and preview. Consumers tracking removals can listen for `datachange`. Selection changes update label priority without replacing features, including after basemap reload. Selected labels still compete for placement with other selected labels. Explicit selected appearance takes precedence over hover for the same style field.

## Related

<!-- used-in:start -->

Used in

- [Act on a unit from the map](combinations/act-on-a-unit.md)
- [Keep an in-view asset list in step with the map](combinations/in-view-asset-list.md)

<!-- used-in:end -->

- [Clicking & hovering features](clicking-hovering-features.md)
- [Radial picker](radial-picker.md)
