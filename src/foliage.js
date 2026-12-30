// Out-of-focus leaves close to the camera, painted once at the edge of the page.
export function paintForeground(canvas) {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio, 1.5);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  const c = canvas.getContext('2d');
  c.scale(ratio, ratio);
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const unit = Math.min(box.width, box.height * 1.6) / 1400;
  const leaf = (x, y, turn, length, color, blur) => {
    c.save();
    c.filter = `blur(${blur * unit}px)`;
    c.translate(x, y);
    c.rotate(turn);
    const paint = c.createLinearGradient(0, 0, length, 0);
    paint.addColorStop(0, '#24401c');
    paint.addColorStop(1, color);
    c.fillStyle = paint;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(length * 0.45, -length * 0.3, length, 0);
    c.quadraticCurveTo(length * 0.45, length * 0.24, 0, 0);
    c.fill();
    c.restore();
  };
  const stem = (x, y, turn, count, size, blur) => {
    for (let i = 0; i < count; i++) {
      const along = i * size * 0.34;
      const bend = turn + i * 0.035;
      const [px, py] = [x + Math.cos(bend) * along, y + Math.sin(bend) * along];
      const color = ['#6d8f3f', '#86a552', '#54752f'][Math.floor(random() * 3)];
      leaf(px, py, bend + (i % 2 ? 0.85 : -0.85) * (1 - i / count / 2), size * (1 - i / count / 2), color, blur);
    }
  };
  const bottom = box.height + 12 * unit;
  [[-20, -1.35, 7, 120, 8], [40, -0.95, 7, 125, 6.5], [90, -1.6, 6, 100, 7], [150, -0.6, 6, 105, 7], [-30, -0.7, 7, 135, 9], [205, -1.15, 5, 88, 6]]
    .forEach(([x, turn, count, size, blur]) => stem(x * unit, bottom, turn, count, size * unit, blur));
}
