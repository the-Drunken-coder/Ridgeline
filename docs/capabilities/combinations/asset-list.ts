import { attachInteractions, type Viewport } from 'ridgeline-map';

export function bindAssetList(viewport: Viewport, group: string, list: HTMLElement, signal: AbortSignal) {
  const rows = new Map<string, HTMLButtonElement>();
  const empty = document.createElement('span');
  empty.textContent = 'No field teams in view';
  list.append(empty);
  let hovered: string | undefined;

  function highlight() {
    const selected = viewport.getSelection();
    for (const [id, row] of rows) {
      row.setAttribute('aria-pressed', String(selected.includes(id)));
      row.dataset.hovered = String(hovered === id);
    }
  }

  function update(ids: string[]) {
    const visible = ids.filter(id => viewport.getGroupName(id) === group);
    for (const [id, row] of rows) {
      if (visible.includes(id)) continue;
      row.remove();
      rows.delete(id);
    }
    for (const id of visible) {
      if (rows.has(id)) continue;
      const feature = viewport.getFeature(id);
      if (!feature || feature.geometry.type !== 'Point') continue;
      const row = document.createElement('button');
      row.type = 'button';
      row.textContent = viewport.getName(feature);
      row.onclick = () => {
        const unit = viewport.getFeature(id);
        if (unit?.geometry.type !== 'Point') return;
        const [lng, lat] = unit.geometry.coordinates;
        viewport.setSelection([id]);
        viewport.setCamera({ center: [lng!, lat!], zoom: 16 }, { duration: 650 });
      };
      rows.set(id, row);
      list.append(row);
    }
    empty.hidden = rows.size > 0;
    highlight();
  }

  const interactions = attachInteractions(viewport, { hover: false });
  viewport.map.getCanvas().addEventListener('mouseleave', () => { hovered = undefined; highlight(); }, { signal });
  const listeners = [
    viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids)),
    viewport.on('visiblechange', ({ ids }) => update(ids)),
    viewport.on('selectionchange', highlight),
    viewport.on('hover', ({ features }) => { hovered = features[0]?.id; highlight(); }),
  ];
  update(viewport.getVisibleFeatures());
  signal.addEventListener('abort', () => {
    interactions.destroy();
    for (const off of listeners) off();
    for (const row of rows.values()) row.remove();
    empty.remove();
  }, { once: true });
}
