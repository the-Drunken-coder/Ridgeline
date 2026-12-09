---
title: Drawing & editing
group: Drawing & measurement
summary: Place shapes on the map and reshape existing features with draggable or keyboard-operated handles.
order: 1
covers:
  - attachDrawing
  - DRAWING_TOOLS
---

## What it does

Choose **Line**, place two or more vertices on the map, then choose **Finish** in the inspector. The demo selects the accepted drawing. Click empty map to clear selection, or select a feature and choose **Edit drawing** to change it.

## Uses

- Trace a route or outline a boundary over the basemap.
- Adjust a saved shape while preserving its identity, properties and drawing parameters.

## Adopt

```ts
import { attachDrawing } from 'ridgeline-map';

const editor = attachDrawing(viewport, {
  createFeature: () => ({ id: crypto.randomUUID(), properties: {} }),
  submit: () => ({ accepted: true }),
});
editor.start('line');
// After the user places vertices:
await editor.finish();
// When the view unmounts:
editor.destroy();
```

## Options and contract

`attachDrawing(viewport, options)` connects a drawing session to ground input and renders the draft, handles and snap feedback. Call `start(tool)` to create a shape or `edit(id)` to edit an existing ground point, line or polygon. Choose Finish to submit, or cancel with Escape. Only one editor can attach to the same MapLibre map, including through forwarding wrappers.

`DRAWING_TOOLS` lists line, polygon, rectangle, circle and single-headed arrow. Restrict creation with `tools`. Lines, arrows and polygons take successive vertices. A circle takes a center and radius point. A rectangle takes a center and corner. Drag the movement handle to translate the shape. Use a + handle to insert a vertex, arrow keys to move a focused handle, Shift for larger steps, and Delete or Backspace to remove an ordinary vertex.

`createFeature` provides an unused ID and properties before placement. `submit(change, signal)` receives the before and after features. Persist atomically against the baseline and return a decision. The editor applies the accepted create, update or deletion to the viewport. Rejection keeps the draft available for correction. Set `defaults` and `styleFields` to choose the initial appearance and which fields can change.

Save the version-1 `drawing` foreign member (shape and style) with geometry and properties. This preserves circle radius, rectangle dimensions and bearing, arrow direction and polygon holes. Reload permits coordinate rounding within 0.0000001 degrees with the same geometry type and topology. A geometry-only edit to an imported feature keeps its ordinary appearance. Changing its drawing style adds metadata that overrides the corresponding consumer styling. Undoing that style change before submission keeps an imported feature ordinary. Polygon shapes have a distinct union member with optional open holes. Version-1 polygons without holes remain valid.

`setActiveSegment({ ring, index })` highlights a directed segment without changing history or geometry. Pass `undefined` to clear it. The inspector updates this feedback automatically. The snap ring is solid for vertices and dashed for edges.

## Limits and constraints

- An active draft reserves feature clicks, hover, context menus and selection requests. Camera navigation remains available. Native navigation settles a handle gesture as one undo step. During native pan or rotation, preview pauses and release resumes targeting without placing a point. Programmatic camera frames and live entity updates invalidate pending targets without ending a valid gesture. Direct MapLibre listeners must respect the interaction owner.
- Screen input needs valid displayed ground before snapping. Sky, missing terrain or a loading replacement source leaves the last valid geometry in place. The ground target follows the stationary pointer as the camera changes. Set `visualFeedback: false` to hide the footprint and crosshair while keeping placement validation and snapping. The contact cue works without interaction UI or drawing controls. Disabled terrain permits ground input, while a failed or loading terrain source suspends it.
- Vertex snapping defaults on and edge snapping is opt-in. Eligible visible targets must be within 12 CSS pixels. A vertex wins when an edge is at most one pixel closer. Edge snapping follows the rendered path, including polygon holes. The editor copies the location. Alt bypasses both snap modes. `setSnapping` controls the master switch and `setEdgeSnapping` retains the edge preference when the master is off. Read the switches with `getSnapping()` and `getEdgeSnapping()`. Ordinary GeoJSON retains its longitude span. Saved drawings snap along their unwrapped display at the date line. The snap copies the published ground coordinate, while the filter sees current accepted feature data.
- `canSnap` filters candidate features. A throwing filter excludes that candidate. If the callback changes the scene, permissions, snap policy or draft, obsolete input is discarded. Unrelated updates preserve a valid target. Release resolves displayed ground and snapping once. Alt bypass skips the filter. Other permitted targets or valid unsnapped ground remain usable after a filter failure.
- `canEdit` runs before edits and submission, including after the first point of a new drawing. Call `refreshPermissions()` after permission changes. A throwing check preserves the draft and blocks the operation. Repair it and refresh to resume. Each failing callback reports `CALLBACK_FAILED` with cause, feature ID and operation at most once per ten seconds per attachment for that callback across features and operations, including diagnostics and `onError`. Success, permission refresh and draft replacement do not reset the interval.
- Touch taps place points, one finger drags handles and two fingers navigate. Use explicit Finish or Cancel. Multi-touch or capture loss settles the valid part of a drag. One finger on the canvas cannot pan an active draft. Permission loss retires mouse and touch input even if restored before release. Ending a handle drag outside the page still cleans it up. Pen-specific placement and double-tap completion are unsupported. Physical touch-device acceptance remains pending.
- Entities use their own editing workflow. Saved geographic positions stay bounded at the date line. The renderer can unwrap them for display.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Drawing toolbar & inspector](drawing-toolbar-inspector.md) supplies the controls. [Headless drawing session](headless-drawing-session.md) covers draft history, submission conflicts and exact edits.
