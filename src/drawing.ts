import { GeoJSONSource, Marker, MercatorCoordinate } from "maplibre-gl";
import { RidgelineError } from "./errors";
import type { MapMouseEvent } from "maplibre-gl";
import type { Feature, Geometry } from "geojson";
import type { MapFeature, Properties, Viewport } from "./types";
import type {
  DrawingOptions,
  DrawingPosition,
  DrawingShape,
  DrawingSegment,
} from "./drawing-types";
import { applyDrawingInput, createDrawingSession, getDrawingEditingId } from "./drawing-session";
import {
  position,
  unroll,
  wrapLongitude,
} from "./drawing-geometry";
import { createArrowheads } from "./arrowheads";
import { getViewportAttachmentInternals } from "./viewport-attachments";
import { createGroundTargetResolver } from "./ground-target";
import type { ScreenPoint } from "./ground-target";
import { createGroundFeedback } from "./ground-feedback";
import { nearbyLongitude } from "./longitude";
import {
  DRAFT_ARROW_LAYER,
  DRAFT_GEOMETRY_LAYERS,
  DRAFT_LABEL_LAYER,
  DRAFT_PAINT_KEYS,
  DRAFT_POINT_RADIUS,
  DRAFT_SEGMENT_ARROW_LAYER,
  DRAFT_SOURCE as SOURCE,
} from "./drawing-display";
import {
  shapeGeometry,
  shapeHandles,
  shapeInsertHandles,
  shapeMoveHandle,
  shapeRings,
  shapeVertices,
} from "./drawing-shapes";

const attached = new WeakSet<object>();
const [fillLayer, lineLayer, pointLayer, segmentLayer] = DRAFT_GEOMETRY_LAYERS;
const layers = [fillLayer, lineLayer, pointLayer, DRAFT_LABEL_LAYER, segmentLayer];

/** Attach ground drawing gestures and draft rendering. See [Drawing & editing](../docs/capabilities/drawing-editing.md). */
export function attachDrawing<P extends Properties>(
  viewport: Viewport<P>,
  options: DrawingOptions<P>,
) {
  if (attached.has(viewport.map))
    throw new Error("Drawing is already attached to this viewport.");
  const internals = getViewportAttachmentInternals(viewport);
  if (!internals)
    throw new Error("Drawing requires a viewport created by createViewport.");
  const attachmentInternals = internals;
  attached.add(viewport.map);
  let disposed = false,
    stateRevision = 0,
    renderRevision = 0,
    resolutionEpoch = 0;
  function trackTarget() {
    const epoch = resolutionEpoch, draftRevision = renderRevision;
    // Screen input follows scene, candidate, policy, camera and draft ownership.
    // Unrelated publication retires hover work without changing this target.
    return () => !disposed && epoch === resolutionEpoch && draftRevision === renderRevision;
  }
  const session = createDrawingSession(viewport, options),
    map = viewport.map;
  const resolveGround = createGroundTargetResolver(map, () => viewport.getConfiguration().terrain,
    cause => attachmentInternals.reportTargetError(cause));
  const feedback = options.visualFeedback === false ? undefined : createGroundFeedback(viewport.container, map, resolveGround);
  const draftArrowheads = createArrowheads(map, "rl:draft-arrows", DRAFT_ARROW_LAYER);
  // Broader wings remain visible between endpoint and insertion handles on short
  // segments. MapLibre scales icon offsets by icon size, giving a 9px offset.
  const segmentArrowheads = createArrowheads(map, "rl:draft-segment-arrows", DRAFT_SEGMENT_ARROW_LAYER,
    { offset: [0, 6], size: 1.5 });
  let activeSegment: Pick<DrawingSegment, "ring" | "index"> | undefined;
  let activeSegmentDraft: string | undefined;
  let snapKind: "vertex" | "edge" | undefined;
  const markers = new Map<
    string,
    {
      marker: Marker;
      button: HTMLButtonElement;
      position: DrawingPosition;
      insert?: () => void;
    }
  >();
  let active = false,
    navigating = false,
    suppressReleaseClick = false,
    restoreDoubleClick = false;
  let navigationCursor = "";
  let ownsNavigationCursor = false;
  const navigationGestures = new Set<"drag" | "rotate" | "pitch" | "camera">();
  let snapEnabled = true,
    edgeSnapping = options.snapping?.edges ?? false,
    pointerType = "mouse",
    bypassSnap = false;
  let pointer: ScreenPoint | undefined;
  let draggingHandle = false;
  let endHandle: ((interrupted?: boolean) => void) | undefined;
  let touchNavigating = false;
  let touchTap: { id: number; start: ScreenPoint; point: ScreenPoint; epoch: number; moved: boolean } | undefined;
  let refreshDraggedHandle: (() => void) | undefined;
  let keyboardFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
  let draftEpoch = 0;
  let resolvingSnap = false;
  let snapCandidateIds: Set<string> | undefined;
  let lastSnapError = -Infinity;
  const abort = new AbortController();
  function editable() {
    return ["editing", "rejected"].includes(session.getState().phase);
  }
  function withInputTarget(apply: (current: () => boolean) => void) {
    const current = trackTarget(), previousCandidates = snapCandidateIds;
    // Retain all candidate ownership until admission, including nested input.
    snapCandidateIds ??= new Set();
    try { apply(current); }
    finally { snapCandidateIds = previousCandidates; }
  }
  function editFromInput(update: () => void, current = trackTarget()) {
    try {
      return applyDrawingInput(session, current, update);
    } catch (cause) {
      // A session operation rechecks permission after the adapter's cached read.
      // Its diagnostic can lock or replace the draft before the operation throws.
      if (!current()) return false;
      if (editable() && current()) throw cause;
      return false;
    }
  }
  function snap(
    point: DrawingPosition,
    screen: ScreenPoint,
    skip = false,
    except?: number | "draft",
  ): DrawingPosition | undefined {
    snapKind = undefined;
    if (!snapEnabled || skip) return point;
    // Observer-driven refresh can resolve again before the filter returns.
    // Leave that refresh empty rather than recursively invoking consumer code.
    if (resolvingSnap) return;
    resolvingSnap = true;
    const previousCandidateIds = snapCandidateIds;
    try {
      return resolveSnap(point, screen, except);
    } finally {
      resolvingSnap = false;
      snapCandidateIds = previousCandidateIds;
    }
  }
  function resolveSnap(
    point: DrawingPosition,
    screen: ScreenPoint,
    except?: number | "draft",
  ): DrawingPosition | undefined {
    const current = trackTarget();
    const state = session.getState(),
      candidates: DrawingPosition[] = [],
      edges: [DrawingPosition, DrawingPosition][] = [];
    const appendEdges = (rings: DrawingPosition[][], closed: boolean, excluded?: number) => {
      let offset = 0;
      for (const ring of rings) {
        const count = closed ? ring.length : ring.length - 1;
        for (let i = 0; i < count; i++) {
          const end = (i + 1) % ring.length;
          if (excluded !== undefined && (offset + i === excluded || offset + end === excluded)) continue;
          edges.push([ring[i]!, ring[end]!]);
        }
        offset += ring.length;
      }
    };
    const appendGeometryEdges = (geometry: MapFeature["geometry"], excluded?: number) => {
      if (geometry.type === "Point") return;
      const rings = geometry.type === "LineString" ? [geometry.coordinates]
        : geometry.coordinates.map(ring => ring.slice(0, -1));
      appendEdges(rings.map(ring => ring.map((p): DrawingPosition => [p[0]!, p[1]!])), geometry.type === "Polygon", excluded);
    };
    if (!current()) return;
    const visible = new Set(
      map
        .queryRenderedFeatures([[screen.x - 12, screen.y - 12], [screen.x + 12, screen.y + 12]], {
          layers: ["rl:fill", "rl:line", "rl:dashed", "rl:points"].filter(
            (id) => map.getLayer(id),
          ),
        })
        .flatMap(feature => {
          const id = attachmentInternals.interactiveNativeId(feature);
          return id === undefined ? [] : [id];
        }),
    );
    snapCandidateIds ??= new Set();
    for (const id of visible) snapCandidateIds.add(id);
    for (const id of visible) {
      if (!current()) return;
      const feature = viewport.getFeature(id);
      if (!feature || feature.id === state.draft?.feature.id) continue;
      let allowed: boolean | undefined;
      try {
        allowed = options.canSnap?.(feature);
      } catch (cause) {
        const now = Date.now();
        if (!disposed && now - lastSnapError >= 10_000) {
          // Bound every diagnostic channel, including reentrant observers.
          // Success and draft replacement deliberately retain the cooldown.
          lastSnapError = now;
          viewport.reportCallbackError(cause, "drawing.canSnap", feature.id);
        }
        if (!current()) return;
        continue;
      }
      if (!current()) return;
      if (allowed === false) continue;
      if (feature.entity) continue;
      const displayed = attachmentInternals.getDisplayedFeature(id);
      if (!displayed || displayed.entity) continue;
      const g = displayed.geometry;
      candidates.push(
        ...(g.type === "Point"
          ? [position(g.coordinates)]
          : g.type === "LineString"
            ? g.coordinates.map(position)
            : g.coordinates.flatMap((ring) => ring.slice(0, -1).map(position))),
      );
      if (edgeSnapping) appendGeometryEdges(displayed.drawing ? shapeGeometry(displayed.drawing.shape, true) : g);
    }
    if (state.draft && except !== "draft")
      candidates.push(
        ...shapeHandles(state.draft.shape)
          .filter((_, i) => i !== except)
          .map((h) => h.position),
      );
    if (edgeSnapping && state.draft && except !== "draft" && "vertices" in state.draft.shape)
      appendGeometryEdges(shapeGeometry(state.draft.shape, true), except);
    let best = 12,
      chosen = point;
    const reference = map.unproject([screen.x, screen.y]).lng;
    for (const candidate of options.snapping?.vertices === false ? [] : candidates) {
      if (!current()) return;
      const projected = map.project([
        nearbyLongitude(candidate[0], reference),
        candidate[1],
      ]);
      if (
        projected.x < 0 ||
        projected.y < 0 ||
        projected.x > viewport.container.clientWidth ||
        projected.y > viewport.container.clientHeight
      )
        continue;
      const d = Math.hypot(screen.x - projected.x, screen.y - projected.y);
      if (d < best && visibleGroundVertex(candidate, projected)) {
        best = d;
        chosen = candidate;
        snapKind = "vertex";
      }
    }
    for (const [a, b] of edges) {
      if (!current()) return;
      // Keep the renderer's segment span: ordinary GeoJSON can intentionally
      // cross longitude zero, while saved drawings unroll a date-line crossing.
      const middle = (a[0] + b[0]) / 2,
        shift = nearbyLongitude(middle, reference) - middle;
      const start = MercatorCoordinate.fromLngLat([a[0] + shift, a[1]]);
      const end = MercatorCoordinate.fromLngLat([b[0] + shift, b[1]]);
      const at = (t: number): DrawingPosition => {
        const location = new MercatorCoordinate(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t).toLngLat();
        return [wrapLongitude(location.lng), location.lat];
      };
      const score = (t: number) => {
        const candidate = at(t), projected = map.project([nearbyLongitude(candidate[0], reference), candidate[1]]);
        return Math.hypot(projected.x - screen.x, projected.y - screen.y);
      };
      // Terrain and globe edges curve on screen. Bound the search in geographic
      // edge space rather than snapping to a chord between projected endpoints.
      const target = MercatorCoordinate.fromLngLat([nearbyLongitude(point[0], start.toLngLat().lng), point[1]]);
      const dx = end.x - start.x, dy = end.y - start.y;
      if (!dx && !dy) continue;
      let nearest = Math.max(0, Math.min(1, ((target.x - start.x) * dx + (target.y - start.y) * dy) / (dx * dx + dy * dy))),
        nearestDistance = score(nearest);
      for (let i = 0; i <= 16; i++) {
        const value = score(i / 16);
        if (value < nearestDistance) { nearest = i / 16; nearestDistance = value; }
      }
      let low = Math.max(0, nearest - 1 / 16), high = Math.min(1, nearest + 1 / 16);
      for (let i = 0; i < 36; i++) {
        const left = low + (high - low) / 3, right = high - (high - low) / 3;
        if (score(left) <= score(right)) high = right;
        else low = left;
      }
      const refined = (low + high) / 2;
      const candidate = at(score(refined) < nearestDistance ? refined : nearest), projected = map.project([nearbyLongitude(candidate[0], reference), candidate[1]]);
      const d = Math.hypot(projected.x - screen.x, projected.y - screen.y);
      // Retain the vertex until an edge is more than one pixel closer.
      if (d < 12 && (snapKind === "vertex" ? d < best - 1 : d < best) &&
        projected.x >= 0 && projected.y >= 0 && projected.x <= viewport.container.clientWidth && projected.y <= viewport.container.clientHeight &&
        visibleGroundVertex(candidate, projected)) { best = d; chosen = candidate; snapKind = "edge"; }
    }
    return current() ? chosen : undefined;
  }
  function visibleGroundVertex(candidate: DrawingPosition, screen: ScreenPoint) {
    const hit = resolveGround(screen);
    if (hit.kind !== "available") return false;
    const latitude = candidate[1] * Math.PI / 180;
    const distance = (a: DrawingPosition, b: DrawingPosition) => Math.hypot(
      wrapLongitude(a[0] - b[0]) * Math.cos(latitude), a[1] - b[1],
    );
    if (distance(candidate, hit.position) <= 1e-7) return true;
    let neighbor = resolveGround({ x: screen.x + 2, y: screen.y });
    if (neighbor.kind !== "available") neighbor = resolveGround({ x: screen.x - 2, y: screen.y });
    if (neighbor.kind !== "available") return false;
    return distance(candidate, hit.position) <= Math.max(distance(hit.position, neighbor.position), 1e-7);
  }
  function renderGeometry() {
    if (disposed || !map.getSource(SOURCE)) return;
    const state = session.getState(),
      draft = state.draft,
      shape = session.getPreview();
    const features: Feature<Geometry>[] = [];
    let arrow: MapFeature | undefined;
    let segmentArrow: MapFeature | undefined;
    if (!draft || activeSegmentDraft !== draft.feature.id) activeSegment = undefined;
    if (draft && shape) {
      const points = shapeVertices(shape),
        style = draft.style;
      const paint = {
        [DRAFT_PAINT_KEYS.color]: style.color,
        [DRAFT_PAINT_KEYS.fill]: style.fillColor,
        [DRAFT_PAINT_KEYS.opacity]: style.fillOpacity,
        [DRAFT_PAINT_KEYS.width]: style.lineWidth,
      };
      const validPosition = (p: DrawingPosition) => p.every(Number.isFinite) && Math.abs(p[1]) < 90;
      let geometry: Geometry = shapeGeometry(shape, true);
      if (shape.kind === "polygon" && draft.placingRing) {
        const activeRing = shape.holes?.[draft.placingRing - 1] ?? [];
        geometry = shapeGeometry({ ...shape, holes: shape.holes?.filter((_, i) => i !== draft.placingRing! - 1) }, true);
        if (activeRing.length && activeRing.every(validPosition)) features.push({ type: "Feature", geometry: activeRing.length === 1
          ? { type: "Point", coordinates: activeRing[0]! }
          : { type: "LineString", coordinates: unroll(activeRing) },
          properties: { ...paint, label: "" } });
      }
      if (points.length === 1)
        geometry = { type: "Point", coordinates: points[0]! };
      else if (geometry.type === "Polygon" && points.length < 3)
        geometry = { type: "LineString", coordinates: unroll(points) };
      if (
        points.length &&
        (shape.kind === "polygon" ? shapeRings(shape) : [points]).every(ring => ring.every(validPosition))
      )
        features.push({
          type: "Feature",
          geometry,
          properties: { ...paint, label: style.label },
        });
      const address = activeSegment;
      const segment = address && session.getSegments().find(item =>
        item.ring === address.ring && item.index === address.index);
      if (segment && options.visualFeedback !== false) {
        const vertices = unroll([segment.start, segment.end]);
        features.push({ type: "Feature", geometry: { type: "LineString", coordinates: vertices },
          properties: { activeSegment: true, [DRAFT_PAINT_KEYS.color]: "#005c52", [DRAFT_PAINT_KEYS.width]: Math.max(style.lineWidth + 3, 6) } });
        segmentArrow = { ...draft.feature, drawing: { version: 1,
          shape: { kind: "arrow", vertices: [segment.start, segment.end] },
          style: { ...style, color: "#005c52" } } };
      }
      if (shape.kind === "arrow")
        arrow = { ...draft.feature, drawing: { version: 1, shape, style } };
      map.setPaintProperty(
        lineLayer,
        "line-dasharray",
        style.dashed ? [3, 2] : [1, 0],
      );
    }
    const source = map.getSource(SOURCE);
    if (source instanceof GeoJSONSource) {
      if (draft) for (const feature of features) feature.properties = { ...feature.properties, _rl_feature_id: draft.feature.id };
      source.setData({ type: "FeatureCollection", features });
    }
    draftArrowheads.show(arrow ? [arrow] : []);
    segmentArrowheads.show(segmentArrow ? [segmentArrow] : []);
  }
  function prepare() {
    if (disposed) return;
    if (!map.getSource(SOURCE))
      map.addSource(SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    if (!map.getLayer(fillLayer)) {
      map.addLayer({
        id: fillLayer,
        type: "fill",
        source: SOURCE,
        filter: ["==", "$type", "Polygon"],
        paint: {
          "fill-color": ["get", DRAFT_PAINT_KEYS.fill],
          "fill-opacity": ["get", DRAFT_PAINT_KEYS.opacity],
        },
      });
      map.addLayer({
        id: lineLayer,
        type: "line",
        source: SOURCE,
        filter: ["all", ["in", "$type", "LineString", "Polygon"], ["!has", "activeSegment"]],
        paint: {
          "line-color": ["get", DRAFT_PAINT_KEYS.color],
          "line-width": ["get", DRAFT_PAINT_KEYS.width],
        },
      });
      map.addLayer({
        id: pointLayer,
        type: "circle",
        source: SOURCE,
        filter: ["==", "$type", "Point"],
        paint: { "circle-radius": DRAFT_POINT_RADIUS, "circle-color": ["get", DRAFT_PAINT_KEYS.color] },
      });
      map.addLayer({
        id: DRAFT_LABEL_LAYER,
        type: "symbol",
        source: SOURCE,
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 12,
          "text-offset": [0, 1.5],
        },
        paint: {
          "text-color": "#203b32",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.5,
        },
      });
    }
    if (!map.getLayer(segmentLayer)) map.addLayer({
      id: segmentLayer, type: "line", source: SOURCE,
      filter: ["==", "activeSegment", true],
      paint: { "line-color": ["get", DRAFT_PAINT_KEYS.color], "line-width": ["get", DRAFT_PAINT_KEYS.width], "line-opacity": 0.85 },
    });
    render();
  }
  const moveOffsets: readonly [number, number][] = [[0, 0], [0, -48], [48, 0], [0, 48], [-48, 0], [48, -48], [48, 48], [-48, 48], [-48, -48]];
  function chooseMoveOffset(position: DrawingPosition, shape: DrawingShape): [number, number] {
    const origin = map.project(position), canvas = map.getCanvas();
    const occupied = [...shapeHandles(shape), ...shapeInsertHandles(shape)].map(handle =>
      map.project([nearbyLongitude(handle.position[0], position[0]), handle.position[1]]));
    let chosen: [number, number] = [0, -48], best = -Infinity;
    // Pick one of nine nearby positions for this single control. Square
    // clearance preserves the 44px touch targets, without moving draft vertices.
    for (const [x, y] of moveOffsets) {
      const point = { x: origin.x + x, y: origin.y + y };
      if (point.x < 22 || point.y < 22 || point.x > canvas.clientWidth - 22 || point.y > canvas.clientHeight - 22) continue;
      let clearance = Infinity;
      for (const target of occupied) clearance = Math.min(clearance, Math.max(Math.abs(point.x - target.x), Math.abs(point.y - target.y)));
      if (clearance > best) { chosen = [x, y]; best = clearance; }
      if (clearance >= 46) return chosen;
    }
    // A crowded shape can occupy every nearby slot. Its bounding box supplies
    // four bounded fallback positions outside all editing targets.
    if (occupied.length) {
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const point of occupied) {
        left = Math.min(left, point.x); right = Math.max(right, point.x);
        top = Math.min(top, point.y); bottom = Math.max(bottom, point.y);
      }
      const outside: [number, number][] = [[0, top - origin.y - 48], [right - origin.x + 48, 0], [0, bottom - origin.y + 48], [left - origin.x - 48, 0]];
      for (const [x, y] of outside) {
        const point = { x: origin.x + x, y: origin.y + y };
        if (point.x >= 22 && point.y >= 22 && point.x <= canvas.clientWidth - 22 && point.y <= canvas.clientHeight - 22) return [x, y];
      }
    }
    return chosen;
  }
  function refreshMoveOffset() {
    const item = markers.get("move");
    if (disposed || draggingHandle || !item) return;
    const revision = renderRevision, draft = session.getState().draft;
    if (disposed || revision !== renderRevision || markers.get("move") !== item || !draft) return;
    const position = item.marker.getLngLat(), offset = chooseMoveOffset([position.lng, position.lat], draft.shape), current = item.marker.getOffset();
    if (current.x !== offset[0] || current.y !== offset[1]) item.marker.setOffset(offset);
  }
  function updateMarkers() {
    const state = session.getState(),
      draft = state.draft,
      keep = new Set<string>();
    const locked = !editable();
    const reference = draft?.placing && pointer
      ? map.unproject([pointer.x, pointer.y]).lng
      : map.getCenter().lng;
    function handle(
      key: string,
      label: string,
      p: DrawingPosition,
      move: (p: DrawingPosition) => void,
      index?: number,
      insert?: () => void,
    ) {
      if (!p.every(Number.isFinite) || Math.abs(p[1]) >= 90) return;
      const displayed: DrawingPosition = [nearbyLongitude(p[0], reference), p[1]];
      keep.add(key);
      let item = markers.get(key);
      if (!item) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "rl-drawing-handle";
        button.setAttribute("aria-label", label);
        button.title = label;
        button.textContent = key === "move" ? "↔" : insert ? "+" : "";
        if (key === "move") button.classList.add("rl-drawing-move");
        if (insert) button.classList.add("rl-drawing-insert");
        const marker = new Marker({
          element: button,
          draggable: !insert,
          opacityWhenCovered: 0,
        })
          .setLngLat(displayed)
          .addTo(map);
        item = { marker, button, position: p };
        markers.set(key, item);
        let previous = p;
        let dragScreen: ScreenPoint | undefined;
        let dragEpoch = draftEpoch;
        let touchPointer: number | undefined;
        let ignoreClickUntil = 0;
        const currentDrag = (current?: () => boolean) => draggingHandle && !disposed && dragEpoch === draftEpoch &&
          markers.get(key)?.marker === marker && editable() &&
          (!current || current());
        function touchScreen(event: PointerEvent): ScreenPoint {
          const box = map.getCanvas().getBoundingClientRect(), offset = marker.getOffset();
          return { x: event.clientX - box.left - offset.x, y: event.clientY - box.top - offset.y };
        }
        function finishHandle(interrupted = false) {
          if (endHandle !== finishHandle) return;
          const pointerId = touchPointer;
          touchPointer = undefined;
          endHandle = undefined;
          const started = draggingHandle && dragEpoch === draftEpoch;
          const focused = document.activeElement === button;
          let retired = false;
          draggingHandle = false;
          dragScreen = undefined;
          refreshDraggedHandle = undefined;
          feedback?.clear();
          // A lost native mouseup leaves MapLibre's marker drag listeners and
          // pointer-events active. Retire that marker owner through its public
          // lifetime; endGesture's render creates a fresh usable handle.
          if (interrupted && pointerId === undefined && markers.get(key)?.marker === marker) {
            marker.remove();
            markers.delete(key);
            retired = true;
          }
          if (pointerId !== undefined && button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
          if (started && !disposed) session.endGesture();
          // Retiring native drag state must retain keyboard access, without
          // taking focus from a reentrant replacement or a cancelled draft.
          if (retired && focused && !disposed && dragEpoch === draftEpoch && document.activeElement === document.body) {
            const replacement = markers.get(key)?.button;
            const target = replacement && !replacement.disabled ? replacement : map.getCanvas();
            target.focus({ preventScroll: true });
          }
        }
        button.addEventListener(
          "pointerdown",
          (e) => {
            bypassSnap = e.altKey;
            pointerType = e.pointerType;
            if (e.pointerType !== "mouse") {
              e.preventDefault();
              e.stopPropagation();
              if (!editable() || touchNavigating || endHandle) return;
              touchTap = undefined;
              touchPointer = e.pointerId;
              dragEpoch = draftEpoch;
              ignoreClickUntil = Date.now() + 800;
              endHandle = finishHandle;
              button.setPointerCapture(e.pointerId);
              if (!insert) {
                draggingHandle = true;
                previous = markers.get(key)?.position ?? p;
                dragScreen = touchScreen(e);
                refreshDraggedHandle = () => { if (dragScreen) applyDrag(dragScreen); };
                if (!editFromInput(() => session.beginGesture())) finishHandle();
              }
            }
          },
          { signal: abort.signal },
        );
        button.addEventListener("pointermove", e => {
          if (e.pointerId !== touchPointer || insert) return;
          dragScreen = touchScreen(e);
          applyDrag(dragScreen);
        }, { signal: abort.signal });
        button.addEventListener("pointerup", e => {
          if (e.pointerId !== touchPointer) return;
          if (insert && !touchNavigating && editable() && dragEpoch === draftEpoch)
            editFromInput(() => markers.get(key)?.insert?.());
          finishHandle();
        }, { signal: abort.signal });
        button.addEventListener("pointercancel", () => finishHandle(true), { signal: abort.signal });
        button.addEventListener("lostpointercapture", () => finishHandle(true), { signal: abort.signal });
        button.addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (Date.now() < ignoreClickUntil) return;
            if (insert && editable()) editFromInput(() => markers.get(key)?.insert?.());
          },
          { signal: abort.signal },
        );
        button.addEventListener("dblclick", (e) => e.stopPropagation(), {
          signal: abort.signal,
        });
        marker.on("dragstart", () => {
          if (!editable()) return;
          if (keyboardFeedbackTimer) clearTimeout(keyboardFeedbackTimer);
          draggingHandle = true;
          endHandle = finishHandle;
          dragEpoch = draftEpoch;
          dragScreen = map.project(marker.getLngLat());
          refreshDraggedHandle = () => { if (dragScreen) applyDrag(dragScreen); };
          button.focus({ preventScroll: true });
          if (dragEpoch !== draftEpoch || !editable()) return;
          previous =
            markers.get(key)?.position ??
            position(marker.getLngLat().toArray());
          if (!editFromInput(() => session.beginGesture())) {
            // MapLibre can emit drag immediately after a rejected dragstart.
            // Keep that native gesture inactive without touching a replacement.
            if (!disposed && dragEpoch === draftEpoch && markers.get(key)?.marker === marker) {
              finishHandle();
            }
            restoreHandle();
          }
        });
        function restoreHandle() {
          const item = markers.get(key);
          if (!disposed && dragEpoch === draftEpoch && item?.marker === marker)
            // Native camera movement can wrap the live marker between renders.
            marker.setLngLat([
              nearbyLongitude(item.position[0], marker.getLngLat().lng),
              item.position[1],
            ]);
        }
        function applyDrag(screen: ScreenPoint) {
          withInputTarget(isCurrent => {
            if (!currentDrag(isCurrent)) {
              restoreHandle();
              return;
            }
            const current = session.getState().draft,
              currentHandle = index === undefined || !current
                ? undefined
                : shapeHandles(current.shape)[index];
            const target = resolveGround(screen);
            if (!currentDrag(isCurrent)) {
              restoreHandle();
              return;
            }
            if (target.kind !== "available") {
              restoreHandle();
              feedback?.show(screen, target, undefined);
              return;
            }
            const next = snap(
              target.position,
              screen,
              bypassSnap,
              key === "move" || currentHandle?.carriesShape ? "draft" : index,
            );
            if (!next || !currentDrag(isCurrent)) {
              // MapLibre moves its marker before this handler. Retain the current
              // draft position when a callback invalidates that movement.
              restoreHandle();
              return;
            }
            feedback?.show(screen, target, next !== target.position ? next : undefined, snapKind);
            if (!currentDrag(isCurrent)) {
              restoreHandle();
              return;
            }
            const samePosition = (a: DrawingPosition, b: DrawingPosition) =>
              Math.abs(wrapLongitude(a[0] - b[0])) < 1e-10 && Math.abs(a[1] - b[1]) < 1e-10;
            if (key === "move") {
              if (!samePosition(previous, next)) {
                if (editFromInput(() => session.translate(previous, next), isCurrent)) previous = next;
                else restoreHandle();
              }
            } else if (!currentHandle || !samePosition(currentHandle.position, next)) {
              if (!editFromInput(() => move(next), isCurrent)) restoreHandle();
            }
          });
        }
        marker.on("drag", () => {
          dragScreen = map.project(marker.getLngLat());
          applyDrag(dragScreen);
        });
        marker.on("dragend", () => finishHandle());
        button.addEventListener(
          "keydown",
          (e) => {
            if (!editable()) return;
            if (e.key === "Delete" || e.key === "Backspace") {
              const current = session.getState().draft;
              if (
                index !== undefined &&
                current &&
                shapeHandles(current.shape)[index]?.removable
              ) {
                e.preventDefault();
                e.stopPropagation();
                const epoch = draftEpoch;
                const address = vertexAddress(current.shape, index, "drawing.removeVertex");
                if (!editFromInput(() => session.removeVertex(address.index, address.ring)) || disposed || epoch !== draftEpoch)
                  return;
                const remaining = session.getState().draft?.shape;
                const count = remaining ? shapeHandles(remaining).length : 0;
                const target = markers.get(`vertex-${Math.min(index, count - 1)}`)?.button
                  ?? markers.get("move")?.button;
                if (target) target.focus({ preventScroll: true });
                else {
                  const canvas = map.getCanvas();
                  canvas.tabIndex = 0;
                  canvas.focus({ preventScroll: true });
                }
              }
              return;
            }
            if (
              !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            )
              return;
            e.preventDefault();
            e.stopPropagation();
            withInputTarget(isCurrent => {
              const point = map.project(marker.getLngLat()),
                step = e.shiftKey ? 40 : 10;
              point.x +=
                e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
              point.y +=
                e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
              const target = resolveGround(point);
              if (!editable() || !isCurrent()) return;
              if (keyboardFeedbackTimer) clearTimeout(keyboardFeedbackTimer);
              if (target.kind !== "available") {
                feedback?.show(point, target, undefined);
                keyboardFeedbackTimer = setTimeout(() => feedback?.clear(), 800);
                return;
              }
              const current = session.getState().draft,
                currentHandle = index === undefined || !current
                  ? undefined
                  : shapeHandles(current.shape)[index];
              const next = snap(target.position, point, e.altKey,
                key === "move" || currentHandle?.carriesShape ? "draft" : index);
              if (!next || !editable() || !isCurrent()) return;
              feedback?.clear();
              if (key === "move")
                editFromInput(() => session.translate(position(marker.getLngLat().toArray()), next), isCurrent);
              else editFromInput(() => move(next), isCurrent);
            });
          },
          { signal: abort.signal },
        );
      }
      item.insert = insert;
      item.button.setAttribute("aria-label", label);
      item.button.title = label;
      const actual = item.marker.getLngLat();
      if (actual.lng !== displayed[0] || actual.lat !== displayed[1])
        item.marker.setLngLat(displayed);
      item.position = p;
      if (item.marker.isDraggable() !== (!locked && !insert))
        item.marker.setDraggable(!locked && !insert);
      item.button.disabled = locked;
    }
    if (draft && session.getPreview()) {
      shapeHandles(draft.shape).forEach((h, i) =>
        handle(
          `vertex-${i}`,
          h.label,
          h.position,
          (p) => {
            const current = session.getState().draft?.shape;
            if (!current) return;
            const address = vertexAddress(current, i, "drawing.moveVertex");
            session.moveVertex(address.index, p, address.ring);
          },
          i,
        ),
      );
      const move = shapeMoveHandle(draft.shape);
      if (move) handle("move", move.label, move.position, () => {});
      for (const insert of shapeInsertHandles(draft.shape))
        handle(
          `insert-${insert.ring}-${insert.after}`,
          insert.label,
          insert.position,
          () => {},
          undefined,
          () => session.insertVertex(insert.after, insert.position, insert.ring),
        );
    }
    for (const [key, item] of markers)
      if (!keep.has(key)) {
        item.marker.remove();
        markers.delete(key);
      }
    refreshMoveOffset();
  }
  function render() {
    const revision = ++renderRevision;
    stateRevision++;
    const next = Boolean(session.getState().draft);
    if (disposed || revision !== renderRevision) return;
    if (!next || !editable()) onGestureLoss();
    // Settling a gesture notifies consumer observers synchronously. They can
    // replace this attachment or cause a newer render to own the draft.
    if (disposed || revision !== renderRevision) return;
    if (next && !active) {
      restoreDoubleClick = map.doubleClickZoom.isEnabled();
      map.doubleClickZoom.disable();
    } else if (!next && active) {
      draftEpoch++;
      draggingHandle = false;
      refreshDraggedHandle = undefined;
      if (restoreDoubleClick) map.doubleClickZoom.enable();
    }
    if (!editable() && draggingHandle) {
      draftEpoch++;
      draggingHandle = false;
      refreshDraggedHandle = undefined;
      // Ending the gesture notifies onChange synchronously. Its next render
      // clears feedback and restores the locked marker state.
      session.endGesture();
      return;
    }
    attachmentInternals.setEditing(getDrawingEditingId(session));
    active = next;
    if (!session.getState().draft?.placing && !draggingHandle) pointer = undefined;
    if (!session.getState().draft?.placing || !editable()) feedback?.clear();
    map
      .getCanvas()
      .classList.toggle(
        "rl-drawing-active",
        options.visualFeedback !== false && next && Boolean(session.getState().draft?.placing),
      );
    renderGeometry();
    updateMarkers();
    refreshPointer();
  }
  function onClick(event: MapMouseEvent) {
    if (
      disposed ||
      navigating ||
      suppressReleaseClick ||
      !editable() ||
      !session.getState().draft?.placing ||
      pointerType !== "mouse" ||
      event.originalEvent.detail > 1
    )
      return;
    placeAt(event.point, event.originalEvent.altKey);
  }
  function placeAt(point: ScreenPoint, alt = false) {
    withInputTarget(current => {
      const target = resolveGround(point);
      if (!current()) return;
      if (target.kind !== "available") {
        if (keyboardFeedbackTimer) clearTimeout(keyboardFeedbackTimer);
        session.setCursor(undefined);
        if (!current()) return;
        feedback?.show(point, target, undefined);
        return;
      }
      const chosen = snap(target.position, point, alt);
      if (!editable() || !current()) return;
      if (chosen) editFromInput(() => session.addPoint(chosen), current);
    });
  }
  function vertexAddress(shape: DrawingShape, index: number, operation: string) {
    if (shape.kind !== "polygon") return { ring: 0, index };
    for (const [ring, points] of shapeRings(shape).entries()) {
      if (index < points.length) return { ring, index };
      index -= points.length;
    }
    throw new RidgelineError("INVALID_CONFIGURATION", "Unknown drawing vertex.", { operation, recoverable: true });
  }
  function refreshPointer() {
    if (disposed || navigating || !pointer || !session.getState().draft?.placing || !editable()) return;
    if (keyboardFeedbackTimer) clearTimeout(keyboardFeedbackTimer);
    const point = pointer, revision = stateRevision;
    const target = resolveGround(point);
    if (disposed || revision !== stateRevision || pointer !== point) return;
    const chosen = target.kind === "available" ? snap(target.position, point, bypassSnap) : undefined;
    if (disposed || revision !== stateRevision || pointer !== point) return;
    session.setCursor(chosen);
    // Preview subscribers can cancel, destroy, or replace the draft synchronously.
    if (disposed || revision !== stateRevision || pointer !== point) return;
    feedback?.show(point, target, chosen && target.kind === "available" &&
      (chosen[0] !== target.position[0] || chosen[1] !== target.position[1]) ? chosen : undefined, snapKind);
  }
  function onMove(event: MapMouseEvent) {
    if (!session.getState().draft?.placing) return;
    pointer = { x: event.point.x, y: event.point.y };
    bypassSnap = event.originalEvent.altKey;
    if (editable()) refreshPointer();
  }
  const onLeave = () => {
    pointer = undefined;
    session.setCursor(undefined);
    feedback?.clear();
  };
  const onSceneRender = () => {
    if (pointer) refreshPointer();
    refreshMoveOffset();
    if (draggingHandle) refreshDraggedHandle?.();
  };
  const onTerrainData = (event: { sourceId?: string }) => {
    if (event.sourceId === "rl:terrain") feedback?.invalidate();
  };
  const onStyleData = () => {
    feedback?.invalidate();
  };
  const transferGestureToNavigation = () => {
    endHandle?.(true);
    touchTap = undefined;
    suppressReleaseClick = true;
  };
  const beginNavigation = (gesture: "drag" | "rotate" | "pitch" | "camera") => {
    transferGestureToNavigation();
    navigationGestures.add(gesture);
    if (navigating) return;
    navigating = true;
    suppressReleaseClick = true;
    session.setCursor(undefined);
    if (disposed || !session.getState().draft?.placing) {
      navigationGestures.clear();
      navigating = false;
      return;
    }
    feedback?.clear();
    if (options.visualFeedback !== false) {
      const canvas = map.getCanvas();
      navigationCursor = canvas.style.cursor;
      canvas.style.cursor = "grabbing";
      ownsNavigationCursor = true;
    }
  };
  const endNavigation = (gesture: "drag" | "rotate" | "pitch" | "camera") => {
    navigationGestures.delete(gesture);
    if (navigationGestures.size) return;
    if (!navigating) return;
    navigating = false;
    if (ownsNavigationCursor) {
      const canvas = map.getCanvas();
      if (canvas.style.cursor === "grabbing") canvas.style.cursor = navigationCursor;
      ownsNavigationCursor = false;
    }
    refreshPointer();
  };
  const onDragStart = (event: { originalEvent?: Event }) => { if (event.originalEvent) beginNavigation("drag"); };
  const onDragEnd = () => endNavigation("drag");
  const onRotateStart = (event: { originalEvent?: Event }) => { if (event.originalEvent) beginNavigation("rotate"); };
  const onRotateEnd = () => endNavigation("rotate");
  const onPitchStart = (event: { originalEvent?: Event }) => { if (event.originalEvent) beginNavigation("pitch"); };
  const onPitchEnd = () => endNavigation("pitch");
  const onGestureLoss = () => {
    resolutionEpoch++;
    const revision = ++stateRevision;
    suppressReleaseClick = true;
    touchTap = undefined;
    touchNavigating = false;
    // A lost contact ends placement, but an in-bounds mouse still owns hover.
    // Scene changes must re-resolve that stationary screen position.
    if (pointerType !== "mouse") pointer = undefined;
    feedback?.clear();
    endHandle?.(true);
    if (disposed || revision !== stateRevision) return;
    session.setCursor(undefined);
    if (disposed || revision !== stateRevision) return;
    if (!navigating) return;
    navigationGestures.clear();
    onDragEnd();
  };
  map.on("click", onClick);
  map.on("mousemove", onMove);
  map.on("render", onSceneRender);
  map.on("sourcedata", onTerrainData);
  map.on("styledata", onStyleData);
  map.on("dragstart", onDragStart);
  map.on("dragend", onDragEnd);
  map.on("rotatestart", onRotateStart);
  map.on("rotateend", onRotateEnd);
  map.on("pitchstart", onPitchStart);
  map.on("pitchend", onPitchEnd);
  // Transfer only camera input admitted by MapLibre, including keys bubbling
  // from focused handles. Wheel movement can omit originalEvent; its active
  // handler distinguishes native navigation from consumer camera changes.
  const onCameraStart = (event: { originalEvent?: Event }) => {
    if (event.originalEvent || map.scrollZoom.isActive()) beginNavigation("camera");
  };
  const onCameraEnd = () => endNavigation("camera");
  map.on("movestart", onCameraStart);
  map.on("moveend", onCameraEnd);
  map.getCanvas().addEventListener("mouseleave", onLeave);
  const touchPoint = (touch: Touch): ScreenPoint => {
    const box = map.getCanvas().getBoundingClientRect();
    return { x: touch.clientX - box.left, y: touch.clientY - box.top };
  };
  const ownTouch = (event: TouchEvent) => { event.preventDefault(); event.stopImmediatePropagation(); };
  map.getCanvasContainer().addEventListener("touchstart", event => {
    if (!session.getState().draft || !editable()) return;
    if (event.touches.length > 1) {
      touchNavigating = true;
      touchTap = undefined;
      endHandle?.(true);
      onLeave();
      return;
    }
    ownTouch(event);
    if (touchNavigating || endHandle || !(event.target instanceof Element) || event.target.closest(".rl-drawing-handle")) return;
    const contact = event.touches[0];
    if (!contact) return;
    const point = touchPoint(contact);
    touchTap = { id: contact.identifier, start: point, point, epoch: draftEpoch, moved: false };
    pointer = point;
    refreshPointer();
  }, { capture: true, passive: false, signal: abort.signal });
  map.getCanvasContainer().addEventListener("touchmove", event => {
    if (!session.getState().draft || event.touches.length > 1 || (!editable() && !touchNavigating && !touchTap && !endHandle)) return;
    ownTouch(event);
    if (!touchTap || touchNavigating) return;
    const contact = [...event.touches].find(touch => touch.identifier === touchTap?.id);
    if (!contact) return;
    const point = touchPoint(contact);
    touchTap.point = point;
    touchTap.moved ||= Math.hypot(point.x - touchTap.start.x, point.y - touchTap.start.y) > 8;
    pointer = point;
    refreshPointer();
  }, { capture: true, passive: false, signal: abort.signal });
  map.getCanvasContainer().addEventListener("touchend", event => {
    if (touchNavigating) {
      if (!event.touches.length) touchNavigating = false;
      return;
    }
    if (!touchTap) return;
    ownTouch(event);
    const tap = touchTap;
    touchTap = undefined;
    if (!event.touches.length && !tap.moved && !disposed && tap.epoch === draftEpoch &&
      editable() && session.getState().draft?.placing) placeAt(tap.point);
    onLeave();
  }, { capture: true, passive: false, signal: abort.signal });
  map.getCanvasContainer().addEventListener("touchcancel", onGestureLoss, { capture: true, signal: abort.signal });
  window.addEventListener("pointercancel", onGestureLoss, { signal: abort.signal });
  let releasedTouchPointer: number | undefined;
  map.getCanvas().addEventListener("pointermove", event => {
    // Hover can switch devices without a new press. Compatibility mouse events
    // after touch do not establish a physical mouse pointer.
    pointerType = event.pointerType;
  }, { capture: true, signal: abort.signal });
  map.getCanvas().addEventListener("pointerup", event => {
    if (event.pointerType !== "mouse") releasedTouchPointer = event.pointerId;
  }, { signal: abort.signal });
  map.getCanvas().addEventListener("lostpointercapture", event => {
    // Normal touch release loses implicit capture before touchend commits the tap.
    if (event.pointerId !== releasedTouchPointer) onGestureLoss();
  }, { signal: abort.signal });
  map.getCanvas().addEventListener(
    "pointerdown",
    (event) => {
      pointerType = event.pointerType;
      releasedTouchPointer = undefined;
      suppressReleaseClick = false;
    },
    { signal: abort.signal },
  );
  viewport.container.addEventListener(
    "keydown",
    (event) => {
      if (
        !session.getState().draft ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement
      )
        return;
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "z" &&
        editable()
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (event.shiftKey) editFromInput(() => session.redo());
        else editFromInput(() => session.undo());
      }
      if (event.key === "Escape" && session.getState().phase !== "pending") {
        event.preventDefault();
        event.stopPropagation();
        session.cancel();
      }
    },
    { signal: abort.signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Alt") { bypassSnap = true; refreshPointer(); refreshDraggedHandle?.(); }
    },
    { signal: abort.signal },
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (event.key === "Alt") { bypassSnap = false; refreshPointer(); refreshDraggedHandle?.(); }
    },
    { signal: abort.signal },
  );
  window.addEventListener(
    "blur",
    () => {
      bypassSnap = false;
      onGestureLoss();
      onLeave();
    },
    { signal: abort.signal },
  );
  const off = session.onChange(render);
  let offPrepared = () => {};
  const invalidateTarget = () => {
    // Invalidate ground resolutions already in progress, including consumer snap callbacks.
    stateRevision++;
    feedback?.clear();
    session.setCursor(undefined);
  };
  const offViewInvalidation = attachmentInternals.onViewInvalidation(reason => {
    if (reason.kind === "configuration" || reason.kind === "context-lost") onGestureLoss();
    else { resolutionEpoch++; invalidateTarget(); }
  });
  const offDataChange = viewport.on("datachange", ({ ids, removed }) => {
    // Candidate mutation retires in-flight screen input. Unrelated live data
    // invalidates hover work without discarding a valid gesture or its target.
    if (snapCandidateIds && [...ids, ...removed].some(id => snapCandidateIds?.has(id))) resolutionEpoch++;
    invalidateTarget();
  });
  const offPreview = session.onPreview(renderGeometry);
  let offDestroy = () => {};
  function destroy() {
    if (disposed) return;
    disposed = true;
    off();
    offPrepared();
    offViewInvalidation();
    offDataChange();
    offPreview();
    offDestroy();
    abort.abort();
    if (keyboardFeedbackTimer) clearTimeout(keyboardFeedbackTimer);
    map.off("click", onClick);
    map.off("mousemove", onMove);
    map.off("render", onSceneRender);
    map.off("sourcedata", onTerrainData);
    map.off("styledata", onStyleData);
    map.off("movestart", onCameraStart);
    map.off("moveend", onCameraEnd);
    map.off("dragstart", onDragStart);
    map.off("dragend", onDragEnd);
    map.off("rotatestart", onRotateStart);
    map.off("rotateend", onRotateEnd);
    map.off("pitchstart", onPitchStart);
    map.off("pitchend", onPitchEnd);
    if (ownsNavigationCursor && map.getCanvas().style.cursor === "grabbing")
      map.getCanvas().style.cursor = navigationCursor;
    ownsNavigationCursor = false;
    map.getCanvas().classList.remove("rl-drawing-active");
    map.getCanvas().removeEventListener("mouseleave", onLeave);
    if (active && restoreDoubleClick) map.doubleClickZoom.enable();
    const failures: unknown[] = [];
    for (const cleanup of [
      () => attachmentInternals.setEditing(null),
      () => feedback?.destroy(),
      ...[...markers.values()].map(item => () => item.marker.remove()),
      ...[...layers].reverse().map(layer => () => {
        if (map.getLayer(layer)) map.removeLayer(layer);
      }),
      () => draftArrowheads.remove(),
      () => segmentArrowheads.remove(),
      () => { if (map.getSource(SOURCE)) map.removeSource(SOURCE); },
    ]) {
      try { cleanup(); } catch (cause) { failures.push(cause); }
    }
    markers.clear();
    attached.delete(viewport.map);
    // Releasing the session can synchronously mount a new editor on this map.
    try { session.destroy(); } catch (cause) { failures.push(cause); }
    if (failures.length) throw failures[0];
  }
  offDestroy = viewport.on("destroy", destroy);
  offPrepared = attachmentInternals.onPrepared(prepare);
  if (disposed) offPrepared();
  return {
    ...session,
    destroy,
    /** Highlight one directed draft segment without changing geometry or undo history. */
    setActiveSegment(address: Pick<DrawingSegment, "ring" | "index"> | undefined) {
      if (disposed) return;
      const target = address && { ring: address.ring, index: address.index };
      if (target && !session.getSegments().some(item => item.ring === target.ring && item.index === target.index))
        throw new RidgelineError("INVALID_CONFIGURATION", "Unknown drawing segment.", { operation: "drawing.setActiveSegment", recoverable: true });
      activeSegment = target;
      activeSegmentDraft = session.getState().draft?.feature.id;
      renderGeometry();
    },
    setSnapping(value: boolean) {
      resolutionEpoch++;
      stateRevision++;
      snapEnabled = value;
      refreshPointer();
      refreshDraggedHandle?.();
    },
    getSnapping: () => snapEnabled,
    setEdgeSnapping(value: boolean) {
      resolutionEpoch++;
      stateRevision++;
      edgeSnapping = value;
      refreshPointer();
      refreshDraggedHandle?.();
    },
    getEdgeSnapping: () => edgeSnapping,
  };
}
export type DrawingEditor<P extends Properties = Properties> = ReturnType<
  typeof attachDrawing<P>
>;
