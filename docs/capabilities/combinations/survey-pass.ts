import type { Viewport } from 'ridgeline-map';

function registerSurveyIcon(viewport: Viewport) {
  if (viewport.getIcon('survey-aircraft')) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const plane = new Path2D('M32 3 Q35 3 36 11 L37 25 L58 36 L58 42 L36 36 L35 49 L44 55 L44 59 L32 56 L20 59 L20 55 L29 49 L28 36 L6 42 L6 36 L27 25 L28 11 Q29 3 32 3 Z');
  pen.lineWidth = 4;
  pen.lineJoin = 'round';
  pen.strokeStyle = '#ffffff';
  pen.stroke(plane);
  pen.fillStyle = '#153f4c';
  pen.fill(plane);
  viewport.registerIcon('survey-aircraft', { image: pen.getImageData(0, 0, 64, 64), pixelRatio: 2 });
}

export function mountSurvey(viewport: Viewport, signal: AbortSignal) {
  registerSurveyIcon(viewport);
  const flight = viewport.addGroup('survey-flight', {
    style: feature => ({
      icon: 'survey-aircraft', iconRotation: feature.entity?.heading,
      iconRotationAlignment: 'map', circleVisible: false,
    }),
  });
  let step = 0;
  let timer: number | undefined;
  function publish() {
    const angle = step * Math.PI / 60;
    const center = [0.011 + 0.003 * Math.sin(angle), 0.011 + 0.003 * Math.cos(angle)];
    flight.upsert([{
      type: 'Feature', id: 'survey-plane', properties: { name: 'Survey aircraft' },
      geometry: { type: 'Point', coordinates: center },
      entity: {
        altitude: { meters: 185, reference: 'ground' }, heading: (90 + step * 3) % 360,
        attachments: [{ id: 'survey-camera', type: 'camera', bearing: 0, elevation: -90,
          fovX: 65, fovY: 50, range: 350, terrainVisibility: true,
          color: '#007c80', fillOpacity: 0.65, blockedColor: '#ba541a', blockedOpacity: 0.7,
          outline: true, wireframe: true, volumeOpacity: 0.08 }],
      },
    }]);
  }
  publish();
  signal.addEventListener('abort', () => { window.clearInterval(timer); flight.destroy(); }, { once: true });
  return function setPlaying(playing: boolean) {
    window.clearInterval(timer);
    if (playing) timer = window.setInterval(() => { step = (step + 1) % 120; publish(); }, 250);
  };
}
