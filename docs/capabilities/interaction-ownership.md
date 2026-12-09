---
title: Interaction ownership
group: Foundations
summary: Give one tool exclusive use of feature interactions while the user can still navigate the map.
order: 2
covers:
  - Viewport.acquireInteraction
  - Viewport.getInteractionOwner
  - event:interactionchange
---

## What it does

With **Click to place beacon** enabled, click the map to move the beacon. The placement tool owns the click, and Events records the data change. Turn placement off and click again. The beacon stays put and the viewport emits its ordinary click event. You can pan in either mode.

## Uses

- Reserve feature interactions during a drawing or placement gesture.
- Close an open menu when another tool acquires the map.
- Keep a native MapLibre listener from acting on another tool's click.

## Adopt

```ts
import type { Viewport } from 'ridgeline-map';

function startPlacement(viewport: Viewport) {
  const release = viewport.acquireInteraction('place-beacon');
  const clicks = viewport.map.on('click', ({ lngLat }) => {
    if (viewport.getInteractionOwner() === 'place-beacon') {
      console.log('Place at', lngLat.wrap().toArray());
    }
  });
  return () => { clicks.unsubscribe(); release(); };
}
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `Viewport.acquireInteraction` | Reserves feature interactions under a nonblank name. Returns an idempotent release function for that acquisition. A second acquisition throws, including another acquisition using the same name. |
| `Viewport.getInteractionOwner` | Reads the active owner's name or `null` when free. |
| `event:interactionchange` | Emits `{ owner }` when a tool acquires the viewport, and `{ owner: null }` when it releases. Subscribe before acquisition to observe both transitions. |

## Limits and constraints

Ownership suppresses viewport click, double-click, hover, context menu and selection requests. Acquisition clears preview. The application can still set selection and the user can navigate the camera. On release, hover can be resolved again at the last pointer position.

Listeners attached directly to MapLibre still receive native events. Check the current owner in that callback. A tool owns its listeners, cursor and release function. Clean them up on completion, cancellation and view teardown. See [Direct MapLibre access](direct-maplibre-access.md).

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Direct MapLibre access](direct-maplibre-access.md) describes ownership of native map extensions.
