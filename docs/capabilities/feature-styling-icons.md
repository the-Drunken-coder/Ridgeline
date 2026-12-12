---
title: Feature styling & icons
group: Data on the map
summary: Style points, routes and areas, register icon artwork, and refresh a palette without replacing data.
order: 2
covers:
  - Viewport.refreshStyles
  - Viewport.getStyle
  - Viewport.getName
  - Viewport.registerIcon
  - Viewport.getIcon
---

## What it does

Toggle the lookout's summit icon or change its marker color while its coordinates and name stay fixed. The label uses the feature's display name. Hover or click the marker to inspect the original feature in Events.

## Uses

- Apply a palette to existing features after a theme or status change.
- Use a registered image for a station and give it a larger pointer target.
- Give selected or hovered features their own line, fill, label or icon feedback.

## Adopt

Create a viewport with a mounted container and a decoded icon supplied by your application.

```ts
import { createViewport } from 'ridgeline-map';

function showStation(container: HTMLElement, image: ImageData) {
  const viewport = createViewport({
    container,
    style: () => ({ icon: 'station', circleVisible: false, pickRadius: 20 }),
  });
  viewport.registerIcon('station', { image, pixelRatio: 2 });
  viewport.upsert([{ type: 'Feature', id: 'post-1', properties: {},
    geometry: { type: 'Point', coordinates: [6.864, 45.921] } }]);
  return viewport;
}
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.getName` | Resolves the group's name accessor or the default `properties.name`. A missing or blank display name falls back to the ID. |
| `Viewport.getStyle` | Resolves the group's style accessor, validates and copies its output, and applies saved drawing style. Return an object, including `{}` for defaults. |
| `Viewport.refreshStyles` | Re-evaluates current features across groups, optionally limited to listed IDs. Ignores unknown IDs. Preserves data, camera and drawing drafts without emitting a data change. |
| `Viewport.registerIcon` | Registers or replaces a nonempty ID with decoded ImageData, ImageBitmap or an HTML image. Optional `pixelRatio` defaults to 1. Supply `url` for DOM UI to reuse the image. |
| `Viewport.getIcon` | Returns the registered definition for an ID, or `undefined`. |

Set `style(feature)` and `name(feature)` on viewport creation for the default group or when creating a named group. Accessors receive detached features.

| Appearance | Fields and defaults |
| --- | --- |
| Stroke, fill and point | Points and lines default to teal (`#005c52`) with a 7 CSS px point radius and 4 CSS px line width. Polygons default to blue (`#235894`) with a 2 CSS px outline. `fillColor` inherits `color` and `fillOpacity` defaults to 0.14. Sizes are nonnegative, opacity is 0–1. |
| Dashes | Lines are solid by default. `dashed: true` uses `[3, 2]`. Explicit `dashArray` takes precedence and alternates dash/gap lengths in line-width units. Supply 1–32 finite nonnegative lengths, at least one positive. |
| Icon | `icon` names registered artwork. `iconSize` defaults to 1 and multiplies the pixel-ratio-adjusted image size. It must be positive. `iconRotation` is clockwise degrees, default 0. `iconRotationAlignment` defaults to `viewport` and also accepts `map`. `iconAnchor` defaults to `center`. |
| Point target | `circleVisible` defaults to true. Set false to hide the circle and stroke in every state. Optional `pickRadius` is a finite nonnegative pointer radius in CSS pixels around the projected point. |
| Label text | Supply `label` and optional `labelStyle`. Font defaults to `['Noto Sans Regular']`, size to 14 positive CSS px, color to `#152f27`. `haloColor` defaults to white and `haloWidth` to 2 CSS px. Width must be nonnegative. |
| Label placement | `anchor` defaults to `top`, `offset` to `[0, 1.35]` in text-size units. An explicit non-top anchor defaults to `[0, 0]`. Icons and labels accept center, cardinal edges and corners such as `top-left`. |
| Selection and hover | Each accepts `color`, `radius`, `lineWidth`, `fillColor`, `fillOpacity`, `labelColor`, `iconOpacity` and `modelBrightness`. Selection overrides hover per field. Selected points use orange (`#b9521c`) and a 10 CSS px radius where neither a state nor a base value is supplied. Explicit base color and radius remain in effect unless overridden by a state. A selected point with a base color and no selected color gets an orange (`#b9521c`) ring. While hover feedback is active, the ring turns orange (`#db6a20`) even on a selected point. Selected lines default to 7 CSS px. With an explicit base width, selection uses the larger of 5 CSS px and that width. An explicit state width takes precedence. `enabled: false` keeps base appearance. |

## Limits and constraints

The application fetches and decodes icons. Registrations last for the viewport lifetime. Reuse a bounded set of IDs. Check `viewport.getIcon(id)` before registering the same artwork on a later visit. The pick radius follows the projected position even for anchored or airborne icons. Artwork remains pickable beyond the pointer radius and takes priority over another feature's invisible margin. The radius applies to click, hover and context menu. Rectangle queries ignore the margin. With a hidden circle, missing or fully transparent icon representations provide no added pointer target.

Use MapLibre-supported CSS colors, finite sizes, two finite label offsets and 1–16 nonempty font names available through the basemap glyph source or local font configuration. Invalid style results raise `INVALID_FEATURE` from `getStyle`, with operation `style` and the feature ID. Failed incremental publication retains the last working display and reports `UPDATE_FAILED` with the validation error as its cause. Entity preparation reports the validation error directly. A callback that throws follows the callback-failure path. Repair the accessor before refreshing or retrying.

Disabling selection feedback also suppresses hover styling while selected. Selection identity and label priority persist. Default selected lines retain an already larger width. Model labels clear the model bounds. Icons and models have different placement and scaling. Model brightness ranges from 0 to 1, with selected/hover defaults of 0.18/0.08. A model ring with zero line width can still brighten. Saved drawing stroke, fill, width, opacity, dash and label choices take precedence over the accessor.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Features & live updates](features-live-updates.md) owns stored data. [Feature groups](feature-groups.md) can each supply their own style and name rules.
