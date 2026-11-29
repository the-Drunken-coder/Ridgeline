import { LngLat, type Map as MapLibreMap } from 'maplibre-gl';

function menuOffset(anchor: number, size: number, extent: number) {
  const gap = 8;
  const after = anchor + gap;
  const before = anchor - gap - size;
  if (after + size <= extent) return after;
  return Math.max(0, Math.min(before, extent - size));
}

export function mountGeographicContextMenu(
  map: MapLibreMap,
  root: HTMLElement,
  menu: HTMLElement,
  coordinate: { lng: number; lat: number },
) {
  const location = new LngLat(coordinate.lng, coordinate.lat);
  const marker = document.createElement('span');
  marker.className = 'rl-context-anchor';
  marker.setAttribute('aria-hidden', 'true');
  root.append(marker);
  menu.classList.add('rl-context-geographic');
  let previousCenter = map.getCenter().lng;

  function update() {
    // Keep the clicked world copy when MapLibre wraps the camera across the date line.
    const center = map.getCenter().lng;
    if (map.getRenderWorldCopies()) location.lng += 360 * Math.round((center - previousCenter) / 360);
    previousCenter = center;
    const { x, y } = map.project(location);
    const width = root.clientWidth, height = root.clientHeight;
    if (!(width && height && x >= 0 && x <= width && y >= 0 && y <= height)) return false;
    // A point on the far side of the globe can project inside the viewport.
    if (map._camera.transform.isLocationOccluded(location)) return false;
    const left = menuOffset(x, menu.offsetWidth, width);
    const top = menuOffset(y, menu.offsetHeight, height);
    marker.style.left = `${x}px`;
    marker.style.top = `${y}px`;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    return true;
  }

  return { update, destroy: () => marker.remove() };
}
