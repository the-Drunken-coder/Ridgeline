import type { DrawingData } from './drawing-types';
import type { Feature, LineString, Point, Polygon } from 'geojson';
import type { CameraOptions, HillshadeLayerSpecification, LngLatBoundsLike, Map as MapLibreMap, RasterDEMSourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { Logger, RidgelineError } from './errors';

export type Properties = Record<string, unknown>;
export type MapFeature<P extends Properties = Properties> = Feature<Point | LineString | Polygon, P> & { id: string; entity?: Entity; drawing?: DrawingData };
export type Altitude = { meters: number; reference: 'ground' | 'sea-level' };
type AttachmentBase = { id: string; name?: string; color?: string };
export type CameraAttachment = AttachmentBase & {
  type: 'camera';
  bearing: number;
  elevation: number;
  fovX: number;
  fovY: number;
  range: number;
  /** Visible fill color uses the attachment color; opacity is between 0 and 1. */
  fillOpacity?: number;
  /** Enable GPU terrain visibility within the camera's finite frustum and range. */
  terrainVisibility?: boolean;
  blockedColor?: string;
  blockedOpacity?: number;
  outline?: boolean;
  outlineWidth?: number;
  /** Shaded sides from the asset to the terrain footprint. */
  volumeOpacity?: number;
  wireframe?: boolean;
  wireframeWidth?: number;
};
export type EntityAttachment = CameraAttachment
  | AttachmentBase & { type: 'sphere'; radius: number }
  | AttachmentBase & { type: 'cylinder'; radius: number; height: number }
  | AttachmentBase & { type: 'circle'; radius: number }
  | AttachmentBase & { type: 'polygon'; /** Open boundary in east/north meters relative to the entity. */ vertices: [number, number][] };
export type ModelAppearance = { mode: 'color'; color: string } | { mode: 'original' };
export type ModelDefinition = { bytes: ArrayBuffer; metersPerUnit?: number; headingOffset?: number; appearance?: ModelAppearance };
export type EntityModelSettings = { switchDistanceMeters: number; deadZoneMeters: number; minimumSizePixels: number };
export type EntityModel = Partial<EntityModelSettings> & { id: string; followSlope?: boolean };
export type EntityModelState = { id: string; status: 'loading' | 'ready' | 'unavailable' | 'failed'; replacementPending: boolean };
export type Entity = { model?: EntityModel; heading?: number; pitch?: number; roll?: number; altitude?: Altitude; groundIfNoAltitude?: boolean; attachments?: EntityAttachment[] };
export type EntityVisibility = { footprints: boolean; zones: boolean; groundLines: boolean };
export type EntityState = {
  representation: 'icon' | 'model' | 'withheld';
  model?: EntityModelState;
  placement: 'airborne' | 'ground' | 'withheld' | 'elevation-unavailable' | 'below-terrain';
  altitude?: number;
  ground?: number;
  coverage: 'ready' | 'loading' | 'unavailable';
  computedAt: number;
  computationMs: number;
  /** Number of triangles represented by the ground overlay. */
  footprintTriangles: number;
};
/** An optional raw, unexaggerated terrain source, useful for offline data and deterministic tests. */
export type ElevationSampler = { sample(lng: number, lat: number): number | null; prepare?(positions: readonly [number, number][], signal: AbortSignal): Promise<void> };
export type SymbolAnchor = 'center' | 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type LabelStyle = {
  /** Font names must be available from the basemap glyph source or local font configuration. */
  font?: readonly string[];
  /** Text size and halo width in CSS pixels. */
  size?: number;
  color?: string;
  haloColor?: string;
  haloWidth?: number;
  anchor?: SymbolAnchor;
  /** Offset in text-size units. Model labels reserve space in the anchor direction. */
  offset?: readonly [number, number];
};
export type FeatureHighlight = {
  /** Disable this state's appearance. Disabled selection also suppresses hover appearance. */
  enabled?: boolean;
  /** Model brightening toward white, from 0 to 1. Defaults to .18 selected and .08 hovered. */
  modelBrightness?: number;
  color?: string;
  radius?: number;
  lineWidth?: number;
  fillColor?: string;
  fillOpacity?: number;
  labelColor?: string;
  iconOpacity?: number;
};
export type FeatureStyle = {
  modelAppearance?: ModelAppearance;
  /** Whether to paint the point circle and stroke. Defaults to true. */
  circleVisible?: boolean;
  /** Independent circular pointer target, measured in CSS pixels from the projected point. */
  pickRadius?: number;
  color?: string;
  radius?: number;
  lineWidth?: number;
  fillOpacity?: number;
  fillColor?: string;
  dashed?: boolean;
  /** Alternating dash/gap lengths in line-width units; overrides dashed. */
  dashArray?: readonly number[];
  icon?: string;
  /** Multiplier of the registered icon's pixel-ratio-adjusted size. */
  iconSize?: number;
  /** Clockwise degrees relative to iconRotationAlignment, which defaults to viewport. */
  iconRotation?: number;
  iconRotationAlignment?: 'map' | 'viewport';
  iconAnchor?: SymbolAnchor;
  label?: string;
  labelStyle?: LabelStyle;
  selected?: FeatureHighlight;
  hover?: FeatureHighlight;
};
/** Two opposite corners in canvas CSS pixels. Corner order is unrestricted. */
export type ScreenBounds = readonly [Readonly<{ x: number; y: number }>, Readonly<{ x: number; y: number }>];
export type FeatureQuery<P extends Properties = Properties> = {
  features: MapFeature<P>[];
  attachments: { entityId: string; attachmentId: string }[];
};
export type ElevationProvider = Omit<RasterDEMSourceSpecification, 'type'> & { scheme?: 'xyz' | 'tms' };
type HillshadePaint = NonNullable<HillshadeLayerSpecification['paint']>;
export type HillshadeOptions = {
  method?: Extract<HillshadePaint['hillshade-method'], string>;
  direction?: number | number[];
  altitude?: number | number[];
  anchor?: 'map' | 'viewport';
  intensity?: number;
  shadowColor?: string;
  highlightColor?: string;
  accentColor?: string;
};
export type MapConfiguration = {
  /** Basemap style. See [Basemaps & globe projection](../docs/capabilities/basemaps-globe-projection.md). */
  basemap: string | StyleSpecification;
  /** Map projection. See [Basemaps & globe projection](../docs/capabilities/basemaps-globe-projection.md). */
  projection: 'flat' | 'globe';
  /** Ground relief. See [3D terrain](../docs/capabilities/3d-terrain.md). */
  terrain: boolean;
  /** Shaded relief. See [Hillshade](../docs/capabilities/hillshade.md). */
  hillshade: boolean;
  /** Hillshade lighting. See [Hillshade](../docs/capabilities/hillshade.md). */
  hillshadeOptions: HillshadeOptions;
  /** Vertical terrain scale. See [3D terrain](../docs/capabilities/3d-terrain.md). */
  exaggeration: number;
  /** Raster elevation source. See [3D terrain](../docs/capabilities/3d-terrain.md). */
  elevation: ElevationProvider;
  /** Zoom on a feature double-click. See [Clicking & hovering features](../docs/capabilities/clicking-hovering-features.md). */
  featureDoubleClickZoom: boolean;
  /** See [Entities with altitude](../docs/capabilities/entities-with-altitude.md). */
  entityVisibility: EntityVisibility;
  /** See [3D models](../docs/capabilities/3d-models.md). */
  entityModels: EntityModelSettings;
};
export type Interaction<P extends Properties> = {
  features: MapFeature<P>[];
  point: { x: number; y: number };
  lngLat: { lng: number; lat: number };
  originalEvent: MouseEvent;
  attachments: { entityId: string; attachmentId: string }[];
};
export type ViewportEvents<P extends Properties> = {
  /** A tool acquired or released feature interactions. See [Interaction ownership](../docs/capabilities/interaction-ownership.md). */
  interactionchange: { owner: string | null };
  /** Applied selection IDs. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  selectionchange: { ids: string[] };
  /** Feature hits at a click. See [Clicking & hovering features](../docs/capabilities/clicking-hovering-features.md). */
  click: Interaction<P>;
  /** Feature hits at a double-click. See [Clicking & hovering features](../docs/capabilities/clicking-hovering-features.md). */
  doubleclick: Interaction<P>;
  /** Feature hits under the pointer. See [Clicking & hovering features](../docs/capabilities/clicking-hovering-features.md). */
  hover: Interaction<P>;
  /** Feature hits and location of a context gesture. See [Context menus](../docs/capabilities/context-menus.md). */
  contextmenu: Interaction<P>;
  /** Proposed selection and attachment hits. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  selectionrequest: { ids: string[]; attachments: Interaction<P>['attachments'] };
  /** Accepted and removed feature IDs. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  datachange: { ids: string[]; removed: string[] };
  /** See [Entities with altitude](../docs/capabilities/entities-with-altitude.md). */
  entitychange: { ids: string[] };
  /** Completed camera move. See [Camera control](../docs/capabilities/camera-control.md). */
  camerachange: CameraOptions;
  /** Reports changes in on-screen membership. See [Visible features](../docs/capabilities/visible-features.md). */
  visiblechange: { ids: string[]; entered: string[]; left: string[] };
  /** Accepted map configuration. See [Basemaps & globe projection](../docs/capabilities/basemaps-globe-projection.md). */
  configurationchange: MapConfiguration;
  /** A structured viewport error. See [Errors & diagnostics](../docs/capabilities/errors-diagnostics.md). */
  diagnostic: RidgelineError;
  /** Final viewport notification. See [Map viewport](../docs/capabilities/map-viewport.md). */
  destroy: undefined;
};
export type ViewportOptions<P extends Properties> = Partial<MapConfiguration> & {
  container: HTMLElement;
  camera?: CameraOptions;
  features?: readonly MapFeature<P>[];
  /** Display name rule for the default group. */
  name?: (feature: MapFeature<P>) => string;
  /** Appearance rule for the default group. */
  style?: (feature: MapFeature<P>) => FeatureStyle;
  logger?: Logger;
  onError?: (error: RidgelineError) => void;
  initializationTimeoutMs?: number;
  elevationSampler?: ElevationSampler;
  /** Fetch TileJSON and tiles for the built-in raw elevation sampler. See [3D terrain](../docs/capabilities/3d-terrain.md). */
  fetchElevation?: typeof fetch;
};
export type FeatureGroupOptions<P extends Properties = Properties> = {
  style?: (feature: MapFeature<P>) => FeatureStyle;
  name?: (feature: MapFeature<P>) => string;
  /** Include features in pointer interactions and screen queries. Defaults to true. */
  interactive?: boolean;
};
export interface FeatureGroup<P extends Properties = Properties> {
  /** Replace the group's contents in a single data change. */
  set: (features: readonly MapFeature<P>[]) => void;
  upsert: (features: readonly MapFeature<P>[]) => void;
  remove(ids: readonly string[]): void;
  clear(): void;
  getFeatures(): MapFeature<P>[];
  refreshStyles(ids?: readonly string[]): void;
  /** Remove this group and its features. Repeated destruction is safe. */
  destroy(): void;
}
export type IconDefinition = {
  image: ImageData | HTMLImageElement | ImageBitmap;
  /** The same icon as a data/blob/http URL, for optional DOM interaction UI. */
  url?: string;
  pixelRatio?: number;
};
export interface Viewport<P extends Properties = Properties> {
  readonly ready: Promise<void>;
  readonly container: HTMLElement;
  /** Access the underlying MapLibre map. See [Direct MapLibre access](../docs/capabilities/direct-maplibre-access.md). */
  readonly map: MapLibreMap;
  /** Reserve feature interactions for a tool. See [Interaction ownership](../docs/capabilities/interaction-ownership.md). */
  acquireInteraction(owner: string): () => void;
  /** Read the current tool owner. See [Interaction ownership](../docs/capabilities/interaction-ownership.md). */
  getInteractionOwner(): string | null;
  /** Create a named feature group. See [Feature groups](../docs/capabilities/feature-groups.md). */
  addGroup<Q extends P = P>(name: string, options?: FeatureGroupOptions<Q>): FeatureGroup<Q>;
  /** Look up a feature’s group. See [Feature groups](../docs/capabilities/feature-groups.md). */
  getGroupName(featureId: string): string | null | undefined;
  /** Add or replace default-group features. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  upsert(features: readonly MapFeature<P>[]): void;
  /** Remove default-group features by ID. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  remove(ids: readonly string[]): void;
  /** Empty the default group. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  clear(): void;
  /** Retry pending failed updates. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  retryUpdates(): void;
  /** Apply current style rules. See [Feature styling & icons](../docs/capabilities/feature-styling-icons.md). */
  refreshStyles(ids?: readonly string[]): void;
  /** Read a feature snapshot. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  getFeature(id: string): MapFeature<P> | undefined;
  /** Read feature snapshots across groups. See [Features & live updates](../docs/capabilities/features-live-updates.md). */
  getFeatures(): MapFeature<P>[];
  /** Find interactive features in a screen rectangle. See [Rectangle query](../docs/capabilities/rectangle-query.md). */
  queryFeatures(bounds: ScreenBounds): FeatureQuery<P>;
  /** Read on-screen feature IDs. See [Visible features](../docs/capabilities/visible-features.md). */
  getVisibleFeatures(): string[];
  /** See [Entities with altitude](../docs/capabilities/entities-with-altitude.md). */
  getEntityState(id: string): EntityState | undefined;
  /** Resolve a feature’s display name. See [Feature styling & icons](../docs/capabilities/feature-styling-icons.md). */
  getName(feature: MapFeature<P>): string;
  /** Resolve a feature’s appearance. See [Feature styling & icons](../docs/capabilities/feature-styling-icons.md). */
  getStyle(feature: MapFeature<P>): FeatureStyle;
  /** Report an attached UI callback failure. See [Errors & diagnostics](../docs/capabilities/errors-diagnostics.md). */
  reportCallbackError(cause: unknown, operation: string, featureId?: string): void;
  /** Read a registered icon. See [Feature styling & icons](../docs/capabilities/feature-styling-icons.md). */
  getIcon(id: string): IconDefinition | undefined;
  /** See [3D models](../docs/capabilities/3d-models.md). */
  registerModel(id: string, definition: ModelDefinition): Promise<void>;
  /** See [3D models](../docs/capabilities/3d-models.md). */
  unregisterModel(id: string): void;
  /** Register decoded icon artwork. See [Feature styling & icons](../docs/capabilities/feature-styling-icons.md). */
  registerIcon(id: string, definition: IconDefinition): void;
  /** Apply selected feature IDs. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  setSelection(ids: readonly string[]): void;
  /** Read the applied selection. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  getSelection(): string[];
  /** Preview a feature or clear the highlight. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  preview(id: string | null): void;
  /** Propose a selection to the application. See [Selection & hover state](../docs/capabilities/selection-hover-state.md). */
  requestSelection(ids: string[], attachments?: Interaction<P>['attachments']): void;
  /** Update map settings. See [Basemaps & globe projection](../docs/capabilities/basemaps-globe-projection.md). */
  configure(configuration: Partial<MapConfiguration>): void;
  /** Read accepted map settings. See [Basemaps & globe projection](../docs/capabilities/basemaps-globe-projection.md). */
  getConfiguration(): MapConfiguration;
  /** Move the map camera. See [Camera control](../docs/capabilities/camera-control.md). */
  setCamera(camera: CameraOptions, options?: { duration?: number }): void;
  /** Frame a geographic extent. See [Camera control](../docs/capabilities/camera-control.md). */
  fitBounds(bounds: LngLatBoundsLike, options?: { duration?: number; padding?: number }): void;
  /** Subscribe to a viewport event. See [Map viewport](../docs/capabilities/map-viewport.md). */
  on<K extends keyof ViewportEvents<P>>(event: K, listener: (value: ViewportEvents<P>[K]) => void): () => void;
  /** Dispose the viewport. See [Map viewport](../docs/capabilities/map-viewport.md). */
  destroy(): void;
}
