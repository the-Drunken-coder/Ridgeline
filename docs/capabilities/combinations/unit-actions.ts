import { attachInteractions, type Viewport } from 'ridgeline-map';

export function bindUnitActions(viewport: Viewport, checkIn: (ids: string[]) => void, signal: AbortSignal) {
  const { featureDoubleClickZoom } = viewport.getConfiguration();
  viewport.configure({ featureDoubleClickZoom: false });
  const accept = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
  const focus = viewport.on('doubleclick', ({ features }) => {
    const unit = features[0];
    if (unit?.geometry.type !== 'Point') return;
    const [lng, lat] = unit.geometry.coordinates;
    viewport.setCamera({ center: [lng!, lat!] });
  });
  const actions = attachInteractions(viewport, {
    additiveSelection: true,
    contextMenu: ({ features }) => {
      const unit = features[0];
      if (!unit) return null;
      if (!viewport.getSelection().includes(unit.id)) viewport.setSelection([unit.id]);
      return { items: [{
        label: 'Check in selected teams',
        onSelect: () => checkIn(viewport.getSelection()),
      }] };
    },
  });
  signal.addEventListener('abort', () => {
    actions.destroy();
    focus();
    accept();
    viewport.configure({ featureDoubleClickZoom });
  }, { once: true });
}
