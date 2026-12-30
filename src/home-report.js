// The Reports chapter: a real report page, worked out while you scroll toward it.
import { buildSchool } from './blueprint.js';
import { element, formatTime } from './format.js';
import { measure } from './measure.js';
import { templateById } from './templates.js';
import { pictureOf } from './thumbnail.js';

const WHEELCHAIRS = 2;
const $ = (id) => document.getElementById(id);

function showResults(names, results) {
  const longest = Math.max(...results.map(({ seconds }) => seconds));
  $('paper-time').textContent = formatTime(results[0].seconds);
  $('paper-bars').replaceChildren(...results.map(({ seconds }, i) => {
    const item = element('li');
    const bar = element('i');
    bar.style.setProperty('--share', seconds / longest);
    item.append(element('span', names[i]), bar, element('b', formatTime(seconds)));
    return item;
  }));
  $('paper-note').textContent = `Averages of ${results[0].crowds} crowds, just measured in this browser.`;
}

export function startReport() {
  const { name, create } = templateById('community-center');
  const { school } = buildSchool(create().blueprint);
  $('paper-name').textContent = name;
  const watcher = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    $('paper-picture').src = pictureOf(school);
    const setup = (closedExits) => ({ school, closedExits, wheelchairCount: WHEELCHAIRS });
    try {
      const results = await measure([setup([]), ...school.exits.map(({ id }) => setup([id]))]);
      showResults(['Every exit open', ...school.exits.map((exit) => `${exit.name} closed`)], results);
    } catch (error) {
      $('paper-note').textContent = error.message;
    }
  }, { rootMargin: '50% 0px' });
  watcher.observe($('reports'));
}
