# Spec: Report which features are on screen

Source: [GitHub issue #157](https://github.com/the-Drunken-coder/Ridgeline/issues/157)

Imported: 2026-12-08

**Kind:** spec

Source request: #152 (split from #150). Approval: the maintainer accepted the behaviour in triage on 2026-12-08 and delegated technical details. Glossary: **Visible feature** ([GLOSSARY.md](https://github.com/the-Drunken-coder/Ridgeline/blob/480a78e/GLOSSARY.md)).

## Problem Statement

A **Consumer** that shows "what's in view" (Atlas's visible-assets list) has to run `queryFeatures` over the whole canvas on every render, filter it, and de-duplicate it itself. That does work every frame even when nothing changed, and every consumer re-implements it.

## Solution

The viewport reports the set of **Visible features**. A feature is visible when any part of it is on screen and on the near side of the globe. Being hidden only behind terrain still counts. Features styled to be invisible do not. Consumers can ask for the current set at any time, or listen for a change event. The event fires live while the map moves, at most once per frame and only when the set actually changes. Reporting costs nothing when nobody is listening.

## User Stories

1. As a consumer developer, I want to ask which features are visible right now, so that I can render an "in view" list on demand.
2. As a consumer developer, I want an event when the visible set changes, so that I don't poll on every render.
3. As a consumer developer, I want the event only when the set really changes, so that my list doesn't re-render for nothing.
4. As an operator, I want an "in view" list to update while I pan, so that it matches what I see.
5. As an operator, I want a fast pan not to freeze the map, so reports are capped at once per frame.
6. As a consumer developer, I want a line or area to count as soon as any part is on screen, so that a long route crossing the view is listed.
7. As an operator, I want a unit on the far side of the globe not to be listed, because I can't see it.
8. As an operator, I want a unit behind a mountain to still be listed, because it's in the area I'm looking at.
9. As a consumer developer, I want features styled invisible to be excluded, so that hidden helpers don't show up.
10. As a consumer developer, I want features in every group included, so that I can filter by group with `getGroupName`.
11. As a consumer developer, I want changes without input to update the set (live upserts moving features into view, camera animations, resize, projection or basemap changes), so that the list stays right.
12. As a consumer developer, I want removed features to leave the set immediately, so that the list never names missing features.
13. As a consumer developer, I want no per-frame cost while nobody listens, so that apps that don't use this pay nothing.
14. As a consumer developer, I want airborne entities and models to count by where they're drawn, so that the list matches the screen.

## Implementation Decisions

- **Getter.** `viewport.getVisibleFeatures(): string[]` returns feature IDs, sorted for stable comparison.
- **Event.** `visiblechange: { ids: string[]; entered: string[]; left: string[] }` in `ViewportEvents`. It fires only when the set changes, at most once per frame, including during camera movement.
- **Visibility rule.** Any part of the feature's displayed representation (including models and airborne positions) is inside the viewport's screen area and in front of the globe. Terrain occlusion is not tested. Features whose resolved appearance draws nothing are excluded. Non-interactive groups are included, because this is a display report, not a pointer path.
- **Cost.** Tracking starts with the first `visiblechange` subscriber and stops when the last one leaves. `getVisibleFeatures()` computes on demand when nobody subscribes.
- **Triggers.** Camera move, resize, projection change, style reload, data changes and entity position changes.

## Testing Decisions

- **Good tests** use the public viewport and check reported IDs against known camera and feature setups, never internals.
- **Seam:** the browser harness (prior art: the `queryFeatures` and camera cases under `tests/browser`, also run packaged). Cases:
  - A point panned into and out of view fires one event each way.
  - A line crossing the view counts.
  - A point on the globe's far side doesn't count.
  - An invisible-styled feature doesn't count.
  - An upsert moving a feature into view fires.
  - No event fires when the set is unchanged during a pan.
  - No tracking cost without subscribers (a listener-count or frame-work check).

## Out of Scope

- Terrain occlusion tests.
- Per-group filter options (use `getGroupName`).
- Visibility percentage or partial-visibility detail.

## Further Notes

- Implementation ticket: #152. Parent: #150.

