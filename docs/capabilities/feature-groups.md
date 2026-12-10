---
title: Feature groups
group: Data on the map
summary: Manage independent sets of features on one map with a name, style and interaction policy for each group.
order: 3
covers:
  - Viewport.addGroup
  - Viewport.getGroupName
---

## What it does

Toggle the relay group. The field base stays in place because a separate group owns it. Open Events to see the relay ID added or removed.

## Uses

- Replace a feed's contents without touching another feed.
- Draw an operating boundary that stays out of pointer picks and rectangle queries.
- Apply different naming and styling rules to stations and routes.

## Adopt

```ts
import type { Viewport } from 'ridgeline-map';

function addRelays(viewport: Viewport) {
  const relays = viewport.addGroup('relays', { style: () => ({ color: '#b64420' }) });
  relays.set([{ type: 'Feature', id: 'ridge-relay', properties: {},
    geometry: { type: 'Point', coordinates: [6.877, 45.925] } }]);
  return relays; // Call relays.destroy() when this feed closes.
}
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.addGroup` | Creates a unique named group. Options include `style`, `name` and `interactive` (default true). Without accessors the group uses the default appearance and reads a display name from `properties.name` or the ID. Viewport creation callbacks belong to the default group. |
| `Viewport.getGroupName` | Returns the group's name, `null` for a default-group feature and `undefined` for an unknown ID. |

`addGroup<Q>()` returns a `FeatureGroup<Q>`. Use a union as the viewport's property type for feeds with different property shapes. Import `FeatureGroup` and `FeatureGroupOptions` from `ridgeline-map`.

| Group operation | Behavior |
| --- | --- |
| `set(features)` | Replaces the entire group and emits one data change carrying changed and removed IDs. |
| `upsert(features)` | Adds or replaces features by ID in this group. |
| `remove(ids)`, `clear()` | Retires matching group members or empties the group. |
| `getFeatures()`, `refreshStyles(ids?)` | Reads detached group snapshots or reapplies styling to all or selected group members. |
| `destroy()` | Removes the group and its features. Repeated calls are safe. |

## Limits and constraints

IDs are unique across the viewport. A duplicate group name, an ID already owned by another group or use of a destroyed handle (except another destroy) raises a RidgelineError before applying the operation. Viewport reads and style refresh span all groups. Viewport remove and clear affect only the default group.

Non-interactive features draw normally and can be highlighted programmatically. They stay out of pointer results, pickers and screen queries, including rectangle selection. Removal clears a feature's selection and preview. Groups survive basemap, projection and WebGL context changes.

Groups accept entities and saved drawings. A saved drawing's style takes precedence over group styling. Viewport editing preserves its group. A map-free drawing host must route its own writes to the owning group.

## Related

<!-- used-in:start -->

Used in

- [Keep an in-view asset list in step with the map](combinations/in-view-asset-list.md)

<!-- used-in:end -->

[Features & live updates](features-live-updates.md) describes feature snapshots and atomic batches. [Feature styling & icons](feature-styling-icons.md) lists styling options.
