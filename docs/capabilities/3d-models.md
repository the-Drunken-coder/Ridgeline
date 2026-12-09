---
title: 3D models
group: Entities & sensors
summary: Register a GLB once and display it on point entities with independent pose and appearance.
order: 2
covers:
  - DEFAULT_ENTITY_MODELS
  - MapConfiguration.entityModels
  - Viewport.registerModel
  - Viewport.unregisterModel
---

## What it does

Give an entity a shared model ID and a heading to show a 3D body up close. Turn the harbor launch, change its minimum screen size, or hover and click its hull. The boat is Kenney's Speedboat from Watercraft Kit, distributed under CC0 and repackaged to embed its texture. [Model credits and licenses](https://ridgeline-blush.vercel.app/entity-models/credits.html)

## Uses

- Load one boat asset for a fleet whose members have different headings and colors.
- Keep a small boat legible as the user zooms out, then switch it to a point or icon.
- Replace a shared asset without removing the features that reference it.

## Adopt

On a viewport with [entities enabled](entities-with-altitude.md), fetch a static GLB from your own asset directory. The catalog serves its example under `/entity-models/`.

```ts
import type { ModelDefinition } from 'ridgeline-map';

const response = await fetch('/entity-models/boat.glb');
if (!response.ok) throw new Error('Boat model request failed');
const model: ModelDefinition = {
  bytes: await response.arrayBuffer(), appearance: { mode: 'original' },
};
await viewport.registerModel('launch', model);
viewport.upsert([{
  type: 'Feature', id: 'boat-1', properties: { name: 'Harbor launch' },
  geometry: { type: 'Point', coordinates: [-122.335, 47.634] },
  entity: { model: { id: 'launch' }, heading: 35 },
}]);
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.registerModel` | Takes a nonempty ID and a definition. Copies GLB bytes and settings, then resolves after decode, GPU upload and atomic installation. A failed replacement retains the working asset. Registration may start before viewport readiness. |
| `Viewport.unregisterModel` | Cancels pending work for the ID, releases its asset and returns referencing entities to eligible icons or points. Feature data and selection survive. Unknown IDs are harmless. |
| `MapConfiguration.entityModels` | Sets `switchDistanceMeters`, `deadZoneMeters` and `minimumSizePixels` atomically for the viewport. Fields on `entity.model` override them per feature. Omitted or undefined fields inherit. |
| `DEFAULT_ENTITY_MODELS` | Exported by `ridgeline-map`. The default switch distance is 2,000 m, the dead zone is 200 m wide, and the minimum size is 40 CSS pixels. |

Distances use the camera-to-entity distance. At the defaults, a model first appears below 1,900 m and returns to an icon above 2,100 m. At either boundary and inside the band, the previous choice holds. A newly available model starts as an icon inside the band. The switch distance must be positive and the dead zone nonnegative and smaller than twice the switch distance. The nonnegative size floor applies to the largest projected box dimension. Zero uses physical size alone. All three settings must be finite.

GLB +Y is up and +Z is forward. Use positive `metersPerUnit` (default 1) and a finite `headingOffset` in degrees (default 0) to align an asset. Entity heading is clockwise from north. Positive pitch is nose-up and positive roll is right-side-down. Omitted pitch and roll default to zero. Ground models follow sampled slope by default. Set `entity.model.followSlope: false` to use explicit pitch and roll.

Set `appearance` on the registration or `modelAppearance` in the feature style. Explicit `{ mode: 'original' }` restores supported source materials. `{ mode: 'color', color }` replaces RGB while preserving imported alpha and cutouts. Per-feature appearance takes precedence. Magenta is the fallback when neither supplies an appearance. A normal feature's `style.color` applies to its point. Refresh an instance's style or upsert it without reloading its shared asset.

Read `getEntityState(id)` for the latest published representation and the referenced model's registration status (`loading`, `ready`, `failed` or `unavailable`). A working model remains ready with `replacementPending` during replacement. Status and representation can differ. Removing an entity leaves the shared registration available to other features.

## Limits and constraints

- Supply a static GLB v2 with one embedded binary buffer. Supported content includes node transforms, core accessors, quantized meshes, normals, first texture coordinates, vertex colors, embedded PNG/JPEG base color, texture transforms, alpha modes, cutouts, double-sided materials, emissive factors and unlit materials. External buffers and images are rejected without fetching them. To embed them, preserve URI-relative paths and run `npx --yes @gltf-transform/cli@4.5.0 copy input.gltf output.glb` before registration. Draco and WebP are outside the supported subset.
- Required unsupported extensions, skins, morph targets, sparse accessors and non-triangle modes reject the registration. Animations, cameras, lights and unsupported texture channels are ignored. Implicit zero-filled accessor scalar counts cannot exceed the GLB byte length. Decoding caps cumulative logical allocations at the smaller of 256 MiB and the larger of 1 MiB or 256 times the GLB byte length. These bounds reject with causes `GLB_INVALID_ACCESSOR_COUNT` and `GLB_DECODED_ALLOCATION_LIMIT`, respectively. The cumulative budget includes repeated nodes and primitives, temporary numeric storage, copied images and final vertex buffers.
- Invalid definitions report `MODEL_INVALID`. Decode or upload failures report `MODEL_LOAD_FAILED` or `MODEL_UNSUPPORTED` with the cause. A newer registration, unregistration or viewport destruction cancels pending installation with `MODEL_LOAD_CANCELLED`. Cancelled work emits no asset-failure diagnostic. Late decoded bitmaps are closed. The application owns fetch cancellation.
- Missing heading reports `MODEL_HEADING_MISSING` and keeps the eligible icon or point. Removing or changing the reference, unregistering it, or losing heading resets the distance choice. Temporary terrain or renderer unavailability preserves that choice. Unknown required heights withhold the model until samples arrive. The heading offset applies before body pitch, roll and geographic heading. Ground contact samples the displayed footprint, including enlargement. Gaps or intersections between samples are possible. Icon opacity and model drawing switch in the same frame. Exaggeration affects placement and slope while model dimensions stay physical.
- Picking uses the last drawn oriented box, including enlargement and the displayed world copy. Transparent cutouts and gaps between parts can register hits. The picking box clips at the near plane. Known terrain depth can reject a point hit. Hits retain the original entity and attachment IDs. Overlapping models retain their icon and display name in the picker. Hover and selection feedback use rings and material brightening, with selection taking precedence. Style `lineWidth: 0` on a highlight to hide its ring. Model labels clear projected bounds and remain subject to collision suppression.
- Colors preserve the original asset and alpha, including when the assigned CSS color has alpha. Lighting is fixed in entity-local coordinates except on unlit materials. Opaque and cutout surfaces write depth first. Translucent surfaces draw unsorted without depth writes, so overlaps can composite in draw order. Basemap changes retain registrations. During context loss new registrations wait for a usable renderer. Completed promises stay settled. Restoration rebuilds current assets, colors, selection and attachments and applies a basemap configured during loss. A failed restoration leaves eligible fallback markers and can be retried with `retryUpdates()`. Hardware-specific size and performance guidance remains pending.

The [model measurement workflow](https://github.com/the-Drunken-coder/Ridgeline/blob/main/tools/model-measurement/README.md) describes the software checks and hardware collection. No measured triangle or material guideline is available yet.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Entities with altitude](entities-with-altitude.md) · [Ground areas & airborne volumes](ground-areas-airborne-volumes.md)
