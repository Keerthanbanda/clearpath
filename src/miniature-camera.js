// Where the camera stands for the miniature. The live model and the pictures of it
// both use this, so they line up.
import { lookAt, multiply, perspective, slide } from './view3d-math.js';

export const DEGREES = 24;
export const MIDDLE = [0.2, 2.5, -0.2];
const [HALF_WIDTH, HALF_HEIGHT] = [13.4, 5.7]; // meters that must fit in the picture

export function cameraFor({ turn, tilt, zoom = 1, frame = [0, 0], pan = [0, 0], fit, explode = 0, aspect }) {
  const reach = Math.tan((DEGREES * Math.PI) / 360);
  const tall = HALF_HEIGHT + explode * 2.9;
  const fromAbove = Math.max(tilt - 0.3, 0) * 2.6; // looking down, the base needs more height
  const away = Math.max(HALF_WIDTH / (reach * aspect * fit[0]), (tall + fromAbove) / (reach * fit[1])) / zoom;
  const middle = [MIDDLE[0], MIDDLE[1] + explode * 2.5, MIDDLE[2]];
  const direction = [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)];
  const eye = direction.map((d, i) => middle[i] + d * away);
  const depthRange = [Math.max(away - 24, 1), away + 40];
  const camera = slide(multiply(perspective(DEGREES, aspect, ...depthRange), lookAt(eye, middle)), frame[0] + pan[0], frame[1] + pan[1]);
  return { camera, eye, away, depthRange };
}
