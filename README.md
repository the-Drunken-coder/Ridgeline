# Ridgeline

The tactical map package for Atlas and Atlas-like command-and-control applications, written in TypeScript and built on MapLibre GL JS. A working viewport takes [a few lines](#first-viewport-in-vite); capabilities such as drawing, entities with sensor cameras and terrain visibility go further, and you can customize as far as you need. Ridgeline displays geospatial information and lets users interact with it; your application owns the data and decides what happens. Mapterhorn supplies the default elevation data.

## Capability catalog

Explore the [hosted catalog](https://ridgeline-blush.vercel.app) or run `pnpm dev` to open it locally. The installed package includes the guides under `docs/capabilities/`.

<!-- capabilities:start -->

### Map & terrain

- [Map viewport](docs/capabilities/map-viewport.md) Mount an interactive map in your application and choose its starting view. [Live demo](https://ridgeline-blush.vercel.app/map-viewport)
- [Basemaps & globe projection](docs/capabilities/basemaps-globe-projection.md) Switch map styles and explore the same features on a flat map or a globe. [Live demo](https://ridgeline-blush.vercel.app/basemaps-globe-projection)
- [3D terrain](docs/capabilities/3d-terrain.md) Raise the ground from elevation tiles and adjust the vertical scale. [Live demo](https://ridgeline-blush.vercel.app/3d-terrain)
- [Hillshade](docs/capabilities/hillshade.md) Reveal ridges and valleys by shading slopes from an elevation source. [Live demo](https://ridgeline-blush.vercel.app/hillshade)
- [Camera control](docs/capabilities/camera-control.md) Move to a named view or frame a geographic extent with padding. [Live demo](https://ridgeline-blush.vercel.app/camera-control)
- [Map controls](docs/capabilities/map-controls.md) Add navigation, scale, fullscreen, geolocation, center coordinates and a basemap selector. [Live demo](https://ridgeline-blush.vercel.app/map-controls)

### Data on the map

- [Features & live updates](docs/capabilities/features-live-updates.md) Submit a position report, replace a feature by ID, or retire it while keeping the same map. [Live demo](https://ridgeline-blush.vercel.app/features-live-updates)
- [Feature styling & icons](docs/capabilities/feature-styling-icons.md) Style points, routes and areas, register icon artwork, and refresh a palette without replacing data. [Live demo](https://ridgeline-blush.vercel.app/feature-styling-icons)
- [Feature groups](docs/capabilities/feature-groups.md) Manage independent sets of features on one map with a name, style and interaction policy for each group. [Live demo](https://ridgeline-blush.vercel.app/feature-groups)

### Selection & interaction

- [Selection & hover state](docs/capabilities/selection-hover-state.md) Apply selected feature IDs and preview one feature independently. [Live demo](https://ridgeline-blush.vercel.app/selection-hover-state)
- [Clicking & hovering features](docs/capabilities/clicking-hovering-features.md) Find the features under the pointer and control what a double-click does to the camera. [Live demo](https://ridgeline-blush.vercel.app/clicking-hovering-features)
- [Hover cards](docs/capabilities/hover-cards.md) Show a feature's name and icon or render live application content beside the pointer. [Live demo](https://ridgeline-blush.vercel.app/hover-cards)
- [Radial picker](docs/capabilities/radial-picker.md) Choose one of several features that share a pointer hit. [Live demo](https://ridgeline-blush.vercel.app/radial-picker)
- [Context menus](docs/capabilities/context-menus.md) Offer application actions at a screen point or pin a menu to a geographic location. [Live demo](https://ridgeline-blush.vercel.app/context-menus)
- [Multi-selection](docs/capabilities/multi-selection.md) Toggle individual features with Shift-click or select a group with an Alt-drag rectangle. [Live demo](https://ridgeline-blush.vercel.app/multi-selection)
- [Rectangle query](docs/capabilities/rectangle-query.md) Read the interactive features and attachments that intersect a screen rectangle. [Live demo](https://ridgeline-blush.vercel.app/rectangle-query)
- [Visible features](docs/capabilities/visible-features.md) Read which feature IDs are on screen and track which ones enter or leave the view. [Live demo](https://ridgeline-blush.vercel.app/visible-features)

### Drawing & measurement

- [Drawing & editing](docs/capabilities/drawing-editing.md) Place shapes on the map and reshape existing features with draggable or keyboard-operated handles. [Live demo](https://ridgeline-blush.vercel.app/drawing-editing)
- [Drawing toolbar & inspector](docs/capabilities/drawing-toolbar-inspector.md) Give map users a labeled tool rail, live measurements and editable shape fields. [Live demo](https://ridgeline-blush.vercel.app/drawing-toolbar-inspector)
- [Headless drawing session](docs/capabilities/headless-drawing-session.md) Build, preview and submit an editable draft from geographic input without map gestures or controls. [Live demo](https://ridgeline-blush.vercel.app/headless-drawing-session)
- [Shape geometry & measurement](docs/capabilities/shape-geometry-measurement.md) Convert drawing definitions to GeoJSON and measure horizontal lengths, areas and bearings. [Live demo](https://ridgeline-blush.vercel.app/shape-geometry-measurement)
- [Coordinate helpers](docs/capabilities/coordinate-helpers.md) Parse and display longitude-first coordinates in decimal degrees, degrees and minutes, or degrees, minutes and seconds. [Live demo](https://ridgeline-blush.vercel.app/coordinate-helpers)

### Entities & sensors

- [Entities with altitude](docs/capabilities/entities-with-altitude.md) Place a point above local ground or at a sea-level altitude and inspect its resolved height. [Live demo](https://ridgeline-blush.vercel.app/entities-with-altitude)
- [3D models](docs/capabilities/3d-models.md) Register a GLB once and display it on point entities with independent pose and appearance. [Live demo](https://ridgeline-blush.vercel.app/3d-models)
- [Ground areas & airborne volumes](docs/capabilities/ground-areas-airborne-volumes.md) Attach a ground circle or polygon, sphere or cylinder to a moving point. [Live demo](https://ridgeline-blush.vercel.app/ground-areas-airborne-volumes)
- [Sensor cameras & terrain visibility](docs/capabilities/sensor-cameras-terrain-visibility.md) Explore a camera’s viewing volume and see where hills interrupt its view of the ground. [Live demo](https://ridgeline-blush.vercel.app/sensor-cameras-terrain-visibility)

### Foundations

- [Errors & diagnostics](docs/capabilities/errors-diagnostics.md) Observe a real elevation failure, inspect its structured diagnostic, and switch back to the default provider. [Live demo](https://ridgeline-blush.vercel.app/errors-diagnostics)
- [Interaction ownership](docs/capabilities/interaction-ownership.md) Give one tool exclusive use of feature interactions while the user can still navigate the map. [Live demo](https://ridgeline-blush.vercel.app/interaction-ownership)
- [Direct MapLibre access](docs/capabilities/direct-maplibre-access.md) Add an application-owned renderer layer and change its paint on the existing map. [Live demo](https://ridgeline-blush.vercel.app/direct-maplibre-access)

### Combinations

- [Act on a unit from the map](docs/capabilities/combinations/act-on-a-unit.md) Center a field team at the current zoom, then check in the selected teams from their map menu. [Live demo](https://ridgeline-blush.vercel.app/combinations/act-on-a-unit)
- [Follow an aircraft's sensor footprint over terrain](docs/capabilities/combinations/follow-sensor-footprint.md) Watch a survey aircraft circle a fictional rescue-training valley and follow its camera footprint across the slopes. [Live demo](https://ridgeline-blush.vercel.app/combinations/follow-sensor-footprint)
- [Keep an in-view asset list in step with the map](docs/capabilities/combinations/in-view-asset-list.md) Pan the map to update a field-team list, or choose a row to fly to that team. [Live demo](https://ridgeline-blush.vercel.app/combinations/in-view-asset-list)

<!-- capabilities:end -->

## Core design decisions

Ridgeline is built for Atlas first, then for other tactical, Atlas-like and command-and-control applications. [ADR-0007](docs/adr/0007-tactical-map-package-for-atlas.md) records this direction and supersedes [ADR-0004](docs/adr/0004-tactical-mapping-toolkit.md).

- **Display and interact, never decide.** Ridgeline shows located things in 3D space over terrain and turns user gestures into outputs; your application decides and acts. Ridgeline draws the draft the user is editing; your application draws what it plans to do.
- **Atlas sets priority; the C2 audience sets shape.** Atlas's needs decide what gets built and when. Capabilities use general tactical terms and options, with no Atlas names, types or defaults.
- **Capability over lightness.** Extensive capability matters more than a small bundle. `pnpm measure` reports sizes on demand.
- **First-party capabilities, one package.** Every capability ships in `ridgeline-map`, with subpaths only where a heavy dependency justifies one. There is no pack split or public extension API; direct MapLibre access remains available for advanced rendering ([ADR-0002](docs/adr/0002-maplibre-extension-access.md)).
- **SIDC symbology is first-party.** Ridgeline will render military symbols through [SIDC Kit](https://github.com/the-Drunken-coder/sidc-kit) and makes no military-standard compliance claim of its own.
- **Configure, then compose.** Adjust a capability through its options, or combine capabilities and their outputs. Copying a capability's source is a gap to fix, not a supported path.
- **Applications own data and time.** Authentication, networking, persistence, business workflows, the clock, source history, retention and replay controls stay in your application. Ridgeline may interpolate the samples you supply for display, draw track trails and follow entities with the camera, keeping only the recent display positions it needs.

Ridgeline never depends on Atlas: it must work without Atlas's code, sample data or workflows. Verify package usability in a separate consuming application as well as the catalog.

SIDC symbology, action requests, interpolation, trails and camera following are planned.

## Run locally

Use Node 22.12+ and pnpm 11.

Node 24 is the reference runtime for required CI. Module regressions run on Ubuntu and macOS; browser and rendering jobs remain on Ubuntu. [Issue #50](https://github.com/the-Drunken-coder/Ridgeline/issues/50) requires separate current-main macOS validation on Node 24 and focused Node 25.9 checks for temporary-path overlap and rejected-drawing keyboard input. The documented minimum remains Node 22.12+. Focused Node 25.9 checks do not certify every newer runtime.

```sh
pnpm install
pnpm dev
pnpm check
pnpm test
pnpm test:browser
pnpm test:catalog:browser
pnpm validate
pnpm build
pnpm build:catalog
pnpm measure
```

`pnpm test` runs the module and validation-script tests. `pnpm validate` runs type checking, those tests, the packaged consumer, support and catalog browser suites, the catalog build, and model measurement verification. See [verification](#verification) for browser installation and the scope of each check.

`pnpm build` produces the importable ESM library and declarations in `dist`. `pnpm build:catalog` builds the standalone catalog in `catalog-dist/`. Install the published package from npm:

```sh
pnpm add ridgeline-map maplibre-gl@6.11.0
```

To test unreleased changes, install a local tarball in another application:

```sh
pnpm build
pnpm pack --out .artifacts/ridgeline-map.tgz
# In the consuming application:
pnpm add /absolute/path/to/Ridgeline/.artifacts/ridgeline-map.tgz maplibre-gl@6.11.0
```

The shipped [starter application](examples/starter/README.md) builds against that packed package. It contains plain TypeScript/Vite recipes for selection and styling, and drawing acceptance with application-owned browser storage. It restores complete drawing metadata after reload and demonstrates rejection with a retained draft and retry. See the [capability entries](#capability-catalog) for the public contracts and the [support matrix](docs/support.md) for recorded browser and device evidence.

## First viewport in Vite

```ts
import { createViewport, attachInteractions } from 'ridgeline-map';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ridgeline-map/style.css';

// Configure MapLibre's worker once before mounting maps.
setWorkerUrl(workerUrl);
const container = document.querySelector<HTMLElement>('#map')!;
const viewport = createViewport({
  container,
  terrain: true,
  hillshade: true,
  camera: { center: [6.87, 45.92], zoom: 12, pitch: 50 },
  onError: error => console.warn(error.code, error.context, error.cause),
});

viewport.upsert([{
  type: 'Feature', id: 'rescue-1',
  geometry: { type: 'Point', coordinates: [6.87, 45.92] },
  properties: { name: 'Rescue 1' },
}]);

const interactions = attachInteractions(viewport);
const unsubscribe = viewport.on('selectionrequest', ({ ids }) => {
  viewport.setSelection(ids); // The application owns its selection policy.
});
await viewport.ready;

// During application teardown:
// unsubscribe(); interactions.destroy(); viewport.destroy();
// viewport.destroy() also disposes attached interactions automatically.
```

Give the container an explicit height and `position: relative`. This is a browser library: create it after mounting the DOM, not during server rendering. MapLibre 6 requires a worker URL when bundled; other bundlers have their own setup in the [MapLibre installation guide](https://maplibre.org/maplibre-gl-js/docs/). Keep `?worker&url` for Vite so the worker's dependencies are bundled too.

## Verification

Every pull request runs `pnpm test` on Node 24 with hosted `ubuntu-latest` and `macos-latest` runners. Both OS results are required by `validate`. The hosted macOS runner does not replace the approved M1 Pro performance fixture or separate manual hardware and VoiceOver acceptance.

The separate [CPU comparison workflow](https://github.com/the-Drunken-coder/Ridgeline/blob/6f054a67b26bb476c2c7b5f19128047e141d250a/docs/ci-validation.md#informational-cpu-comparison) compares the exact PR base and tested candidate on one Ubuntu runner. Its GLB parsing and feature snapshot microbenchmarks report informational timing deltas. They do not establish FPS, production readiness, or Mac acceptance. Run a functional same-revision comparison with a fresh output path:

```sh
node scripts/compare-cpu.mjs --base . --candidate . --out ".artifacts/cpu-ci/local-$(date +%Y%m%dT%H%M%S)-$$"
```

Both source checkouts need their own frozen dependency install for a cross-revision comparison. Raw samples and partial failures remain pinned in the selected output directory. Same-revision execution verifies the comparator, not a speedup.

Focused Node tests cover replacement semantics, atomic invalid batches, snapshot ownership, geometry validation, diagnostics, hillshade options, coordinates. Install the browsers once, then run the suites:

```sh
pnpm exec playwright install --with-deps chromium firefox webkit
pnpm test:browser
pnpm test:support
pnpm test:catalog:browser
```

`pnpm test:browser` builds and packs the library, installs it in a fresh separate consumer, checks its declarations, builds that consumer, then runs independent Playwright cases in headless Chromium with software WebGL. The consumer imports package exports and styles without a source alias and uses local map resources. Each case starts with a fresh page, and failures keep a screenshot and trace in `.artifacts/playwright/`. Package setup and failing cases return a nonzero exit status. Use `pnpm test:browser -- --grep 'Picker'` to run matching cases after the same package preparation.

`pnpm test:support` runs targeted packed-package workflows in Chromium, Firefox and WebKit, including the starter recipes and input/accessibility checks. The [support matrix](docs/support.md) records actual results, commands and remaining device checks. The command's existence does not certify an engine or physical hardware.

Both packaged browser commands require the generated consumer build, a separate fresh install and production build of the starter with its own unchanged configuration, and final package file-inventory and Markdown file/heading-link validation. Failure of any stage fails the command before browser execution.

`pnpm test:catalog:browser` builds the catalog, switches through every demo on one viewport, and exercises drawing and 3D model rendering. Failure screenshots and traces are in `.artifacts/catalog-tests/`.

`pnpm validate` runs these browser suites with type checking, module tests, affected consumer builds, and `pnpm test:measurement` once. CI distributes the packaged browser suite across four runners, each installing and building its own packed consumer, with one browser worker per runner. See [CI and nightly validation](https://github.com/the-Drunken-coder/Ridgeline/blob/main/docs/ci-validation.md) for required jobs, disk preflight, generated-output retention, reports, stress runs, and enforcement. Dependency and browser installation require network access on a fresh machine. Playwright is a development dependency only. Software-rendered and synthetic-touch checks do not establish physical touch-device behavior, native Safari, complete accessibility, hardware GPU coverage, or long-session memory guarantees.

Add `--headed` to the targeted browser command to watch the case run. See [measured results](docs/performance.md) for bundle size, workload observations, and validation limits.

The [consumer journey audit](https://github.com/the-Drunken-coder/Ridgeline/blob/cbef055b14fe218aa24611031c4ba1a9aa0ed540/docs/consumer-testing-audit.md) records the testing gaps reviewed for parallel CI. The [reliability regression inventory](https://github.com/the-Drunken-coder/Ridgeline/blob/cbef055b14fe218aa24611031c4ba1a9aa0ed540/docs/reliability-validation.md) maps the consumer audit to tests retained across the terrain and drawing integrations.

## Releasing

Releases publish `ridgeline-map` to npm from GitHub Actions through npm trusted publishing; no npm token is stored.

1. Bump `version` in `package.json` on `main`, for example `0.2.0`.
2. Publish a GitHub Release tagged `v0.2.0`. The [release workflow](https://github.com/the-Drunken-coder/Ridgeline/blob/main/.github/workflows/release.yml) checks the tag matches, runs `pnpm check`, `pnpm test` and the package inventory check, then publishes. A prerelease version such as `0.2.0-beta.1` publishes under the `next` tag.
