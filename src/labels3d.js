// Everything flat that is drawn on top of the 3D view: names, signs, paths,
// and the blueprint lines that come before the walls.
import { SIGN_GREEN, SIGN_PIXELS, SIGN_RED, drawSign } from './signs.js';

const INK = '#14221b';
const clamp = (value) => Math.min(Math.max(value, 0), 1);

export function drawBlueprint(view) {
  const { context: c, build, ratio, wallBoxes, school } = view;
  const fading = 1 - clamp((build - 0.6) / 0.3);
  c.save();
  c.globalAlpha = fading;
  c.strokeStyle = SIGN_GREEN;
  c.lineWidth = 1.6 * ratio;
  wallBoxes.forEach(({ x, y, w, h }) => {
    // Lines start on the left and draw themselves across the page.
    const drawn = clamp((build - 0.18 * (x / school.width)) / 0.2);
    if (drawn === 0) return;
    const [start, end] = w > h
      ? [view.toScreen(x, y + 0.5, 0.05), view.toScreen(x + w * drawn, y + 0.5, 0.05)]
      : [view.toScreen(x + w / 2, y, 0.05), view.toScreen(x + w / 2, y + h * drawn, 0.05)];
    c.beginPath();
    c.moveTo(start.x, start.y);
    c.lineTo(end.x, end.y);
    c.stroke();
  });
  c.restore();
}

export function drawPaths(view, strength, now) {
  const { context: c, ratio } = view;
  c.save();
  c.globalAlpha = strength;
  c.strokeStyle = SIGN_GREEN;
  c.lineWidth = 5 * ratio;
  c.lineCap = 'round';
  c.setLineDash([9 * ratio, 11 * ratio]);
  c.lineDashOffset = view.stillPictures ? 0 : -(now / 1000) * 24 * ratio;
  view.paths.forEach((points) => {
    c.beginPath();
    points.map((p) => view.toScreen(p.x, p.y, 0.2)).forEach((p) => c.lineTo(p.x, p.y));
    c.stroke();
  });
  c.restore();
}

export function drawRoomNames(view, shown) {
  const { context: c, ratio } = view;
  const moved = new Set(view.changes.map((change) => change.room));
  c.save();
  c.globalAlpha = shown;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  for (const room of view.school.rooms) {
    const y = room.y + room.h * 0.3;
    const spot = view.toScreen(room.x + room.w / 2, y, 0);
    const left = view.toScreen(room.x, y, 0);
    const right = view.toScreen(room.x + room.w, y, 0);
    c.font = `${moved.has(room.name) ? 800 : 600} ${12.5 * ratio}px Overpass, sans-serif`;
    if (c.measureText(room.name).width > Math.hypot(right.x - left.x, right.y - left.y) * 1.05) continue;
    c.strokeStyle = '#fbfdfb';
    c.lineWidth = 4 * ratio;
    c.strokeText(room.name, spot.x, spot.y);
    c.fillStyle = moved.has(room.name) ? SIGN_GREEN : INK;
    c.fillText(room.name, spot.x, spot.y);
  }
  c.restore();
}

export function drawExitSigns(view, closedExits) {
  const { context: c, ratio, labels } = view;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  for (const exit of view.school.exits) {
    const spot = view.signSpot(exit);
    const blocked = closedExits.has(exit.id);
    drawSign(c, { ...spot, size: SIGN_PIXELS * ratio, blocked, facingLeft: spot.x < labels.width / 2 });
    if (!view.showNames) continue;
    c.font = `800 ${13 * ratio}px Overpass, sans-serif`;
    c.fillStyle = blocked ? SIGN_RED : SIGN_GREEN;
    c.strokeStyle = '#fbfdfb';
    c.lineWidth = 4 * ratio;
    const away = spot.y < labels.height / 2 ? -1 : 1; // keep names off the building
    const y = spot.y + away * SIGN_PIXELS * 0.8 * ratio;
    const half = c.measureText(exit.name).width / 2 + 4 * ratio;
    const x = Math.min(Math.max(spot.x, half), labels.width - half);
    c.strokeText(exit.name, x, y);
    c.fillText(exit.name, x, y);
  }
}
