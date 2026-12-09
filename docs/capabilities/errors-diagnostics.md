---
title: Errors & diagnostics
group: Foundations
summary: Observe a real elevation failure, inspect its structured diagnostic, and switch back to the default provider.
order: 1
covers:
  - RidgelineError
  - event:diagnostic
  - Viewport.reportCallbackError
---

## What it does

The demo enables hillshade with deliberately unreadable elevation metadata. The station turns orange when the renderer reports missing elevation. Open **Events** and expand **diagnostic** to see `ELEVATION_UNAVAILABLE`, its source and its recoverability. Choose **Default provider** to request elevation again, or switch back to repeat the failure.

## Uses

- Explain why relief disappeared while other map content remains usable.
- Decide whether to retry an asset, fix feature input or recreate a failed viewport.
- Send an error from an attached application tool through the same reporting channels.

## Adopt

```ts
import type { Viewport } from 'ridgeline-map';

function watchElevation(viewport: Viewport) {
  return viewport.on('diagnostic', error => {
    if (error.code === 'ELEVATION_UNAVAILABLE') {
      console.warn(error.message, error.context.sourceId);
    }
  });
}
// Call the returned function to unsubscribe.
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `RidgelineError` | An Error with a typed `code`, human-readable `message`, `context` and optional underlying `cause`. Context includes `operation` and `recoverable`, with optional `featureId`, `sourceId` or `modelId`. |
| `event:diagnostic` | Carries the error itself. Subscribe with `viewport.on('diagnostic', listener)`. Set `onError` at creation to hear diagnostics during initialization. |
| `Viewport.reportCallbackError` | Pass a caught cause, operation name and optional feature ID. The viewport reports a recoverable `CALLBACK_FAILED` through its diagnostic, onError and logger channels. |

Use `code` to distinguish invalid configuration or features, initialization failure or timeout, failed style or asset loading, unavailable elevation, update or icon failures, model failures, missing altitude, below-terrain placement, use after destruction and callback failures.

The optional `logger` defaults to console.error. Repeated code/operation/resource combinations are logged at most once per ten seconds. The diagnostic event and onError still receive repeated occurrences. Supply `logger: () => {}` to silence the default output.

## Limits and constraints

Recoverable tile failures leave other content usable. A failed basemap can leave an empty base while feature data and selection remain available for a successful replacement. Readiness means the style and Ridgeline layers can accept data. Tiles may still be loading.

Construction can throw if the container or renderer fails. If the initial style fails or the initialization timeout expires (20 seconds by default), `ready` rejects. Fix the cause, destroy the failed viewport and create a new one. Teardown failures use the logger after the viewport retires its events.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Map viewport](map-viewport.md) covers startup and teardown. [Features & live updates](features-live-updates.md) explains retrying a failed update.
