---
title: Map viewport
group: Map & terrain
summary: Mount an interactive map in your application and choose its starting view.
order: 1
covers:
  - createViewport
  - Viewport.on
  - Viewport.destroy
  - event:destroy
---

## What it does

A viewport brings a basemap, a camera and your geographic features into one interactive surface. Drag to pan or scroll to zoom. Change the starting view below the map to try another location.

## Uses

- Give an application its first map, centered on the area its users work in.
- Keep one map mounted while your application changes data, tools or selection.

## Adopt

In Vite, give the map a positioned container with a height, such as `<div id="map" style="position:relative;height:60vh"></div>`. Run this after the container mounts.

```ts
import { createViewport } from 'ridgeline-map';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ridgeline-map/style.css';

setWorkerUrl(workerUrl);
const viewport = createViewport({
  container: document.querySelector<HTMLElement>('#map')!,
  camera: { center: [6.869, 45.924], zoom: 14 },
});
await viewport.ready;

// Call viewport.destroy() when the owning view unmounts.
```

## Options and contract

| Public name | Contract |
| --- | --- |
| `createViewport` | Takes a mounted HTML container and returns its viewport immediately. Supply initial camera, map configuration, features, naming and styling rules, or diagnostic handlers at creation. |
| `viewport.container` | The original map host. Give it an explicit height and relative positioning. |
| `viewport.ready` | Resolves when the initial style and Ridgeline layers can accept data. You can queue features before it resolves. |
| `Viewport.on` | Subscribes to a named viewport event and returns an unsubscribe function. Event payloads depend on the event name. |
| `Viewport.destroy` | Disposes attachments and rendering resources. Safe after partial setup and on repeated calls. |
| `event:destroy` | Fires without a payload after the canvas is removed. A listener may mount a replacement in the same container. |

Set the initial camera center as `[longitude, latitude]` in degrees. Without an explicit camera the map starts near Chamonix at zoom 11. The default basemap uses OpenFreeMap Liberty, with flat projection, terrain off and hillshade off.

## Limits and constraints

Create the viewport in a browser with WebGL after its container mounts. Configure MapLibre's worker URL once in the application. The default basemap requires network access.

Construction can throw if the renderer cannot start. An initial style failure or timeout rejects `ready`; the default timeout is 20 seconds and can be changed with `initializationTimeoutMs`. Fix the cause, destroy the failed viewport and create a new one. Readiness does not wait for every tile. Destruction immediately rejects further mutations. During a native render, final GPU cleanup finishes when that call returns.

Destruction works before readiness, during renderer loss or restoration, and from a destroy listener. It emits `destroy` once, retires all viewport events, and rejects unfinished initialization. It attempts every independent cleanup and leaves a replacement viewport intact. Failures reach the logger with the original cause and `destroy.*` operation. Synchronous teardown throws the first `RidgelineError`. Deferred native cleanup logs failures without masking a render callback failure. A failed native release can be partial and is never retried.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

The camera controls where the viewport looks. The basemap and projection determine how the world appears beneath your features.
