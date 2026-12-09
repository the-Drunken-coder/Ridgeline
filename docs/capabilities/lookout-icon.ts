export function lookoutIcon() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 40;
  const pen = canvas.getContext('2d')!;
  pen.strokeStyle = 'white';
  pen.lineWidth = 4;
  pen.lineJoin = 'round';
  pen.stroke(new Path2D('M3 30 L16 9 L23 20 L28 14 L37 30 Z'));
  return pen.getImageData(0, 0, 40, 40);
}
