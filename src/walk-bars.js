// Bars comparing each room's walk to any exit with its walk to a step-free one.
import { element } from './format.js';

const meters = (n) => (Number.isFinite(n) ? `${Math.round(n)} m` : 'no way out');

export function walkBars(walks, onPick) {
  const longest = Math.max(...walks.flatMap(({ nearest, stepFree }) => [nearest, stepFree]).filter(Number.isFinite), 1);
  const bar = (kind, value) => {
    const line = element('span', '', `walk-bar ${kind}`);
    const fill = element('i');
    fill.style.setProperty('--share', Number.isFinite(value) ? value / longest : 0);
    line.append(fill, element('small', meters(value)));
    if (!Number.isFinite(value)) line.classList.add('none');
    return line;
  };
  const list = element('ul', '', 'walk-bars');
  list.append(...walks.map((walk) => {
    const item = element('li');
    const row = element(onPick ? 'button' : 'div', '', 'walk-row');
    if (onPick) {
      row.type = 'button';
      row.addEventListener('click', () => onPick(walk));
    }
    const lines = element('span', '', 'walk-lines');
    lines.append(bar('any', walk.nearest), bar('step-free', walk.stepFree));
    row.append(element('b', walk.room), lines);
    item.append(row);
    return item;
  }));
  return list;
}

export function walkKey() {
  const key = element('p', '', 'walk-key');
  key.append(element('span', 'Nearest exit', 'any'), element('span', 'Nearest step-free exit', 'step-free'));
  return key;
}
