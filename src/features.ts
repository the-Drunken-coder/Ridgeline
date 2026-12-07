import type { Position } from 'geojson';
import { RidgelineError } from './errors';
import type { FeatureGroupOptions, MapFeature, Properties } from './types';
import { validateDrawingStyle } from './drawing-geometry';
import { shapeGeometry, validateShape } from './drawing-shapes';
import { validateEntity } from './entity-geometry';
import { cloneSnapshot } from './snapshot';

// Allow storage rounding within about a centimetre while retaining shape and topology checks.
function sameGeometry(a: MapFeature['geometry'], b: MapFeature['geometry']) {
  const point = (x: Position, y: Position) => x.length === y.length
    && x.every((value, i) => Number.isFinite(value) && Number.isFinite(y[i]) && Math.abs(value - y[i]!) <= 1e-7);
  const line = (x: Position[], y: Position[]) => x.length === y.length && x.every((p, i) => point(p, y[i]!));
  if (a.type === 'Point' && b.type === 'Point') return point(a.coordinates, b.coordinates);
  if (a.type === 'LineString' && b.type === 'LineString') return line(a.coordinates, b.coordinates);
  return a.type === 'Polygon' && b.type === 'Polygon'
    && a.coordinates.length === b.coordinates.length
    && a.coordinates.every((ring, i) => line(ring, b.coordinates[i]!));
}

function positionValid(position: Position) {
  const [lng, lat] = position;
  return position.length === 2 && typeof lng === 'number' && typeof lat === 'number'
    && Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;
}

export function validateFeature<P extends Properties>(feature: MapFeature<P>) {
  const fail = (message: string): never => {
    throw new RidgelineError('INVALID_FEATURE', message, { operation: 'upsert', recoverable: true, featureId: feature.id });
  };
  if (feature.type !== 'Feature' || typeof feature.id !== 'string' || !feature.id.trim()) fail('Every feature needs a nonempty stable string ID.');
  if (!feature.properties || typeof feature.properties !== 'object' || Array.isArray(feature.properties)) fail('Feature properties must be an object.');
  const geometry = feature.geometry;
  if (!geometry) return fail('A feature needs Point, LineString, or Polygon geometry.');
  if (feature.drawing) {
    if (feature.entity) fail('Drawings must be ground features without entity data.');
    if (feature.drawing.version !== 1) fail('Unsupported drawing version.');
    const error = validateShape(feature.drawing.shape) ?? validateDrawingStyle(feature.drawing.style);
    if (error) fail(error);
    if (!sameGeometry(shapeGeometry(feature.drawing.shape), geometry)) fail('Drawing geometry must match its shape definition.');
  }
  if (feature.entity) {
    if (geometry.type !== 'Point') fail('Only point features can carry entity data.');
    validateEntity(feature.entity, fail);
  }
  switch (geometry.type) {
    case 'Point':
      if (!positionValid(geometry.coordinates)) fail('Coordinates must be [longitude, latitude] within geographic bounds.');
      break;
    case 'LineString':
      if (geometry.coordinates.length < 2 || !geometry.coordinates.every(positionValid)) fail('A line needs at least two valid 2D positions.');
      break;
    case 'Polygon':
      if (!geometry.coordinates.length || !geometry.coordinates.every(ring => {
        const first = ring[0], last = ring.at(-1);
        return ring.length >= 4 && ring.every(positionValid) && first?.[0] === last?.[0] && first?.[1] === last?.[1];
      })) fail('Polygon rings must contain at least four valid positions and close on their first position.');
      break;
    default: fail('Only Point, LineString, and Polygon are supported.');
  }
}

export type StoredGroup<P extends Properties> = {
  name: string;
  options: FeatureGroupOptions<P>;
  ids: Set<string>;
};

function isIndependentPlainData(values: Iterable<unknown>): boolean {
  const seen = new WeakSet<object>();
  function visit(value: unknown): boolean {
    if (!value || typeof value !== 'object') return true;
    const prototype = Object.getPrototypeOf(value);
    if ((prototype !== Object.prototype && prototype !== Array.prototype) || seen.has(value)) return false;
    seen.add(value);
    return Object.keys(value).every(key => visit(Reflect.get(value, key)));
  }
  for (const value of values) {
    if (!visit(value)) return false;
  }
  return true;
}

function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return false;
  const keys = Object.keys(a);
  const other = Object.keys(b);
  return keys.length === other.length && keys.every((key, i) => key === other[i]
    && sameData(Reflect.get(a, key), Reflect.get(b, key)));
}

/** Own snapshots so later consumer mutations cannot silently change the viewport. */
export class FeatureStore<P extends Properties> {
  private readonly features = new Map<string, MapFeature<P>>();
  private groups?: { byName: Map<string, StoredGroup<P>>; byId: Map<string, StoredGroup<P>> };

  addGroup(name: string, options: FeatureGroupOptions<P>): StoredGroup<P> {
    const groups = this.groups ??= { byName: new Map(), byId: new Map() };
    if (groups.byName.has(name))
      throw new RidgelineError('INVALID_CONFIGURATION', `Feature group "${name}" already exists.`, { operation: 'addGroup', recoverable: true });
    const group = { name, options, ids: new Set<string>() };
    groups.byName.set(name, group);
    return group;
  }

  group(id: string) { return this.groups?.byId.get(id); }
  hasGroup(group: StoredGroup<P>) { return this.groups?.byName.get(group.name) === group; }

  assertGroup(group: StoredGroup<P>, operation: string) {
    if (!this.hasGroup(group))
      throw new RidgelineError('DESTROYED', `Feature group "${group.name}" has been destroyed.`, { operation, recoverable: false });
  }

  private batch(features: readonly MapFeature<P>[], validate?: (feature: MapFeature<P>) => void) {
    const batch = new Map<string, MapFeature<P>>();
    for (const feature of cloneSnapshot(features)) {
      validateFeature(feature);
      validate?.(feature);
      batch.set(feature.id, feature);
    }
    return batch;
  }

  private checkOwnership(batch: ReadonlyMap<string, MapFeature<P>>, operation: string, group?: StoredGroup<P>) {
    if (!this.groups) return;
    if (group) this.assertGroup(group, operation);
    for (const id of batch.keys()) {
      if (this.features.has(id) && this.group(id) !== group)
        throw new RidgelineError('INVALID_FEATURE', `Feature "${id}" already belongs to another group.`,
          { operation, featureId: id, recoverable: true });
    }
  }

  private write(batch: ReadonlyMap<string, MapFeature<P>>, group?: StoredGroup<P>) {
    for (const [id, feature] of batch) this.features.set(id, feature);
    if (!group) return;
    const membership = this.groups?.byId;
    for (const id of batch.keys()) {
      membership?.set(id, group);
      group.ids.add(id);
    }
  }

  upsert(features: readonly MapFeature<P>[], validate?: (feature: MapFeature<P>) => void, group?: StoredGroup<P>) {
    const batch = this.batch(features, validate);
    this.checkOwnership(batch, group ? 'group.upsert' : 'upsert', group);
    this.write(batch, group);
    return [...batch.values()];
  }

  set(group: StoredGroup<P>, features: readonly MapFeature<P>[], validate?: (feature: MapFeature<P>) => void) {
    const batch = this.batch(features, validate);
    this.checkOwnership(batch, 'group.set', group);
    const previousIds = [...group.ids];
    const removedIds = previousIds.filter(id => !batch.has(id));
    // Reusing one snapshot from a shared graph could break aliases across IDs.
    if (batch.size && previousIds.length && isIndependentPlainData(batch.values())
      && isIndependentPlainData(previousIds.map(id => this.features.get(id)))) {
      for (const [id, feature] of batch) {
        if (sameData(this.features.get(id), feature)) batch.delete(id);
      }
    }
    const removed = this.remove(removedIds, group);
    this.write(batch, group);
    return { changed: [...batch.values()], removed };
  }

  remove(ids: Iterable<string>, group?: StoredGroup<P>) {
    const membership = this.groups?.byId;
    if (!membership) return [...new Set(ids)].filter(id => this.features.delete(id));
    const unique = new Set(ids);
    if (group) this.assertGroup(group, 'group.remove');
    return [...unique].filter(id => {
      if (membership.get(id) !== group || !this.features.delete(id)) return false;
      membership.delete(id);
      group?.ids.delete(id);
      return true;
    });
  }

  clear(group?: StoredGroup<P>) { return this.remove(group?.ids ?? this.features.keys(), group); }

  destroyGroup(group: StoredGroup<P>) {
    const removed = this.clear(group);
    this.groups?.byName.delete(group.name);
    return removed;
  }

  dispose() {
    this.features.clear();
    const groups = this.groups;
    if (!groups) return;
    for (const group of groups.byName.values()) group.ids.clear();
    groups.byName.clear();
    groups.byId.clear();
  }

  get(id: string) { const feature = this.features.get(id); return feature && cloneSnapshot(feature); }
  all(group?: StoredGroup<P>) {
    if (!group) return cloneSnapshot([...this.features.values()]);
    return cloneSnapshot([...group.ids].flatMap(id => {
      const feature = this.features.get(id);
      return feature ? [feature] : [];
    }));
  }
  ids() { return [...this.features.keys()]; }
  has(id: string) { return this.features.has(id); }
}
