# Capability inventory and coupling

Research date: 2026-12-09. Question: [Inventory today's capabilities and their coupling](https://github.com/the-Drunken-coder/Ridgeline/issues/165). Map: [#163](https://github.com/the-Drunken-coder/Ridgeline/issues/163).

Source: the checkout at `d9733f6` (release 0.2.0). Facts come from `src/`, `package.json`, `playground/`, `control-lab/` and `examples/starter/`. Line counts are `wc -l`. No recommendations about catalog design.

## Packaging today

- `package.json` `exports` has two code entries. `ridgeline-map` (`src/index.ts`) exports the viewport plus `attachInteractions`, `attachMapControls`, `attachDrawing`, `attachDrawingControls`, `createDrawingSession`, `DRAWING_TOOLS`, `shapeGeometry`, `measureDrawing` and the coordinate helpers. `ridgeline-map/entities` (`src/attach-entities.ts`) exports only `attachEntities`.
- `createViewport` (`src/viewport.ts`, 1,050 lines) statically imports 26 files, 4,234 lines. That closure already includes drawing code (`drawing-shapes`, `drawing-geometry`, `drawing-types`, `drawing-display`, `arrowheads`) and entity code (`entity-runtime`, `entity-geometry`, `entity-projection`, `model-settings`, `entity-defaults`).
- Private seam: `src/viewport-attachments.ts` (30 lines) keeps a `WeakMap` keyed by `viewport.map`. `getViewportAttachmentInternals(viewport)` returns 11 methods: `getDisplayedFeature`, `isInteractive`, `interactiveNativeId`, `applyGroupedDrawing`, `isQueryReady`, `dispatchClick`, `setEditing`, `onPrepared`, `onViewInvalidation`, `reportTargetError`, `installEntities`.
- Private MapLibre access (`map._camera.transform`, `map._render`, `map._cleanupContainer`, `map._placementDirty`, `renderer._camera`) appears in `viewport.ts`, `visible-features.ts`, `icon-picking.ts`, `projected-visibility.ts`, `interactions.ts`, `geographic-context-menu.ts`, `ground-target.ts`, `entities.ts`, `entity-layer.ts`, `entity-ground.ts` and `gpu-cameras.ts`.

## Inventory

"Internals" means `getViewportAttachmentInternals` methods or viewport.ts hooks. "MapLibre" means direct `viewport.map` use; "MapLibre private" means underscore members. Difficulty is to pull the capability out of, or put it back into, the codebase as it stands.

| # | Capability (user terms) | Public entry points | Code (approx lines) | Depends on | Pull out / put back |
|---|---|---|---|---|---|
| 1 | Map viewport and lifecycle | `createViewport`, `ready`, `destroy()`, `container`, `destroy` event | `viewport.ts` 1,050 | MapLibre private (`_render`, `_cleanupContainer` patched) | n/a: everything else hangs off it |
| 2 | Diagnostics and errors | `RidgelineError`, `ErrorCode`, `Logger`, `onError`, `logger`, `initializationTimeoutMs`, `diagnostic` event, `reportCallbackError` | `errors.ts` 32, spread through `viewport.ts` | 1 | High: imported by most files |
| 3 | Basemap and projection (flat/globe) | `basemap`, `projection`, `configure`, `getConfiguration`, `configurationchange`, `DEFAULT_BASEMAP` | `viewport.ts` | 1 | High: basemap swap drives the whole re-publication path in viewport.ts |
| 4 | 3D terrain and elevation source | `terrain`, `exaggeration`, `elevation`, `DEFAULT_ELEVATION` | `viewport.ts` (terrain/context-loss sections) | 1 | Medium: inline in viewport.ts; entities and drawing read terrain state |
| 5 | Hillshade | `hillshade`, `hillshadeOptions`, `DEFAULT_HILLSHADE`, `HillshadeOptions` | `hillshade.ts` 41 + ~25 lines in `viewport.ts` | 4 (shares elevation config) | Low: small, isolated |
| 6 | Camera control | `camera`, `setCamera`, `fitBounds`, `camerachange` | `viewport.ts` | 1 | Low (thin wrapper over MapLibre) |
| 7 | Features and live updates | `MapFeature`, `upsert`, `remove`, `clear`, `getFeature(s)`, `retryUpdates`, `datachange` | `features.ts` 239, `feature-publication.ts` 207, `maplibre-feature-publication.ts` 31, `snapshot.ts` 93, `native-presentation.ts` 65 | 1; `features.ts` validates `feature.drawing` (drawing-shapes) and `feature.entity` (entity-geometry) | High: core data path |
| 8 | Feature styling (colors, icons, labels, dashes, hover/selected looks) | `style`, `name`, `FeatureStyle`, `LabelStyle`, `FeatureHighlight`, `registerIcon`, `getIcon`, `refreshStyles`, `getStyle`, `getName` | `feature-style.ts` 225, `viewport.ts` layer setup | 7; `feature-style.ts` imports `model-settings` (`modelAppearance`, `modelBrightness` are style fields) | High: core |
| 9 | Feature groups | `addGroup`, `FeatureGroup`, `FeatureGroupOptions` (`interactive`), `getGroupName` | `features.ts` (StoredGroup), `viewport.ts` | 7, 8 | Medium: lives inside the feature store |
| 10 | Selection and hover state | `setSelection`, `getSelection`, `preview`, `requestSelection`, `selectionchange`, `selectionrequest` | `viewport.ts` | 7; pushes into entity runtime (`entityRuntime.selection/preview`) | High: core |
| 11 | Pointer events and picking (incl. pick radius, feature double-click zoom) | `click`, `doubleclick`, `hover`, `contextmenu` events, `Interaction`, `pickRadius`, `featureDoubleClickZoom` | `viewport.ts` (`interaction()`), `icon-picking.ts` 130 | 7, 8; entity runtime `pickAbove`/`pickGround`/`airborneTargets`; MapLibre private in `icon-picking.ts` | High: entity hits are merged inline |
| 12 | Rectangle query | `queryFeatures(bounds)`, `ScreenBounds`, `FeatureQuery` | `screen-rectangle.ts` 39, `viewport.ts` | 7; entity runtime `query()` | Medium |
| 13 | Visible features | `getVisibleFeatures`, `visiblechange` | `visible-features.ts` 222, `projected-visibility.ts` 87, `drawing-display.ts` 30 | 7, 8; entity runtime; drawing editing id; MapLibre private (`_camera`, `_placementDirty`) | Medium: own module but wired to entities and drawing state |
| 14 | Interaction ownership | `acquireInteraction`, `getInteractionOwner`, `interactionchange` | `viewport.ts` ~15 lines | 1 | Low |
| 15 | Direct MapLibre access | `viewport.map` (ADR-0002) | `types.ts` | MapLibre | n/a |
| 16 | Hover card / feature content | `attachInteractions({ hover, renderFeature })`, `OverlayContent` | `interactions.ts` 442 (shared), `feature-content.ts` 97, `style.css` 123 (shared) | 10, 11; internals `isInteractive`, `onViewInvalidation` | Medium: shares one attachment with 17-19 |
| 17 | Radial picker | `attachInteractions({ picker })` | `interactions.ts` | 10, 11, 16; internals as above | Medium: same file as 16 |
| 18 | Context menus (feature or geographic anchor, item lists) | `attachInteractions({ contextMenu })`, `ContextMenuEntry` | `context-menu-items.ts` 88, `geographic-context-menu.ts` 45, `interactions.ts` | 11; MapLibre private `_camera.transform` (surface/occlusion tests) | Medium |
| 19 | Multi-selection: Shift-click and Alt-drag rectangle | `attachInteractions({ additiveSelection, boxSelection })` | `box-selection.ts` 96, `interactions.ts` | 10, 12, 14; internals `isQueryReady`, `onViewInvalidation`, `dispatchClick` | Medium |
| 20 | Map controls (navigation, scale, fullscreen, geolocate, basemap picker, coordinate readout) | `attachMapControls`, `MapControlsOptions`, `BasemapChoice` | `controls.ts` 126, `owned-fullscreen.ts` 89 | 3, 21; MapLibre public controls via `viewport.map`; no internals | Low |
| 21 | Coordinate helpers | `formatCoordinate`, `parseCoordinate`, `geographicDistance`, `geographicBearing`, `geographicDestination` | `coordinates.ts` 100 | `drawing-geometry.ts` (spherical math) | Low: pure functions |
| 22 | Drawing and editing (lines, polygons with holes, circles, rectangles, arrows; snapping, touch, undo/redo, terrain targeting) | `attachDrawing`, `DrawingEditor`, `DrawingOptions` | `drawing.ts` 1,239, `drawing-session.ts` 828, `ground-target.ts` 74, `ground-feedback.ts` 149 (2,290 outside the viewport closure) | 7, 9, 14, 23, 25; internals `getDisplayedFeature`, `interactiveNativeId`, `setEditing`, `onPrepared`, `onViewInvalidation`, `reportTargetError`, `applyGroupedDrawing`; MapLibre private in `ground-target.ts` | High: 7 internals methods plus editing state in viewport.ts |
| 23 | Headless drawing session | `createDrawingSession`, `DRAWING_TOOLS`, `DrawingSession` | `drawing-session.ts` 828 | 7; reaches `viewportAttachmentInternals` directly for `applyGroupedDrawing` | Medium |
| 24 | Drawing toolbar and inspector UI (live measurements, exact segments) | `attachDrawingControls`, `DrawingControlsOptions` | `drawing-controls.ts` 599 | 22 (public `DrawingEditor`), 25; no internals | Low (given 22) |
| 25 | Shape geometry and measurement | `shapeGeometry`, `measureDrawing`, drawing types | `drawing-shapes.ts` 551, `drawing-geometry.ts` 94, `drawing-types.ts` 90, `arrowheads.ts` 113 | none (pure) | High as a removal: in the core closure; core renders saved drawings and arrowheads |
| 26 | Entities: altitude over terrain, ground lines, entity state | `attachEntities` (`ridgeline-map/entities`), `Entity`, `Altitude`, `entityVisibility`, `getEntityState`, `entitychange`, `elevationSampler` | `entities.ts` 661, `entity-layer.ts` 352, `entity-geometry.ts` 268, `entity-projection.ts` 209, `entity-computation.ts` 137, `entity-ground.ts` 116, `entity-runtime.ts` 101, `attach-entities.ts` 108, `elevation.ts` 410, `elevation-sampler.ts` 419, small helpers | 4, 7, 8, 10, 11; internals `installEntities`; 41 `entityRuntime` call sites in `viewport.ts`; entity types in core `types.ts`; MapLibre private in 3 files | High |
| 27 | 3D models (GLB, icon/model switching, model picking, labels, highlight) | `registerModel`, `unregisterModel`, `ModelDefinition`, `entity.model`, `entityModels`, `DEFAULT_ENTITY_MODELS`, `modelAppearance` | `model-*.ts` and `models.ts`, about 1,600 lines (`model-glb.ts` 460, `model-renderer.ts` 269, `models.ts` 213) | 26; `registerModel` lives on core `Viewport` and delegates to the entity runtime | High |
| 28 | Attachments: ground areas and airborne volumes (circle, polygon, sphere, cylinder) | `entity.attachments`, `EntityAttachment`, `attachments` in pointer events | `entity-geometry.ts`, `entity-layer.ts`, `entity-ground.ts`, `entity-primitives.ts` | 26 | High: inside the entity scene |
| 29 | Sensor cameras with GPU terrain visibility | `CameraAttachment` (`terrainVisibility`, footprints, volumes, wireframe) | `gpu-cameras.ts` 556, `sensor-camera-coverage.ts` 475, `camera-volume.ts` 177, `gpu-camera-shaders.ts` 166, `gpu-camera-terrain.ts` 90 (~1,460) | 26, 28, 4; MapLibre private in `gpu-cameras.ts` | High |

The entities subpath (26-29) closes over 47 files, 7,932 lines; 5,349 of those are outside the viewport closure. Interactions (16-19) add 768 lines outside the viewport closure; controls plus coordinates add 315.

## Notes on coupling

- **Entities are the most tangled.** The core holds an `EntityRuntime` slot (`entity-runtime.ts`, detached by default) and calls it at 41 sites in `viewport.ts`: picking, rectangle query, selection, preview, label hits, configuration, context loss and destroy. `attachEntities` swaps the slot in through `internals.installEntities`. Core `types.ts` carries `Entity`, `EntityModel`, `ModelDefinition`, `EntityState` and `entityModels`/`entityVisibility` configuration.
- **Drawing is second.** It uses 7 of the 11 internals methods. `viewport.ts` keeps `editingId` (18 references to editing/drawing) and the `editing` feature-state in paint expressions. The core renders saved drawings (`shapeGeometry`, `createArrowheads`) and `features.ts` validates them.
- **Interactions** use 4 internals methods (`isInteractive`, `dispatchClick`, `onViewInvalidation`, `isQueryReady`) plus MapLibre private camera transforms.
- **Controls, coordinate helpers and drawing controls** use only public API (`viewport.map`, `configure`, `DrawingEditor`).
- README "Core design decisions" and ADR-0004 already record this gap: drawing, interactions and controls ship from the main entry, packs use private internals, and core types carry entity, model and drawing members.

## Capabilities without a playground demo

The playground (`playground/main.ts`, `scenarios.ts`) never calls or shows:

- Visible features (13): no `getVisibleFeatures` or `visiblechange`.
- Feature groups (9): no `addGroup`. The overlap scenario's "groups" are camera jump buttons over clustered points (`samples.ts`).
- Rectangle query as an API (12): only indirectly through Alt-drag (19).
- Interaction ownership (14) as an API.
- `doubleclick` event and `featureDoubleClickZoom` (11).
- Pick radius / icon-only points (`pickRadius`, `circleVisible: false`).
- Hillshade options (5): only the on/off toggle.
- Geographic-anchor context menus and `ContextMenuEntry` item lists (18): the playground returns custom markup and only for features.
- Custom hover content, `renderFeature` (16).
- Coordinate parse/distance/bearing/destination helpers (21); only the controls' coordinate readout appears.
- Headless drawing session (23), `measureDrawing` (25) as an API, and `elevationSampler` (26).
- Map controls' geolocate and basemap picker (20); the playground uses its own `<select>` for basemaps.

## Demos that are not Ridgeline capabilities

- **Control lab (all of it).** `control-lab/` is a React SVG app with no `ridgeline-map` or MapLibre import (`package.json` depends only on React). Its pan/zoom, unit selection, "Move here" orders and route trails are its own code in `src/model.ts` and `useControls.ts`.
- **SIDC scenario.** `playground/sidc-demo.ts` uses `sidc-kit` (dev dependency) for search, explanation and rendering. Its header comment says only generic features and icons reach Ridgeline. Placement mode works by destroying `attachInteractions` and listening to `click`.
- **Motion and airborne scenarios.** `playground/motion.ts` animates positions itself and calls `upsert` each frame, so movement and interpolation are consumer code. Its "Measure" button times update costs (a performance probe).
- **Model example.** Fetching GLB assets and the model catalog are playground code; only `registerModel` and `entity.model` are Ridgeline.
- **Selection panel, Locate and Fit.** The playground's own UI, built on `getSelection`, `fitBounds` and `setCamera`.
- **Error scenario.** Points elevation at unavailable local tiles to provoke `ELEVATION_UNAVAILABLE`; the retry button is playground UI that calls `configure`.
