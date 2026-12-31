// The Technology Lab's live example: read the sample plan while you watch.
import { over } from './fx.js';
import { isStill } from './motion-setting.js';
import { drawFound, readSample } from './trace-show.js';

const SWEEP_SECONDS = 3;
const DOT = 13; // picture pixels
const $ = (id) => document.getElementById(id);

export function startTraceDemo() {
  const button = $('read-plan');
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const reading = await readSample();
      const { found, rooms, milliseconds, width, height } = reading;
      const canvas = Object.assign($('read-found'), { width, height });
      $('read-figure').classList.add('found');
      if (isStill()) drawFound(canvas, reading, 1, DOT);
      else await over(SWEEP_SECONDS, (share) => drawFound(canvas, reading, share, DOT));
      $('read-result').textContent = `${rooms} rooms, ${found.doors.length} doors and ${found.exits.length} exits, found in ${(milliseconds / 1000).toFixed(2)} seconds. The plan has 14, 15 and 4.`;
      button.querySelector('span').textContent = 'Watch it again';
    } catch (error) {
      console.warn(error.message);
      $('read-result').textContent = 'The plan couldn’t be read in this browser. Refresh the page to try again.';
    }
    button.disabled = false;
  });
}
