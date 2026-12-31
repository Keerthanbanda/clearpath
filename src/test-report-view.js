// The last full test run, on the Technology Lab page.
import { element } from './format.js';
import { AREAS, measuredRows, summaryOf, tally } from './test-report.js';

const CODE = 'https://github.com/Keerthanbanda/clearpath/blob/main/';
const $ = (id) => document.getElementById(id);

function row(head, ...cells) {
  const node = element('tr');
  node.append(Object.assign(element('th', head), { scope: 'row' }), ...cells.map((cell) => {
    const box = element('td');
    box.append(cell);
    return box;
  }));
  return node;
}
const link = (file, text) => Object.assign(element('a', text), { href: CODE + file });
const passedOf = ({ passed, total, skipped }) => (total === skipped ? 'Skipped' : `${passed} of ${total - skipped}`);

export async function showTestReport() {
  try {
    const reply = await fetch('test-report.json');
    if (!reply.ok) throw new Error(`The test report answered ${reply.status}`);
    const report = await reply.json();
    const { quick, browser, day, where } = summaryOf(report);
    $('tested-summary').textContent = `On ${day}, ${passedOf(quick)} quick tests and ${passedOf(browser)} browser tests passed.`;
    $('tested-where').textContent = `${where}. The browser tests click, type and scroll in a real browser that has never opened ClearPath before.`;
    $('tested-areas').replaceChildren(
      row('The simulation, planner, plan reader, lessons, saving and server', passedOf(quick), link('tests', 'Quick tests')),
      ...AREAS.flatMap(({ name, file }) => {
        const mine = report.files.find((each) => each.file === file);
        return mine ? [row(name, passedOf(tally([mine])), link(file, file.split('/').at(-1)))] : [];
      }));
    $('measured').replaceChildren(...measuredRows(report).map(({ name, result, how }) => row(name, element('b', result), how)));
  } catch (error) {
    console.warn(error.message);
    $('tested-summary').textContent = 'The report of the last test run couldn’t be opened. The tests themselves are on GitHub.';
    document.querySelectorAll('#tested table, #tested h3').forEach((part) => { part.hidden = true; });
  }
}
