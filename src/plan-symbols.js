// Symbols used on floor plans, drawn on a 64 by 64 grid. The lesson and the
// printable worksheet both use them.
const line = (path, width = 2.5) => `<path d="${path}" fill="none" stroke="currentColor" stroke-width="${width}"/>`;

export const PLAN_SYMBOLS = [
  { id: 'wall', name: 'Wall', looks: 'A thick solid line', means: 'Nobody can walk through here.', art: line('M4 32H60', 9) },
  { id: 'door', name: 'Door', looks: 'A gap in the wall with a quarter circle', means: 'The curve shows which way the door swings.', art: line('M4 46H16M48 46H60', 9) + line('M16 46V14A32 32 0 0 1 48 46') },
  { id: 'double-door', name: 'Double door', looks: 'A gap with two quarter circles', means: 'Two doors that open from the middle, so more people fit.', art: line('M2 44H8M56 44H62', 9) + line('M8 44V20A24 24 0 0 1 32 44M56 44V20A24 24 0 0 0 32 44') },
  { id: 'window', name: 'Window', looks: 'Thin lines inside a wall', means: 'Light gets in, but it isn’t a way out on a plan.', art: line('M2 32H14M50 32H62', 11) + line('M14 27H50M14 32H50M14 37H50', 2) },
  { id: 'stairs', name: 'Stairs', looks: 'A row of short lines with an arrow', means: 'The arrow points up. Someone using a wheelchair needs another way.', art: line('M8 18H56V46H8ZM16 18V46M24 18V46M32 18V46M40 18V46M48 18V46', 2) + line('M4 32H60M53 26L60 32L53 38') },
  { id: 'ramp', name: 'Ramp', looks: 'A long box with an arrow and no steps', means: 'A gentle slope. It works for wheels, strollers and carts.', art: line('M8 20H56V44H8Z', 2) + line('M14 32H50M43 26L50 32L43 38') },
  { id: 'scale', name: 'Scale bar', looks: 'A short bar with a distance on it', means: 'It tells you how long things are in real life.', art: '<path d="M8 28H32V36H8Z" fill="currentColor"/>' + line('M8 28H56V36H8Z', 2) + '<text x="32" y="54" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">10 m</text>' },
  { id: 'north', name: 'North arrow', looks: 'An arrow with an N', means: 'It shows how the building sits on a map.', art: line('M32 56V24') + '<path d="M22 32L32 12L42 32Z" fill="currentColor"/><text x="50" y="26" font-size="16" font-weight="700" fill="currentColor">N</text>' },
];

export function symbolPicture({ art, name }, size = 64) {
  const box = document.createElement('template');
  box.innerHTML = `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="plan-symbol" aria-hidden="true">${art}</svg>`; // only the drawings above
  box.content.firstChild.dataset.name = name;
  return box.content.firstChild;
}
