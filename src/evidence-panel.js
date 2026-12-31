// The table of checks on the Technology Lab page.
import { CHECKS, runCheck } from './evidence.js';
import { element, symbol } from './format.js';

const $ = (id) => document.getElementById(id);
const pause = () => new Promise((done) => { setTimeout(done, 30); }); // lets the page show each result

function rowFor({ name }) {
  const row = element('tr');
  const head = element('th', name);
  head.scope = 'row';
  const cells = [element('td', 'Not run yet', 'hint'), element('td')];
  row.append(head, ...cells);
  return { row, cells };
}

function showOutcome([result, mark], { pass, result: text, milliseconds }) {
  result.className = '';
  result.textContent = `${text}.`;
  const badge = element('span', '', pass ? 'passed' : 'not-passed');
  badge.append(symbol(pass ? 'check' : 'cross'), pass ? 'Passed' : 'Didn’t pass');
  mark.replaceChildren(badge, element('small', `${(milliseconds / 1000).toFixed(2)} s`, 'hint'));
}

export function startEvidence() {
  const rows = CHECKS.map(rowFor);
  $('checks').replaceChildren(...rows.map(({ row }) => row));
  const button = $('run-checks');
  button.addEventListener('click', async () => {
    button.disabled = true;
    $('checks-summary').textContent = 'Running…';
    const outcomes = [];
    for (const [i, check] of CHECKS.entries()) {
      rows[i].cells[0].textContent = 'Running…';
      await pause();
      const outcome = await runCheck(check); // one at a time, so they don't slow each other down
      showOutcome(rows[i].cells, outcome);
      outcomes.push(outcome);
    }
    $('checks-summary').textContent = `${outcomes.filter(({ pass }) => pass).length} of ${CHECKS.length} passed on this computer.`;
    button.querySelector('span').textContent = 'Run them again';
    button.disabled = false;
  });
}
