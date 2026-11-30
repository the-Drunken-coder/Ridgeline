# Drawing reload audit

Production baseline `54e9a08ea811433f58a0ac42cfe3c069d1bfed9e`. The [README drawing contract](../../README.md#drawing-and-editing), [viewport tools guide](../../docs/viewport-tools.md#drawing-extensions), [starter storage recipe](../../examples/starter/drawing.ts), and [shape-preservation decision](../../docs/adr/0003-preserve-drawing-shape-definitions.md) define what should survive. The results below record the original audit. The starter owns storage throughout.

## Run it

```sh
pnpm install --frozen-lockfile
mkdir -p .artifacts
node --import tsx tools/drawing-roundtrip/check.ts --minimal
node --import tsx tools/drawing-roundtrip/check.ts > .artifacts/drawing-roundtrip.json
pnpm test:browser -- starter-drawing-roundtrip.spec.ts
```

The Node checks exit 1 on an observed edit divergence and still emit the report. The full report records every cell's counts, one seeded example per divergent cell and difference category, the small reproducers, and the results of unsupported-operation probes. The browser command builds the archive, installs it into the packaged consumer, and tests the original offline starter page.

## Smallest reproducers on the baseline

One rectangle, one defining position, and one edit. Start a rectangle through the public session, place its center at `[-0, 0]`, set its width and height to 100 m and bearing to 0°, and finish. Keep the accepted feature in the live store. Save the complete feature in the starter's JSON array and restore it through feature upsert in a fresh store. The accepted polygon coordinates are **exactly equal** before editing. The restored shape's center longitude is now `+0`.

Reopen both versions and apply `moveVertex(3, [-0, -0.01])`, the rectangle's bearing handle edit. Both finish. The app gets bearing **180° live and −180° restored**. They point in the same direction. The maximum absolute difference between paired submitted coordinate components is about `1.63e-19` degrees.

The other minimal inputs use the same baseline recipe and change only the initial bearing, handle index, or edit target. Longitude stays `-0` at the center and target.

| Effect | Initial bearing | Handle edit | Live | Restored |
| --- | ---: | --- | --- | --- |
| Bearing parameter changes | 0° | `moveVertex(3, [-0, -0.01])` | 180° | −180° |
| Width and submitted geometry change | `1e17`° | `moveVertex(1, [-0, -0.01])` | 2160.581296656549 m | 2221.7508368372573 m |
| Height and submitted geometry change | `1e17`° | `moveVertex(2, [-0, -0.01])` | 526.9030345278283 m | 97.78326170503841 m |
| Acceptance changes at the 1 mm edge boundary | 1° | `moveVertex(1, [-0, -2.5764998442408e-7])` | Invalid adjacent vertices. Blocked before submit. | Valid. App receives the edited polygon. |
| Validation feedback changes | 180° | `moveVertex(1, [-0, -0.01])` | Width 0. “Enter positive rectangle dimensions smaller than a hemisphere.” | Width `5.446987963557169e-13` m. “Adjacent vertices must be distinct.” |

The width and height examples with a large bearing produce maximum absolute coordinate component differences of 0.00027467024900420384° and 0.0019974079091298336° respectively. The public numeric shape setter accepts these finite bearings. The smaller-bearing width and height samples also produce exact numeric differences from trigonometric rounding. The first five cases exercise the due-south quadrant boundary. Two more cases exercise signed-zero latitude at a coincident target.

For the coincident cases, use center and target `[0, -0]` and handle index 3.
With initial bearing 35°, the baseline applies 0° live and 180° restored.
With initial bearing 0°, the live edit leaves undo unavailable while the
restored edit adds undo history and submits bearing 180°.

JSON preserves the rectangle geometry and converts the center's `-0` to `0`. The same due-south target then gives a longitude subtraction of `+0` live and `-0` restored. The raw `atan2` bearing becomes +180° or −180°. The rectangle's bearing handle stores that value directly. Width and height handles subtract the existing bearing before evaluating sine and cosine. The resulting angles are mathematically equivalent modulo 360°, but floating-point evaluation can differ, especially for large input bearings. One ordinary bearing crosses the adjacent-edge validator's cutoff. Replacing just the center's `-0` with `+0`, or just the target's `-0` with `+0`, removes the behavioral difference in every reproducer. [Bearing math](../../src/drawing-geometry.ts) · [Rectangle handles and validation](../../src/drawing-shapes.ts)

These are geographic API reproducers. The stock starter uses screen-derived coordinates and exposes no field for specifying a handle target with exact signed-zero longitude. The browser replays exercise normal edits on its real reload path. They leave native pointer or snapping production of the signed-zero trigger unverified.

## Shape-by-edit coverage

Every entry except `—` was exercised by the new differential check. Each cell had at least one accepted edit on both branches. Entries describe **pre-existing** behavioral tests on the baseline.

- **E** means an older test checked the operation's effect with the given kind and variant. **R** means an older test checked the effect in a storage and reopen workflow. The older tests cover individual workflows.
- **·** means this audit found no older behavioral assertion for the combination. **—** means explicitly unverified for an inapplicable operation. The check records the missing segment address, rejected ring or shape kind, or unchanged draft for each corresponding probe.
- Slash-separated symbols follow the order in the column heading. Exterior includes line and arrow vertices. Replace means `setShape` with the same kind. The exact circle and rectangle controls use that method.

| Family | Move / insert / remove position or exterior vertex | Segment length / bearing / both | Translate | Replace | Style / label | Undo / redo | Delete |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Line | E / E / · | R / R / E | E | · | E | E | E |
| Polygon | E / E / · | · / · / · | E | · | E | E | · |
| Polygon with holes | · / E / · | · / · / · | E | E | · | R | · |
| Circle | — | — | · | Exact radius below | · | E | · |
| Rectangle | — | — | · | Exact fields below | · | E | · |
| Arrow | E / E / · | · / · / · | · | R | · | · | E |
| Imported Point | · / — / — | — | · | · | E | · | · |
| Imported LineString | E / E / E | · / · / · | E | · | · | E | E |
| Imported Polygon | · / · / · | · / · / · | E | · | · | · | · |
| Imported Polygon with holes | · / · / · | · / · / · | · | · | · | · | · |
| Styled Point | · / — / — | — | · | · | · | · | · |

| Polygon variant | Add / finish hole | Remove saved / unfinished hole | Hole move / insert / remove vertex | Hole segment length / bearing / both |
| --- | --- | --- | --- | --- |
| Polygon | E | — / · | — | — |
| Polygon with holes | · | R / · | E / · / · | R / · / · |
| Imported Polygon | · | — / · | — | — |
| Imported Polygon with holes | · | · / · | · / · / · | · / · / · |
| All other families | — | — | — | — |

| Family | Move center | Radius handle / exact radius | Width / height / bearing handles | Exact width / height / bearing | Reverse |
| --- | --- | --- | --- | --- | --- |
| Circle | E | · / R | — | — | — |
| Rectangle | E | — | E / E / E | R / E / E | — |
| Arrow | — | — | — | — | · |
| All other families | — | — | — | — | — |

Point editing starts with an imported Point and `edit(id)`. The check confirms that attempting to start a Point tool throws. Editing appearance on an imported Point creates the styled Point variant. An accepted ring has no open placement to close, so `finishRing` is exercised as part of the add-hole workflow. Feedback-only operations such as `setActiveSegment`, snap switches and cursor previews do not change an accepted shape. The check exercises coordinate edits through the public session and the browser rows listed below. Other screen-input, terrain, and snapping combinations are unverified by this audit.

Baseline evidence sources

- Handle and insertion behavior, including all three rectangle resize handles and independent exact dimension setters. [Shape tests](../../tests/drawing-shapes.test.ts#L27)
- Hole creation, move, removal after reopen, translation, exact closing edges, line segment length plus bearing, and importing ordinary geometry. [Drawing session tests](../../tests/drawing.test.ts#L93)
- Arrow and line deletion and ordinary Point appearance. The arrow delete case invokes reverse but does not assert reversed coordinates. [Drawing session tests](../../tests/drawing.test.ts#L1408)
- Centered fields and handles, accepted arrow geometry changes after reopening, published arrowhead changes and deletion, and accepted line motion. [Packaged shape cases](../../tests/browser/drawing-shapes.ts#L91) · [Packaged editing cases](../../tests/browser/drawing-editing.ts#L9)
- Line translation and undo by touch. [Packaged touch case](../../tests/browser/workflow-drawing.browser.ts#L721)
- Exterior insertion on a polygon with holes and deletion of an imported line. [Ring test](../../tests/drawing.test.ts#L250) · [Imported line test](../../tests/browser/drawing-editing.ts#L326)
- Single-ring polygon translation and undo. [Packaged movement case](../../tests/browser/workflow-drawing.browser.ts#L833)
- Hole length before and after reopening, validation, and history. [Packaged hole case](../../tests/browser/workflow-drawing.browser.ts#L371)
- Real starter line length/bearing edits, reload, restored rendering and control values. [Baseline starter tests](../../tests/packaged/starter.spec.ts#L52)

## Baseline seeded results

The original audit used seed `0x54e9a08e` (1424597134) and cycled across 126 applicable cells for 79 or 80 cases per cell. Samples cover the equator and signed zero, both sides of the date line, exact +180°, high latitudes, ordinary midlatitudes, metre-scale and tens-of-kilometres scale shapes, minimum vertex counts, one and two holes, and closing edges. Some segment and boundary edits deliberately invalidate topology. Both branches rejected the same 199 such edits with identical outcomes. All 10,000 starting features were accepted.

Comparisons use zero numeric tolerance. The starter uses ordinary `JSON.stringify` and `JSON.parse` for finite JavaScript numbers, so nonzero finite values round-trip exactly. The check first compares strictly, then identifies differences confined to the sign bit of zero. It retains all other differences, including very small coordinate differences. The README's `1e-7`° limit governs whether supplied geometry matches its stored definition at upsert. The starter serializes finite values at full precision.

The fast harness calls the exported session API and the same FeatureStore used by the viewport. It serializes accepted features in the starter's JSON array format and restores them through feature validation. It records the reopened draft, including parameters, segments, measurements, style and validation, and compares the real submit callback payload, acceptance, and accepted feature. A blocked edit must preserve the prior feature. The packaged browser tests independently run the starter's actual localStorage code, UI controls, hit testing on rendered geometry, and a full document reload. The audit reports the exact seeded case indices replayed in the browser.

| Family | Cells | Cases | Exact | Only signed zero | Edit divergences | Both edits blocked |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Line | 11 | 880 | 770 | 110 | 0 | 0 |
| Polygon | 12 | 960 | 960 | 0 | 0 | 16 |
| Polygon with holes | 19 | 1520 | 1520 | 0 | 0 | 84 |
| Circle | 7 | 557 | 487 | 70 | 0 | 0 |
| Rectangle | 11 | 869 | 759 | 80 | 30 | 0 |
| Arrow | 12 | 948 | 828 | 120 | 0 | 0 |
| Imported Point | 6 | 474 | 414 | 60 | 0 | 0 |
| Imported LineString | 11 | 869 | 759 | 110 | 0 | 0 |
| Imported Polygon | 12 | 948 | 948 | 0 | 0 | 16 |
| Imported Polygon with holes | 19 | 1501 | 1501 | 0 | 0 | 83 |
| Styled Point | 6 | 474 | 414 | 60 | 0 | 0 |
| **Total** | **126** | **10,000** | **9360** | **610** | **30** | **199** |

Ten cases diverged in each rectangle width, height and bearing handle cell. The small targeted cases also found the validation and acceptance differences. Baseline geometry matched before every edit, allowing for the directly observed signed-zero representation change. Every shape kept its kind. The 610 signed-zero-only cases had no other observed difference in the edit, payload or acceptance.

## Packaged starter replays

The standard packaged Chromium suite runs 11 replays, one per drawing family
and import variant. Each uses a case from round 7 of the seeded matrix, with
the starter camera center as the sample origin and a label edit available in
both the public session and the starter UI. The JSON report lists their case
indices, and Playwright records each index in its test annotations.

The replay entry adds the seeded feature to the live viewport before the starter
mounts its storage adapter. The starter saves that feature through Finish. A
second browser context receives a snapshot of that storage, reloads the starter,
and opens the restored drawing. The two contexts apply the same label edit and
compare their independently stored arrays exactly. Only the starter writes
the storage key. Comparing regenerated browser geometry to the Node reference
uses seven decimal digits, within the public 1e-7° upsert limit, to allow for
cross-runtime trigonometric rounding. [Browser replays](../../tests/packaged/starter-drawing-roundtrip.spec.ts)

## Rerun after the fix

The shared [bearing calculation](../../src/drawing-geometry.ts#L24) normalizes zero
on both inputs to `atan2`. The public API and the starter's JSON storage format
stay intact. The [rectangle regression](../../tests/drawing.test.ts#L618)
checks the submitted bearing and geometry for signed-zero longitude and latitude.

The updated 130-cell matrix uses the same seed and includes four cells for deleting an
unfinished hole, undoing the deletion, and redoing it. Each cell requires an
actual accepted edit on both branches. The audit emits its JSON report before
failing a missing coverage cell. All 10,000 cases had zero edit divergences.
All seven targeted inputs agree on
geometry, editable values and acceptance. The width edit at the minimum edge
length is rejected consistently. The two audit commands now exit 0.
