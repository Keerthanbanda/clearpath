// The technology section: the sample plan, what the reader finds in it, and the
// building made from that. All of it is worked out on the spot.
import { isStill } from './motion-setting.js';
import { over } from './fx.js';
import { pictureOf } from './thumbnail.js';
import { drawFound, readSample } from './trace-show.js';

const SWEEP_SECONDS = 2.4;
const DOT = 15; // picture pixels
const $ = (id) => document.getElementById(id);

async function show() {
  try {
    const reading = await readSample();
    const canvas = Object.assign($('tech-found'), { width: reading.width, height: reading.height });
    if (reading.school) $('tech-building').src = pictureOf(reading.school, { width: 840, height: 600 });
    if (isStill()) drawFound(canvas, reading, 1, DOT);
    else await over(SWEEP_SECONDS, (share) => drawFound(canvas, reading, share, DOT));
    $('tech-result').textContent = `Just now, in your browser: ${reading.rooms} rooms, ${reading.found.doors.length} doors and ${reading.found.exits.length} exits found in ${(reading.milliseconds / 1000).toFixed(2)} seconds.`;
  } catch (error) {
    console.warn(error.message);
    $('tech-result').textContent = 'The sample couldn’t be read here. Blueprint Studio shows each step.';
  }
}

export function startTechnology() {
  new IntersectionObserver((entries, watcher) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    watcher.disconnect();
    show();
  }, { threshold: 0.35 }).observe($('tech-steps'));
}
