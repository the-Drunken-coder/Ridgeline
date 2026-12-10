---
title: Direct MapLibre access
group: Foundations
summary: Add an application-owned renderer layer and change its paint on the existing map.
order: 3
covers: []
---

## What it does

The route is a native MapLibre line. Change **Route width** to update its paint. Click the route and inspect Events. The viewport reports the map position, while the application owns the line and its data.

## Uses

- Add native style layers for sources your application manages.
- Subscribe to renderer events for an application-owned map tool.
- Use MapLibre paint or layout properties for a custom overlay.

## Adopt

```ts
import type { Viewport } from 'ridgeline-map';

async function addRoute(viewport: Viewport) {
  await viewport.ready;
  const map = viewport.map;
  function install() {
    if (map.getLayer('approach-line')) return;
    map.addLayer({
      id: 'approach-line', type: 'line',
      source: { type: 'geojson', data: {
        type: 'LineString', coordinates: [[6.847, 45.916], [6.879, 45.929]],
      } },
      paint: { 'line-color': '#aa4426', 'line-width': 8 },
    });
  }
  const styles = map.on('style.load', install);
  if (map.isStyleLoaded()) install();
  else map.once('idle', install);
  return () => {
    styles.unsubscribe();
    map.off('idle', install);
    if (map.getLayer('approach-line')) map.removeLayer('approach-line');
    if (map.getSource('approach-line')) map.removeSource('approach-line');
  };
}
```

## Options and contract

The read-only `viewport.map` property exposes the live MapLibre map. Wait for `viewport.ready`. If a basemap switch is underway, install the overlay when the new style loads. Choose distinct IDs for your own sources, layers and images. Change a layer in place with `map.setPaintProperty(layerId, property, value)`.

Use `viewport.configure({ basemap })` to replace the style while preserving Ridgeline's features and selection. If a style change removes your overlay, reinstall it on `style.load`. The Code tab shows a listener for the route. Unsubscribe and remove your layers before their sources when the integration ends.

## Limits and constraints

The `rl:` prefix is reserved for Ridgeline sources, layers and images. Ridgeline encodes IDs in its renderer sources. Use viewport events or the rendered feature's `_rl_feature_id` property to recover the consumer ID.

Adding native GeoJSON to MapLibre leaves it outside Ridgeline's feature store, selection and feature picking. The application owns its data, hit testing, listeners, style restoration and disposal. Native event handlers must respect the viewport's current interaction owner.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Interaction ownership](interaction-ownership.md) covers coordination between native and viewport tools. [Features & live updates](features-live-updates.md) covers data managed by the viewport.
