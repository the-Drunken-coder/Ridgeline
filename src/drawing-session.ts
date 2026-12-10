import { validateFeature } from "./features";
import { cloneSnapshot } from "./snapshot";
import { RidgelineError } from "./errors";
import { viewportAttachmentInternals } from "./viewport-attachments";
import type { MapFeature, Properties, Viewport, ViewportEvents } from "./types";
import type {
  DrawingChange,
  DrawingDraft,
  DrawingOptions,
  DrawingPosition,
  DrawingSegment,
  DrawingShape,
  DrawingState,
  DrawingStyle,
  DrawingTool,
} from "./drawing-types";
import {
  DEFAULT_DRAWING_STYLE,
  validateDrawingStyle,
  destination,
} from "./drawing-geometry";
import {
  emptyShape,
  insertVertex as insertShapeVertex,
  measurements,
  placePoint,
  removeVertex as removeShapeVertex,
  reverseShape,
  shapeFromGeometry,
  shapeGeometry,
  shapeHandles,
  shapeRings,
  shapeSegments,
  translateShape,
  validateShape,
} from "./drawing-shapes";

type SessionInternals = { current?: () => boolean; editingId?: string };
const sessionInternals = new WeakMap<object, SessionInternals>();
type Opening = { featureId: string | undefined; conflict: boolean; removed?: boolean };
type DrawingFeedback =
  | { kind: "permission-check-failed" }
  | { kind: "message"; text: string };

type DrawingHost<P extends Properties> = Pick<
  Viewport<P>,
  "getFeature" | "getStyle" | "upsert" | "remove" | "acquireInteraction" | "reportCallbackError"
> & {
  on(
    event: "datachange",
    listener: (change: ViewportEvents<P>["datachange"]) => void,
  ): () => void;
};
/** Available creation tools. See [Drawing & editing](../docs/capabilities/drawing-editing.md). */
export const DRAWING_TOOLS: readonly DrawingTool[] = [
  "line",
  "polygon",
  "rectangle",
  "circle",
  "arrow",
];

/** Create a renderer-independent drawing session. See [Headless drawing session](../docs/capabilities/headless-drawing-session.md). */
export function createDrawingSession<P extends Properties>(
  host: DrawingHost<P>,
  options: DrawingOptions<P>,
) {
  const inputState: SessionInternals = {};
  let draft: DrawingDraft<P> | undefined;
  let past: DrawingDraft<P>[] = [],
    future: DrawingDraft<P>[] = [];
  let conflict = false,
    pending = false,
    disposed = false,
    applying = false;
  let feedback: DrawingFeedback | undefined, release: (() => void) | undefined;
  let opening: Opening | undefined;
  let submission: {
    controller: AbortController;
    kind: DrawingChange<P>["kind"];
  } | undefined;
  const permissionFailures = new Set<DrawingChange<P>["kind"]>();
  const permissionResults = new Map<DrawingChange<P>["kind"], boolean>();
  let lastPermissionReport = -Infinity;
  let checkingPermission: DrawingDraft<P> | undefined;
  let refreshAfterPermission = false;
  let refreshingPermission = false;
  let revision = 0;
  const permissionFailureMessage = "Editing permission could not be checked. Your draft is preserved.";
  let initialStyle: DrawingStyle | undefined;
  let snapshot: DrawingState<P> | undefined;
  let gesture: DrawingDraft<P> | undefined;
  let gestureCancelled = false;
  let cursor: DrawingPosition | undefined;
  const listeners = new Set<() => void>();
  const previewListeners = new Set<() => void>();
  function emit(callbacks: Set<() => void>, operation: string) {
    for (const callback of callbacks) {
      try {
        callback();
      } catch (cause) {
        host.reportCallbackError(cause, operation);
      }
    }
  }
  const tools = [...(options.tools ?? DRAWING_TOOLS)];
  const styleFields =
    options.styleFields ??
    (Object.keys(DEFAULT_DRAWING_STYLE) as (keyof DrawingStyle)[]);
  function reportPermissionError(cause: unknown, featureId: string) {
    if (disposed) return;
    const now = Date.now();
    if (now - lastPermissionReport < 10_000) return;
    lastPermissionReport = now;
    host.reportCallbackError(cause, "drawing.canEdit", featureId);
  }
  function allowed(
    operation: DrawingChange<P>["kind"] = draft?.before ? "update" : "create",
  ) {
    const current = draft, checkedRevision = revision;
    if (!current || disposed) return false;
    if (!current.before && !current.placed) return true;
    // A diagnostic observer can read or refresh the session synchronously.
    // Reuse the last result for nested checks, or block an unchecked operation.
    // Defer explicit refresh until this check ends.
    if (checkingPermission === current) return permissionResults.get(operation) ?? false;
    let notifyFailure = false;
    checkingPermission = current;
    try {
      const permitted = options.canEdit?.(
        cloneSnapshot(current.before ?? { ...current.feature, geometry: shapeGeometry(current.shape) }),
        operation,
      ) ?? true;
      if (disposed || draft !== current || revision !== checkedRevision) return false;
      permissionResults.set(operation, permitted);
      notifyFailure = permissionFailures.delete(operation);
      // Nested observer reads may have cached a provisional denial.
      snapshot = undefined;
      return permitted;
    } catch (cause) {
      if (disposed) return false;
      if (draft !== current || revision !== checkedRevision) {
        // Report the callback that failed, without marking its replacement draft.
        reportPermissionError(cause, current.feature.id);
        return false;
      }
      notifyFailure = !permissionFailures.has(operation);
      permissionResults.set(operation, false);
      permissionFailures.add(operation);
      snapshot = undefined;
      if (submission?.kind === operation) {
        feedback = { kind: "permission-check-failed" };
        submission.controller.abort();
      }
      if (gesture) {
        if (!sameDraft(gesture, current)) {
          pushPast(gesture);
          future = [];
        }
        gesture = undefined;
        gestureCancelled = true;
      }
      reportPermissionError(cause, current.feature.id);
      return false;
    } finally {
      if (checkingPermission === current) checkingPermission = undefined;
      if (refreshAfterPermission) {
        refreshAfterPermission = false;
        refreshingPermission = true;
        try {
          refreshPermissions();
          // Complete one deferred refresh. Its observer reads must not schedule
          // another refresh or leave a provisional snapshot behind.
          getState();
        } finally {
          refreshingPermission = false;
        }
      }
      // Publish after the observer guard ends. A delete failure must not cache
      // a provisional denial of an independently permitted update operation.
      if (notifyFailure && !disposed && draft === current && revision === checkedRevision) notify();
    }
  }

  function hasPermissionFailureFeedback() {
    return feedback?.kind === "permission-check-failed";
  }
  function phase(editable: boolean): DrawingState<P>["phase"] {
    return !draft
      ? "idle"
      : pending
        ? "pending"
        : conflict
          ? "conflict"
          : !editable
            ? "forbidden"
            : feedback?.kind === "permission-check-failed" || feedback?.text || permissionFailures.size
              ? "rejected"
              : "editing";
  }
  function getState(): DrawingState<P> {
    if (snapshot) return cloneSnapshot(snapshot);
    const current = draft, checkedRevision = revision;
    const editable = allowed();
    // Observers may already have computed the replacement or refreshed state.
    if (snapshot) return cloneSnapshot(snapshot);
    if (draft !== current || revision !== checkedRevision) return getState();
    const currentPhase = phase(editable);
    const operation = draft?.before ? "update" : "create";
    snapshot = {
      phase: currentPhase,
      draft,
      message:
        currentPhase === "conflict"
          ? "This feature changed. Discard or restart with the latest feature."
          : currentPhase === "forbidden"
            ? permissionFailures.has(operation) ? permissionFailureMessage : "Editing permission removed. Your draft is preserved."
            : permissionFailures.size || feedback?.kind === "permission-check-failed"
              ? permissionFailureMessage : feedback?.text,
      validation: draft
        ? !draft.before && !draft.placed
          ? "Click the map to place the drawing."
          : (validateShape(draft.shape) ?? validateDrawingStyle(draft.style))
        : undefined,
      canUndo: !pending && !conflict && editable && past.length > 0,
      canRedo: !pending && !conflict && editable && future.length > 0,
      measurements: draft ? measurements(draft.shape) : { length: 0 },
    };
    return cloneSnapshot(snapshot);
  }
  function getPreview(): DrawingShape | undefined {
    const state = getState();
    if (!state.draft) return;
    const candidate = { ...state.draft, shape: structuredClone(state.draft.shape) };
    if (
      candidate.placing && cursor &&
      ["editing", "rejected"].includes(state.phase) &&
      ("vertices" in candidate.shape || candidate.placed)
    ) {
      const placed = placePoint(candidate.shape, candidate.placed, cursor, candidate.placingRing);
      if (placed) {
        candidate.shape = placed.shape;
        candidate.placing = placed.placing;
        candidate.placed++;
      }
    }
    if (!candidate.placed || ("vertices" in candidate.shape && !candidate.shape.vertices.length))
      return;
    return candidate.shape;
  }
  function getMeasurements() {
    const shape = getPreview();
    return shape ? measurements(shape) : { length: 0 };
  }
  function setCursor(position: DrawingPosition | undefined) {
    if (disposed) return;
    // This owner also clears the cursor on draft changes, so it owns deduplication.
    if (position?.[0] === cursor?.[0] && position?.[1] === cursor?.[1]) return;
    cursor = position && [...position];
    emit(previewListeners, "drawing.onPreview");
  }
  function notify() {
    revision++;
    cursor = undefined;
    snapshot = undefined;
    emit(listeners, "drawing.onChange");
    emit(previewListeners, "drawing.onPreview");
  }

  function sameDraft(a: DrawingDraft<P>, b: DrawingDraft<P>) {
    return a.placed === b.placed && a.placing === b.placing && a.placingRing === b.placingRing &&
      JSON.stringify(a.shape) === JSON.stringify(b.shape) &&
      JSON.stringify(a.style) === JSON.stringify(b.style);
  }
  function pushPast(previous: DrawingDraft<P>) {
    past.push(previous);
    if (past.length > 100) past.shift();
  }
  function requireDraft(operation?: DrawingChange<P>["kind"]) {
    if (disposed) throw new Error("Drawing session has been destroyed.");
    const current = draft, checkedRevision = revision;
    if (!current || pending || conflict || !allowed(operation) ||
      disposed || draft !== current || revision !== checkedRevision || pending || conflict)
      throw new Error("This draft cannot be edited now.");
    const input = inputState.current;
    inputState.current = undefined;
    // Screen ownership is separate from permission. Consume it at admission,
    // before mutation, so publishing this edit can read current permissions.
    if (input && !input()) throw new Error("This drawing input is no longer current.");
    return current;
  }
  function change(update: (current: DrawingDraft<P>) => void) {
    const current = requireDraft();
    if (gestureCancelled) return;
    const before = cloneSnapshot(current);
    update(current);
    if (sameDraft(before, current)) return;
    if (!gesture) pushPast(before);
    future = [];
    feedback = undefined;
    notify();
  }
  function beginOpening(featureId?: string): Opening {
    if (disposed) throw new Error("Drawing session has been destroyed.");
    if (draft) throw new Error("Finish or cancel the current drawing first.");
    const active = { featureId, conflict: false };
    opening = active;
    return active;
  }
  function open(active: Opening, next: DrawingDraft<P>) {
    if (disposed || opening !== active) return;
    let owned: (() => void) | undefined;
    try {
      owned = host.acquireInteraction("drawing");
      if (disposed || opening !== active) return;
      if (!next.before) {
        const collision = host.getFeature(next.feature.id);
        if (disposed || opening !== active) return;
        if (active.conflict || collision)
          throw new Error("A new drawing needs an unused feature ID.");
      }
      opening = undefined;
      release = owned;
      owned = undefined;
      draft = next;
      inputState.editingId = active.removed ? undefined : next.before?.id;
      permissionFailures.clear();
      permissionResults.clear();
      initialStyle = structuredClone(next.style);
      past = [];
      future = [];
      conflict = active.conflict;
      feedback = undefined;
      notify();
    } finally {
      if (owned) {
        if (opening === active) opening = undefined;
        owned();
      }
    }
  }
  function cancel() {
    if (pending)
      throw new Error("Wait for the application to decide before cancelling.");
    opening = undefined;
    const owned = release;
    release = undefined;
    draft = undefined;
    inputState.editingId = undefined;
    permissionFailures.clear();
    permissionResults.clear();
    refreshAfterPermission = false;
    initialStyle = undefined;
    past = [];
    future = [];
    gesture = undefined;
    gestureCancelled = false;
    conflict = false;
    feedback = undefined;
    owned?.();
    notify();
  }
  function start(tool: DrawingTool) {
    if (!tools.includes(tool))
      throw new Error("This drawing tool is not enabled.");
    const active = beginOpening();
    try {
      const { id, properties } = options.createFeature();
      if (disposed || opening !== active) return;
      const feature: MapFeature<P> = cloneSnapshot({
        type: "Feature", id, properties,
        geometry: { type: "Point", coordinates: [0, 0] },
      });
      if (disposed || opening !== active) return;
      validateFeature(feature);
      active.featureId = feature.id;
      const collision = host.getFeature(feature.id);
      if (disposed || opening !== active) return;
      if (collision) throw new Error("A new drawing needs an unused feature ID.");
      const shape = emptyShape(tool);
      const style = { ...DEFAULT_DRAWING_STYLE, ...options.defaults };
      const error = validateDrawingStyle(style);
      if (error) throw new Error(error);
      open(active, { feature, shape, style, placing: true, placed: 0 });
    } finally {
      if (opening === active) opening = undefined;
    }
  }
  function edit(id: string) {
    const active = beginOpening(id);
    try {
      const before = host.getFeature(id);
      if (disposed || opening !== active) return;
      if (!before) throw new Error("Feature no longer exists.");
      if (before.entity)
        throw new Error("Entity geometry uses the entity editor.");
      const shape = before.drawing?.shape ?? shapeFromGeometry(before.geometry);
      const defaults = { ...DEFAULT_DRAWING_STYLE, ...options.defaults };
      if (disposed || opening !== active) return;
      const rendered = host.getStyle(before);
      if (disposed || opening !== active) return;
      const style = before.drawing?.style ?? {
        color: rendered.color ?? defaults.color,
        fillColor: rendered.fillColor ?? rendered.color ?? defaults.fillColor,
        lineWidth: rendered.lineWidth ?? defaults.lineWidth,
        fillOpacity: rendered.fillOpacity ?? defaults.fillOpacity,
        dashed: rendered.dashed ?? defaults.dashed,
        label: rendered.label ?? defaults.label,
      };
      open(active, {
        feature: before,
        before: cloneSnapshot(before),
        shape: structuredClone(shape),
        style: structuredClone(style),
        placing: false,
        placed: 2,
      });
    } finally {
      if (opening === active) opening = undefined;
    }
  }
  function addPoint(p: DrawingPosition) {
    if (!draft?.placing) return;
    change((current) => {
      const placed = placePoint(current.shape, current.placed, p, current.placingRing);
      if (!placed) return;
      current.shape = placed.shape;
      current.placing = placed.placing;
      current.placed++;
    });
  }
  function setShape(shape: DrawingShape) {
    change((current) => {
      if (shape.kind !== current.shape.kind)
        throw new Error("Changing shape kind is not supported.");
      current.shape = structuredClone(shape);
    });
  }
  function setStyle(style: Partial<DrawingStyle>) {
    change((current) => {
      for (const key of Object.keys(style))
        if (!styleFields.includes(key as keyof DrawingStyle))
          throw new Error(
            "This appearance field is controlled by the consumer.",
          );
      const next = { ...current.style, ...style };
      const error = validateDrawingStyle(next);
      if (error) throw new Error(error);
      current.style = next;
    });
  }
  function invalidDrawingInput(message: string, operation: string): never {
    throw new RidgelineError("INVALID_CONFIGURATION", message, { operation, recoverable: true, featureId: draft?.feature.id });
  }
  function moveVertex(index: number, p: DrawingPosition, ring = 0) {
    change((current) => {
      const rings = shapeRings(current.shape);
      if (!Number.isInteger(ring) || ring < 0 || !rings[ring]) invalidDrawingInput("Unknown polygon ring.", "drawing.moveVertex");
      if (!Number.isInteger(index) || index < 0 || (current.shape.kind === "polygon" && index >= rings[ring]!.length))
        invalidDrawingInput("Unknown vertex.", "drawing.moveVertex");
      const offset = current.shape.kind === "polygon" ? rings.slice(0, ring).reduce((sum, points) => sum + points.length, 0) : 0;
      const handle = shapeHandles(current.shape)[offset + index];
      if (!handle) invalidDrawingInput("Unknown vertex.", "drawing.moveVertex");
      current.shape = handle.move(p);
    });
  }
  function insertVertex(after: number, p: DrawingPosition, ring = 0) {
    change((current) => {
      current.shape = insertShapeVertex(current.shape, after, p, ring);
    });
  }
  function removeVertex(index: number, ring = 0) {
    change((current) => {
      current.shape = removeShapeVertex(current.shape, index, ring);
    });
  }
  function startHole() {
    change((current) => {
      if (current.shape.kind !== "polygon") invalidDrawingInput("Only polygons can have holes.", "drawing.startHole");
      if (current.placingRing) invalidDrawingInput("Finish the current hole first.", "drawing.startHole");
      const error = validateShape(current.shape);
      if (error) invalidDrawingInput(error, "drawing.startHole");
      const holes = [...(current.shape.holes ?? []), []];
      current.shape = { ...current.shape, holes };
      current.placingRing = holes.length;
      current.placing = true;
    });
  }
  function finishRing() {
    change((current) => {
      if (current.shape.kind !== "polygon") invalidDrawingInput("Only polygons have rings.", "drawing.finishRing");
      const ring = shapeRings(current.shape)[current.placingRing ?? 0];
      if (!ring || ring.length < 3) invalidDrawingInput("A ring needs at least three vertices.", "drawing.finishRing");
      // End placement independently of acceptance. An invalid closed ring stays
      // visible, editable and undoable; finish() still prevents its submission.
      current.placing = false;
      delete current.placingRing;
    });
  }
  function removeHole(ring: number) {
    change((current) => {
      if (current.shape.kind !== "polygon" || !Number.isInteger(ring) || ring < 1 || !current.shape.holes?.[ring - 1])
        invalidDrawingInput("Unknown polygon hole.", "drawing.removeHole");
      current.shape = { ...current.shape, holes: current.shape.holes.filter((_, i) => i !== ring - 1) };
      if (current.placingRing === ring) {
        current.placing = false;
        delete current.placingRing;
      } else if (current.placingRing && current.placingRing > ring) current.placingRing--;
    });
  }
  function getSegments(): DrawingSegment[] {
    return draft ? shapeSegments(draft.shape) : [];
  }
  function setSegment(address: Pick<DrawingSegment, "ring" | "index">, values: { length?: number; bearing?: number }) {
    const target = { ...address }, numeric = { ...values };
    if ((numeric.length !== undefined && (!Number.isFinite(numeric.length) || numeric.length <= 0 || numeric.length >= Math.PI * 6_371_008.8)) ||
      (numeric.bearing !== undefined && !Number.isFinite(numeric.bearing)))
      invalidDrawingInput("Enter a positive segment distance below half the Earth and a finite bearing.", "drawing.setSegment");
    change((current) => {
      const segment = shapeSegments(current.shape).find(item => item.ring === target.ring && item.index === target.index);
      if (!segment || !("vertices" in current.shape)) invalidDrawingInput("Unknown drawing segment.", "drawing.setSegment");
      const vertices = shapeRings(current.shape)[segment.ring]!;
      const next = (segment.index + 1) % vertices.length;
      const offset = current.shape.kind === "polygon"
        ? shapeRings(current.shape).slice(0, segment.ring).reduce((sum, ring) => sum + ring.length, 0) : 0;
      const handle = shapeHandles(current.shape)[offset + next]!;
      current.shape = handle.move(destination(segment.start, numeric.length ?? segment.length, numeric.bearing ?? segment.bearing));
    });
  }
  function translate(from: DrawingPosition, to: DrawingPosition) {
    change((current) => {
      current.shape = translateShape(current.shape, from, to);
    });
  }
  function reverse() {
    change((current) => {
      current.shape = reverseShape(current.shape);
    });
  }
  function undo() {
    requireDraft();
    if (gesture) {
      if (!sameDraft(gesture, draft!)) {
        future.push(cloneSnapshot(draft!));
        draft = gesture;
      }
      gesture = undefined;
      gestureCancelled = true;
      feedback = undefined;
      notify();
      return;
    }
    const hadCursor = cursor !== undefined;
    cursor = undefined;
    const next = past.pop();
    if (next) {
      future.push(cloneSnapshot(draft!));
      draft = next;
      feedback = undefined;
      notify();
    } else if (hadCursor) emit(previewListeners, "drawing.onPreview");
  }
  function redo() {
    requireDraft();
    const hadCursor = cursor !== undefined;
    cursor = undefined;
    const next = future.pop();
    if (next) {
      pushPast(cloneSnapshot(draft!));
      draft = next;
      feedback = undefined;
      notify();
    } else if (hadCursor) emit(previewListeners, "drawing.onPreview");
  }
  function beginGesture() {
    requireDraft();
    gesture = cloneSnapshot(draft);
    gestureCancelled = false;
  }
  function endGesture() {
    if (gesture && draft && !sameDraft(gesture, draft)) {
      pushPast(gesture);
      future = [];
    }
    gesture = undefined;
    gestureCancelled = false;
    notify();
  }
  async function submit(remove = false) {
    const current = requireDraft(remove ? "delete" : undefined);
    const { shape, style } = current;
    if (remove && !current.before)
      throw new Error("Cancel an unsaved drawing instead.");
    const error = remove
      ? undefined
      : !current.before && !current.placed
        ? "Click the map to place the drawing."
        : (validateShape(current.shape) ?? validateDrawingStyle(current.style));
    if (error) {
      feedback = { kind: "message", text: error };
      notify();
      return false;
    }
    const after: MapFeature<P> = {
      ...cloneSnapshot(current.feature),
      geometry: shapeGeometry(current.shape),
    };
    delete after.bbox;
    if (
      !current.before || current.before.drawing ||
      JSON.stringify(current.style) !== JSON.stringify(initialStyle)
    )
      after.drawing = {
        version: 1,
        shape: structuredClone(current.shape),
        style: structuredClone(current.style),
      };
    const request: DrawingChange<P> = {
      kind: remove ? "delete" : current.before ? "update" : "create",
      before: current.before && cloneSnapshot(current.before),
      after: remove ? undefined : after,
    };
    pending = true;
    feedback = undefined;
    const active = { controller: new AbortController(), kind: request.kind };
    submission = active;
    notify();
    try {
      if (disposed || submission !== active || draft !== current) return false;
      const mayStart = !conflict && !active.controller.signal.aborted && allowed(request.kind);
      if (disposed || submission !== active || draft !== current) return false;
      if (!mayStart || conflict || active.controller.signal.aborted ||
        current.shape !== shape || current.style !== style) {
        pending = false;
        feedback ??= { kind: "message", text: "Permission changed while this request was pending. Review the draft and try again." };
        notify();
        return false;
      }
      const decision = await options.submit(
        cloneSnapshot(request),
        active.controller.signal,
      );
      if (disposed || submission !== active || draft !== current) return false;
      pending = false;
      const permitted = !conflict && !active.controller.signal.aborted && allowed(request.kind);
      // Permission callbacks can end, replace, or change this draft synchronously.
      if (disposed || submission !== active || draft !== current ||
        current.shape !== shape || current.style !== style) return false;
      if (conflict || active.controller.signal.aborted || !permitted) {
        feedback ??= { kind: "message", text: "Permission changed while this request was pending. Review the draft and try again." };
        notify();
        return false;
      }
      if (!decision.accepted) {
        feedback = { kind: "message", text: decision.reason || "The application rejected this change." };
        notify();
        return false;
      }
      applying = true;
      try {
        const map = current.before && "map" in host ? host.map : undefined;
        const internals = typeof map === "object" && map !== null ? viewportAttachmentInternals.get(map) : undefined;
        const id = current.feature.id;
        if (!internals?.applyGroupedDrawing(id, remove ? undefined : after)) {
          if (remove) {
            host.remove([id]);
            if (!internals && host.getFeature(id)) throw new Error("The drawing host still contains this feature.");
          } else host.upsert([after]);
        }
      } finally {
        applying = false;
      }
      if (draft === current) cancel();
      return true;
    } catch (error) {
      if (!disposed && submission === active && draft === current) {
        pending = false;
        // An abort-aware consumer may reject because our permission check failed.
        // Keep that actionable feedback through settlement, including after repair.
        if (!active.controller.signal.aborted || !hasPermissionFailureFeedback())
          feedback = {
            kind: "message",
            text: error instanceof Error
              ? error.message
              : "The application could not accept the change.",
          };
        notify();
      }
      return false;
    } finally {
      if (submission === active) submission = undefined;
    }
  }
  const off = host.on("datachange", ({ ids, removed }) => {
    if (opening?.featureId) {
      if (removed.includes(opening.featureId)) opening.removed = true;
      if (opening.removed || ids.includes(opening.featureId)) opening.conflict = true;
    }
    if (applying) {
      if (draft && (ids.includes(draft.feature.id) || removed.includes(draft.feature.id))) {
        pending = false;
        cancel();
      }
      return;
    }
    if (
      !draft ||
      (!ids.includes(draft.feature.id) && !removed.includes(draft.feature.id))
    )
      return;
    if (removed.includes(draft.feature.id)) inputState.editingId = undefined;
    conflict = true;
    submission?.controller.abort();
    notify();
  });
  function refreshPermissions() {
    if (disposed) return;
    if (checkingPermission && checkingPermission === draft) {
      if (!refreshingPermission) refreshAfterPermission = true;
      return;
    }
    const current = draft, active = submission, checkedRevision = revision;
    if (current && active) {
      const permitted = allowed(active.kind);
      if (disposed || draft !== current || submission !== active || revision !== checkedRevision) return;
      if (!permitted) {
        feedback = permissionFailures.has(active.kind) ? { kind: "permission-check-failed" }
          : { kind: "message", text: "Permission changed while this request was pending. Review the draft and try again." };
        active.controller.abort();
      }
    }
    if (current && !active) {
      allowed();
      if (disposed || draft !== current) return;
    }
    if (!pending && !permissionFailures.size && hasPermissionFailureFeedback())
      feedback = undefined;
    notify();
  }
  function restart() {
    if (pending) throw new Error("Submission is pending.");
    const id = draft?.before?.id;
    if (!id || !host.getFeature(id))
      throw new Error(
        "The source feature no longer exists. Discard the draft.",
      );
    cancel();
    edit(id);
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    inputState.current = undefined;
    sessionInternals.delete(session);
    submission?.controller.abort();
    pending = false;
    cancel();
    off();
    listeners.clear();
    previewListeners.clear();
  }
  const session = {
    getState,
    getPreview,
    getMeasurements,
    setCursor,
    start,
    edit,
    cancel,
    restart,
    addPoint,
    setShape,
    setStyle,
    moveVertex,
    insertVertex,
    removeVertex,
    startHole,
    finishRing,
    removeHole,
    getSegments,
    setSegment,
    translate,
    reverse,
    undo,
    redo,
    beginGesture,
    endGesture,
    finish: () => submit(),
    delete: () => submit(true),
    refreshPermissions,
    destroy,
    tools,
    styleFields,
    canDelete: () => !disposed && !pending && !conflict && Boolean(draft?.before) && allowed("delete"),
    onChange: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onPreview: (listener: () => void) => {
      previewListeners.add(listener);
      return () => previewListeners.delete(listener);
    },
  };
  sessionInternals.set(session, inputState);
  return session;
}
export type DrawingSession<P extends Properties = Properties> = ReturnType<
  typeof createDrawingSession<P>
>;

export function getDrawingEditingId<P extends Properties>(session: DrawingSession<P>): string | null {
  return sessionInternals.get(session)?.editingId ?? null;
}

/** The map attachment supplies screen ownership without changing public permission policy. */
export function applyDrawingInput<P extends Properties>(
  session: DrawingSession<P>, current: () => boolean, update: () => void,
): boolean {
  const state = sessionInternals.get(session);
  if (!state || !current()) return false;
  const previous = state.current;
  state.current = current;
  try {
    update();
    return true;
  } finally {
    state.current = previous;
  }
}
