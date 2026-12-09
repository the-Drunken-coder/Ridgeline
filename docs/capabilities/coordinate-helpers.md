---
title: Coordinate helpers
group: Drawing & measurement
summary: Parse and display longitude-first coordinates in decimal degrees, degrees and minutes, or degrees, minutes and seconds.
order: 5
covers:
  - formatCoordinate
  - parseCoordinate
---

## What it does

Choose a position to move the marker. Change the coordinate format to read that same point in another notation.

## Uses

- Accept a pasted longitude and latitude pair in a location form.
- Format a map position for a report with explicit hemispheres and precision.

## Adopt

```ts
import { formatCoordinate, parseCoordinate } from 'ridgeline-map';

const position = parseCoordinate('6.861 E, 45.927 N');
const text = formatCoordinate(position, { format: 'ddm', precision: 3 });
```

## Options and contract

| Public name | Behavior |
| --- | --- |
| `formatCoordinate(position, options?)` | Formats longitude E/W followed by latitude N/S. Decimal degrees (`dd`) default to five decimal places, degrees and minutes (`ddm`) to three decimal minutes, and degrees, minutes and seconds (`dms`) to one decimal second. Set integer `precision` from 0 to 8 in the final unit. Rounding carries into the next unit. A coordinate rounded to zero uses E or N. |
| `parseCoordinate(text)` | Reads two comma-separated DD, DDM or DMS coordinates, longitude first. Returns a numeric pair in decimal degrees. A coordinate can use a sign or its axis's hemisphere letter. Minutes and seconds must be below 60, and preceding units must be whole. |

## Limits and constraints

Supply finite longitude in [-180, 180] and latitude in [-90, 90]. The helpers work in geographic coordinates and perform no coordinate reference system transformation. Parsing rejects text over 256 characters, malformed notation, mixed sign and hemisphere, and out-of-range values. Invalid input, format or precision throws `INVALID_CONFIGURATION`. Formatting rounds to the chosen precision, so preserve the original numeric pair for storage.

## Related

<!-- used-in:start -->
<!-- used-in:end -->

[Shape geometry & measurement](shape-geometry-measurement.md) uses numeric positions for distance, bearing and destination.
