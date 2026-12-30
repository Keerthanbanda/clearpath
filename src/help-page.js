// The Help page: ask a question, or browse the answers. The answers are in the
// page itself, so they can be read without this script.
import { URGENT_ANSWER, findAnswer } from './ask.js';
import { element } from './format.js';

const $ = (id) => document.getElementById(id);
const details = [...document.querySelectorAll('details')];
const entries = details.map((node) => ({ id: node.id, question: node.querySelector('summary').textContent, text: node.querySelector('div').textContent, node }));

const openAnswer = ({ node }) => { node.open = true; node.scrollIntoView({ block: 'center' }); node.querySelector('summary').focus({ preventScroll: true }); };

function linkTo(entry) {
  const button = element('button', entry.question);
  button.type = 'button';
  button.addEventListener('click', () => openAnswer(entry));
  return button;
}

function ask(text) {
  const { urgent, best, others } = findAnswer(entries, text);
  const box = $('answer');
  box.hidden = text.trim() === '';
  box.classList.toggle('urgent', urgent);
  if (box.hidden) return;
  if (urgent) { box.replaceChildren(element('p', URGENT_ANSWER)); return; }
  if (!best) {
    box.replaceChildren(element('h2', 'There’s no written answer for that'), element('p', 'Try other words, like “print”, “save” or “assumptions”. Or look through the topics below.'));
    return;
  }
  const answer = best.node.querySelector('div').cloneNode(true);
  const more = element('div', '', 'answer-more');
  if (others.length > 0) more.append(element('p', 'You might also mean', 'label'), ...others.map(linkTo));
  box.replaceChildren(element('h2', best.question), answer, more);
}

$('ask').addEventListener('submit', (event) => { event.preventDefault(); ask($('search').value); });
$('search').addEventListener('input', () => { if ($('search').value === '') ask(''); });
document.querySelectorAll('[data-ask]').forEach((button) => button.addEventListener('click', () => {
  $('search').value = button.textContent;
  ask(button.textContent);
}));
const asked = new URLSearchParams(location.search).get('q');
if (asked) { $('search').value = asked; ask(asked); }
const linked = location.hash && entries.find(({ id }) => id === location.hash.slice(1));
if (linked) openAnswer(linked);
