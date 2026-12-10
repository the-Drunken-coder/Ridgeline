---
title: Drawing toolbar & inspector
group: Drawing & measurement
summary: Give map users a labeled tool rail, live measurements and editable shape fields.
order: 2
covers:
  - attachDrawingControls
---

## What it does

Pick a circle or rectangle under the map. The inspector shows its dimensions and live measurements. Edit a dimension or drag a map handle to see the other view update. Finish saves the shape and returns the toolbar to creation mode.

## Uses

- Offer a keyboard-accessible drawing workflow alongside the map.
- Enter precise segment distances and bearings, or change the dimensions of a circle or rectangle.

## Adopt

Mount two containers in your layout and pass them to the controls alongside your attached editor.

```ts
import { attachDrawingControls } from 'ridgeline-map';
import 'ridgeline-map/style.css';

const controls = attachDrawingControls(viewport, editor, {
  tools: document.querySelector<HTMLElement>('#drawing-tools')!,
  inspector: document.querySelector<HTMLElement>('#drawing-inspector')!,
  units: 'metric',
});
// On unmount:
controls.destroy();
```

## Options and contract

`attachDrawingControls(viewport, editor, options)` mounts into the supplied `tools` and `inspector` elements. The rail reflects the editor's enabled tools. The inspector follows the active draft, or offers to edit a selected ground feature. It exposes the editor's allowed style fields, measurements, permissions, snapping switches and submission actions.

Finish and Cancel stay at the top of the draft inspector, with save feedback below them. The draft shows its label, measurements, and geometry fields. Open **Drawing options** to change appearance, snapping, or units.

The inspector can select the exterior or a hole, add or remove holes, close rings, and edit individual segments. Choosing a directed segment highlights it on the map without changing the geometry or its undo history. Each numeric field commit makes one draft undo step.

`units` defaults to metric. Imperial changes displayed distances, dimensions and areas. Stored lengths remain meters and bearings remain degrees clockwise from north. Invalid polygon area displays as unavailable.

## Limits and constraints

The controls require an attached drawing editor. They remove their own nodes and subscriptions on destruction. The application owns the containers and the editor's lifetime. Draft undo and redo belong to the editor. To offer undo after acceptance, supply `history` with `undo`, `redo`, `canUndo` and `canRedo`. Invalidate accepted history affected by external updates and call `controls.refresh()` when availability changes.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Drawing & editing](drawing-editing.md) owns map gestures and tool restrictions. [Shape geometry & measurement](shape-geometry-measurement.md) describes the measurements.
