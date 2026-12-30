// Draws the made-up sample floor plan, and saves the correct answer next to it.
import { writeFileSync } from 'node:fs';

const room = (name, kind, left, top, right, bottom) => ({ name, kind, left, top, right, bottom });
const spaces = [
  room('Main hall', 'hallway', 100, 400, 1300, 460),
  room('South hall', 'hallway', 460, 460, 520, 900),
  room('Room 1', 'classroom', 100, 240, 280, 400),
  room('Room 2', 'classroom', 280, 240, 460, 400),
  room('Room 3', 'classroom', 460, 240, 640, 400),
  room('Library', 'shared', 640, 240, 820, 400),
  room('Room 4', 'classroom', 820, 240, 1000, 400),
  room('Gym', 'shared', 1000, 140, 1300, 400),
  room('Room 5', 'classroom', 100, 460, 280, 620),
  room('Room 6', 'classroom', 280, 460, 460, 620),
  room('Room 7', 'classroom', 280, 620, 460, 760),
  room('Room 8', 'classroom', 280, 760, 460, 900),
  room('Cafeteria', 'shared', 520, 460, 820, 660),
  room('Room 9', 'classroom', 520, 660, 700, 780),
  room('Room 10', 'classroom', 520, 780, 700, 900),
  room('Office', 'small', 820, 460, 1000, 600),
];
const door = (x, y, double = false) => ({ x, y, double });
const doors = [
  door(190, 400), door(370, 400), door(550, 400), door(730, 400), door(910, 400),
  door(1150, 400, true), door(190, 460), door(370, 460), door(460, 690), door(460, 830),
  door(670, 460, true), door(520, 560), door(520, 720), door(520, 840), door(910, 460),
];
const exit = (name, x, y, step_free) => ({ name, x, y, step_free });
const exits = [
  exit('West exit', 100, 430, 'yes'), exit('East exit', 1300, 430, 'yes'),
  exit('South exit', 490, 900, 'no'), exit('Gym exit', 1150, 140, 'no'),
];
const reading = {
  is_floor_plan: true, building_width_meters: 60, width_source: 'printed_scale',
  spaces, doors, exits, unsure_about: [],
};

const sideways = (x, y) => spaces.some((s) =>
  (s.left === x || s.right === x) && y > s.top && y < s.bottom);
const gap = (x, y, size, color) => (sideways(x, y)
  ? `<rect x="${x - 5}" y="${y - size / 2}" width="10" height="${size}" fill="${color}"/>`
  : `<rect x="${x - size / 2}" y="${y - 5}" width="${size}" height="10" fill="${color}"/>`);
const exitLabel = { 'West exit': [50, 420], 'East exit': [1350, 420], 'South exit': [490, 935], 'Gym exit': [1150, 105] };
const steps = (name) => (name === 'South exit' || name === 'Gym exit' ? 'stairs' : 'ramp');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000" viewBox="0 0 1400 1000" font-family="Helvetica, Arial, sans-serif">
<rect width="1400" height="1000" fill="#fff"/>
<text x="100" y="70" font-size="30" font-weight="bold">Maple Middle School, floor 1 (made up)</text>
${spaces.map((s) => `<rect x="${s.left}" y="${s.top}" width="${s.right - s.left}" height="${s.bottom - s.top}" fill="${s.kind === 'hallway' ? '#eee' : '#fff'}" stroke="#111" stroke-width="6"/>`).join('\n')}
<rect x="463" y="455" width="54" height="10" fill="#eee"/>
${doors.map((d) => gap(d.x, d.y, d.double ? 40 : 20, '#eee')).join('\n')}
${exits.map((e) => gap(e.x, e.y, 40, '#d22')).join('\n')}
${spaces.map((s) => `<text x="${(s.left + s.right) / 2}" y="${(s.top + s.bottom) / 2 + 6}" font-size="${s.name === 'South hall' ? 14 : 20}" text-anchor="middle"${s.name === 'South hall' ? ` transform="rotate(-90 490 680)"` : ''}>${s.name}</text>`).join('\n')}
${exits.map((e) => { const [x, y] = exitLabel[e.name]; return `<text x="${x}" y="${y}" font-size="16" font-weight="bold" fill="#d22" text-anchor="middle">EXIT<tspan x="${x}" dy="18">(${steps(e.name)})</tspan></text>`; }).join('\n')}
<path d="M1000 900 v-10 h200 v10" fill="none" stroke="#111" stroke-width="3"/>
<text x="1100" y="925" font-size="18" text-anchor="middle">10 meters</text>
</svg>
`;
writeFileSync(new URL('../../samples/floor-plan.svg', import.meta.url), svg);
writeFileSync(new URL('./sample-answer.json', import.meta.url), `${JSON.stringify(reading, null, 2)}\n`);
