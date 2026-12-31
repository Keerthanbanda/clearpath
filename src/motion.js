// Turns on the motion every page shares. Each effect checks its own setting.
import { startCursor, startTrail } from './fx-cursor.js';
import { startMagnets } from './fx-magnetic.js';
import { shatter, startShattering } from './fx-particles.js';
import { startSurfaces } from './fx-surface.js';
import { startScrolling, watchArrivals } from './fx-type.js';
import { hasFinePointer, settings } from './motion-setting.js';
import { TAP, play } from './sound.js';
import { startTooltips } from './tooltips.js';

export { countTo, watchArrivals } from './fx-type.js';

if (hasFinePointer()) {
  startCursor();
  startTrail();
  startMagnets();
  startShattering();
  document.querySelector('.home-link')?.addEventListener('pointerenter', (e) => shatter(e.currentTarget.querySelector('.logo'), { size: 2, burst: 160 }));
}
startSurfaces();
startScrolling();
document.addEventListener('change', (e) => { if (e.target.matches('input, select')) play(TAP); });
const showArrivals = () => document.documentElement.classList.toggle('can-arrive', settings().words);
showArrivals();
window.addEventListener('clearpath-settings', showArrivals);
watchArrivals();
startTooltips();
