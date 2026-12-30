// The TwinView chapter: two real drills in the same made-up school, side by side.
import { element } from './format.js';
import { createSampleSchool } from './school.js';
import { TwinView } from './twin-view.js';

const WHEELCHAIRS = 4;
const USUAL = 'main';
const $ = (id) => document.getElementById(id);

export function startCompare() {
  const school = createSampleSchool();
  let twin = null;
  const setup = (closedExits) => ({ school, closedExits, wheelchairCount: WHEELCHAIRS });
  const prepare = (closed) => twin?.prepare([setup([]), setup([closed])]);
  $('compare-exits').append(...school.exits.map((exit) => {
    const label = element('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'closed', value: exit.id, defaultChecked: exit.id === USUAL });
    input.addEventListener('change', () => prepare(exit.id));
    label.append(input, element('span', exit.name));
    return label;
  }));
  // Two more models are a lot to draw, so wait until they're nearly in view.
  const watcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    twin = new TwinView($('twin'), $('playback'), { keys: false });
    prepare($('compare-exits').querySelector(':checked').value);
  }, { rootMargin: '60% 0px' });
  watcher.observe($('twin'));
}
