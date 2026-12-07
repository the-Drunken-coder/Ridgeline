# Spec: Feature groups

Source: [GitHub issue #154](https://github.com/the-Drunken-coder/Ridgeline/issues/154)

Imported: 2026-12-07

**Kind:** spec

Source request: #149. Also covers item 4 of #150 (static overlay geometry).
Decision record: [ADR-0006](https://github.com/the-Drunken-coder/Ridgeline/blob/3454021/docs/adr/0006-feature-groups.md). Glossary term: **Feature group** ([GLOSSARY.md](https://github.com/the-Drunken-coder/Ridgeline/blob/3454021/GLOSSARY.md)).
Approval: the maintainer accepted every design decision in triage on 2026-12-07 and delegated internal API details.

## Problem Statement

A **Viewport** holds every **Feature** in one store, with one appearance rule and one **Display name** rule fixed when the viewport is created. A **Consumer** that shows several kinds of thing (assets, observations, drawn areas, an operating-area outline) has to fold them into that single store and that single rule. In practice:

- Every feature carries a made-up `kind` property so the one style function can branch on it.
- Each kind is reconciled by reading every feature, filtering by kind, diffing, then upserting and removing.
- No kind can live in its own module, because they share the store and the style. Atlas's map component is about 550 lines with 14 effects.
- Static overlays such as an operating-area outline are drawn as raw MapLibre sources. The consumer must re-add them after every basemap change, and they are not real features.

## Solution

A consumer can split a viewport's features into **Feature groups**. Each group has a name and its own appearance rule, display name rule and contents, and can be made non-interactive. A group's contents can be replaced in one call, and Ridgeline works out what was added, changed and removed. Each kind of thing can then live in its own module with its own group.

Feature IDs stay unique across the whole viewport, so selection, events and feature lookups work without naming a group. The existing viewport API becomes the default group and behaves exactly as before. Operators see no difference in the map UI. Groups are an app-builder tool.

## User Stories

1. As a consumer developer, I want to create a named feature group with its own style function, so that each kind of feature is styled without branching on a tag.
2. As a consumer developer, I want each group to have its own display name rule, so that hover text and picker labels fit each kind.
3. As a consumer developer, I want to replace a group's whole contents in one call, so that I don't have to diff my rows against the map myself.
4. As a consumer developer, I want replacing a group's contents to produce a single data change, so that the map and my listeners update once, not per feature.
5. As a consumer developer, I want to upsert and remove individual features in a group, so that a live feed of 1,000 points doesn't resend the whole list on every update.
6. As a consumer developer, I want to clear a group, so that I can empty one kind without touching others.
7. As a consumer developer, I want to read one group's features, so that a module only sees what it owns.
8. As a consumer developer, I want to re-evaluate one group's styles without resending data, so that a theme or filter change only restyles what changed.
9. As a consumer developer, I want to destroy a group, so that unmounting a module removes everything it drew.
10. As a consumer developer, I want destroying a group twice to be safe, so that cleanup code in UI frameworks doesn't throw.
11. As a consumer developer, I want a clear error when I use a group after destroying it, so that lifecycle bugs surface instead of silently doing nothing.
12. As a consumer developer, I want a clear error when I create two groups with the same name, so that two modules don't collide by accident.
13. As a consumer developer, I want feature IDs to stay unique across the whole viewport, so that selection and events identify a feature without naming its group.
14. As a consumer developer, I want adding a feature whose ID another group holds to be rejected with no change, so that one ID never means two things.
15. As a consumer developer, I want my existing `createViewport` style, name and feature calls to keep working unchanged, so that adopting groups is optional.
16. As a consumer developer, I want viewport-level `upsert`, `remove` and `clear` to affect only the default group, so that another module's `clear()` never wipes my group.
17. As a consumer developer, I want viewport-level lookups (`getFeature`, `getFeatures`, `getName`, `getStyle`, `queryFeatures`) to cover every group, so that cross-cutting code still sees the whole map.
18. As a consumer developer, I want `getName` and `getStyle` to use the feature's own group rules, so that built-in UI shows each feature correctly.
19. As a consumer developer, I want to ask which group a feature belongs to, so that I can route a click or selection to the module that owns it.
20. As a consumer developer, I want event payloads to stay unchanged, so that existing listeners keep working.
21. As a consumer developer, I want selection to span groups, so that an operator can select an asset and an observation together.
22. As a consumer developer, I want removing, clearing or destroying a group to drop its features from the selection, so that the selection never names missing features.
23. As a consumer developer, I want to make a group non-interactive, so that an operating-area outline is drawn but never picked, hovered or box-selected.
24. As a consumer developer, I want to still select a non-interactive feature from code, so that my app can highlight it when needed.
25. As a consumer developer, I want features with drawing data to live in any group, so that user-drawn shapes can have their own module.
26. As a consumer developer, I want a drawing's own style to keep overriding its group's style, so that saved drawings look as they were drawn.
27. As a consumer developer, I want features with entity data to live in any group, so that airborne assets can be one group and ground units another.
28. As a consumer developer, I want group contents to survive basemap changes, projection changes and WebGL context restoration, so that I never re-add overlays myself.
29. As a consumer developer, I want each group typed over its own feature properties, so that each style function sees the right property types.
30. As a consumer developer, I want groups to import from the published `ridgeline-map` package, so that they work outside the playground.
31. As an operator, I want the map to look and behave the same whether or not the app uses groups, so that I don't have to learn anything new.
32. As an operator, I want clicking an operating-area outline to do nothing, so that it never gets in the way of picking an asset inside it.
33. As an operator, I want hover and the radial picker to keep showing feature names, not group names, so that the UI stays uncluttered.
34. As a consumer developer who never creates a group, I want identical behaviour and performance, so that the upgrade costs me nothing.

## Implementation Decisions

- **Core concept.** Feature groups belong to the core viewport. They are not the pack extension API that ADR-0004 promises. That seam is designed separately.
- **New viewport members.** `addGroup(name, options)` returns a group handle. `getGroupName(featureId)` returns the group's name, `null` for the default group, or `undefined` for an unknown ID. Existing members keep their signatures.
- **Group options.** `style`, `name` and `interactive` (default `true`). Nothing else in v1.
- **Group handle.** `set(features)`, `upsert`, `remove`, `clear`, `getFeatures`, `refreshStyles(ids?)`, `destroy()`. It is generic over the group's own property type. Consumers whose groups differ type the viewport as their union.
- **Default group.** The `style` and `name` given to `createViewport` define the default group. Viewport-level writes affect only it. Removing an ID held by another group is a no-op, following the existing rule that removing an unknown ID is a no-op.
- **Identity.** One viewport-wide ID space. A cross-group duplicate ID rejects the whole call, following the existing rule that a failed batch makes no partial change.
- **Interactivity.** Features in a non-interactive group are left out of every pointer path: `click`, `hover`, `contextmenu`, `Interaction.features`, the radial picker, box selection and `queryFeatures`. `setSelection` still selects them, and they still render as selected.
- **Rendering.** No ordering between groups. Geometry-type layering (areas, then lines, then points, then labels) is unchanged. Groups share the existing publication path and survive style reloads the way features do today.
- **Errors.** A duplicate group name, a call on a destroyed group, and a cross-group duplicate ID raise `RidgelineError` through the existing error and diagnostic path. The rejected call leaves the map unchanged.
- **Selection cleanup.** Removing, clearing or destroying a group clears selection, preview and editing state for its features, as viewport removal does today.

## Testing Decisions

- **Good tests** drive the public `Viewport` and group handle the way a consumer would, and check what a consumer observes: rendered features, events, selection and errors. They never reach into the store or publication internals.
- **Primary seam: the public viewport in the browser harness** (the existing `tests/browser` cases, also run against the packaged build). It covers:
  - Two groups with different styles.
  - A non-interactive outline that ignores click, hover, the picker and box selection, yet highlights through `setSelection`.
  - The outline surviving a basemap swap.
  - Destroy and selection cleanup.
  - `getGroupName`.
- **Secondary seam: the feature store's unit tests** (prior art: the existing feature store tests for whole-batch rejection and stable identity). They cover:
  - `set` working out adds, updates and removes.
  - Cross-group ID rejection with no partial change.
  - Default-group isolation from `clear()`.
- **Packaged-consumer check** (prior art: the packaged browser spec) confirms groups import and work from `ridgeline-map`.
- **Regression.** The full existing suite passes unchanged for a viewport that creates no groups.

## Out of Scope

- Ordering groups against each other.
- Showing or hiding a whole group at once (its own ticket if requested).
- Group names in built-in hover or picker UI.
- Using groups as the pack extension API.
- Double-click (#151), on-screen features (#152) and declarative context menus (#153). They may use `getGroupName` once this lands.

## Further Notes

- Implementation ticket: #149 carries the agent brief.
- Atlas (`interface/src/AssetMap.tsx` in atlas-next) is the motivating consumer. Success means it can drop its `kind` tagging, per-kind filtering and outline re-adding, but the library must not depend on Atlas's code or data.
- README feature and API sections need updating with the implementation.
