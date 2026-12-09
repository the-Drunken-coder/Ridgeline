---
status: accepted
---

# Organize a viewport's features into feature groups with viewport-wide IDs

A viewport had one feature store with one `style` and one `name` function, so a consumer drawing several kinds of thing tagged every feature with a kind, branched on it in one style function, and filtered `getFeatures()` to reconcile each kind ([issue #149](https://github.com/the-Drunken-coder/Ridgeline/issues/149)). We add **feature groups**: named sets of features inside a viewport, each with its own appearance, display name rule and contents. Feature IDs stay unique across the whole viewport, so selection, events and `getFeature` keep working without naming a group. The existing viewport API becomes the default group and behaves as before.

## Decisions

- **Viewport-wide feature IDs.** An ID belongs to exactly one group. Adding an ID that another group holds is rejected.
- **Core concept, not the extension API.** A feature group is a consumer-facing core building block. It is not the pack seam that [ADR-0004](0004-tactical-mapping-toolkit.md) promises. That API is designed separately, when a real pack needs it. (2026-12-09: [ADR-0007](0007-tactical-map-package-for-atlas.md) cancels the pack seam; feature groups are unaffected.)
- **No ordering between groups.** Features still layer by geometry type (areas, then lines, then points, then labels). Groups do not stack against each other.
- **A group owns appearance, display name and interactivity.** A non-interactive group is drawn but ignores pointer input. The consumer can still select its features.
- **Viewport writes touch only the default group; viewport reads see every group.** A module that owns a group never loses its features to another module's `clear()`.
- **Groups are invisible to end users.** Built-in hover and picker UI do not show group names, and v1 has no group-wide show or hide.

## Considered options

- **IDs scoped per group.** Rejected because selection, `getFeature`, `datachange` and every interaction would then need a group to identify a feature, which would break the existing API.
- **Ordered groups, each with its own map layers.** Rejected for v1: it multiplies native layers and rendering cost, and no consumer needs it yet. Geometry-type layering already puts Atlas's operating-area outline under its assets.
- **Make groups the pack extension API.** Rejected because one consumer's presentation needs should not shape the pack seam.

## Implementation

The feature store keeps a single ID index for accepted snapshots and allocates membership indexes when the first named group is created. A replacement validates its complete batch before committing additions, updates, and removals. Equal features with independently comparable data keep their accepted snapshots. The store replaces features with values it cannot compare or with shared references whose relationships could change across IDs.

Group changes use the existing feature publication and selection cleanup paths. Pointer queries consult accepted group membership and the native hit's interactivity flag so a retired outline cannot become pickable while its replacement is loading. Drawing edits resolve the saved feature's group before applying an accepted change.
