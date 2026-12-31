// The running-man and X signs, drawn on any canvas.
const RUNNER = new Path2D('M13.4 8.2 11 13.6l3.7 2.6-1 4.6M11 13.6 9 17.4l-4.6.5M13.4 8.2l3.4 3.2 3.4-1M13.4 8.2 9 8.6 7.4 12.2');
const CROSS = new Path2D('M6.5 6.5l11 11M17.5 6.5l-11 11');

export const SIGN_GREEN = '#1d5440';
export const SIGN_PIXELS = 30; // on the 3D view
export const SIGN_RED = '#c4321f';

export function drawSign(c, { x, y, size, blocked = false, facingLeft = false, onGreen = false }) {
  const unit = size / 24;
  c.save();
  c.translate(x, y);
  const inverted = onGreen && !blocked; // a green sign would vanish on a green page
  const ink = inverted ? SIGN_GREEN : '#fff9f0';
  c.fillStyle = blocked ? SIGN_RED : inverted ? '#fff9f0' : SIGN_GREEN;
  c.beginPath();
  c.roundRect(-size / 2, -size / 2, size, size, size * 0.12);
  c.fill();
  c.scale(facingLeft ? -unit : unit, unit);
  c.translate(-12, -12);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = blocked ? 3.4 : 2.4;
  c.stroke(blocked ? CROSS : RUNNER);
  if (!blocked) {
    c.beginPath();
    c.arc(14.8, 4.6, 2.1, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
