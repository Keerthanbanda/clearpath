// Shows one basics lesson: the goal, the activity, the question and the explanation.
import { ACTIVITY_KINDS } from './activity-tools.js';
import { element } from './format.js';

export function showActivity(box, activity, { onFinish, next }) {
  const { title, goal, task, kind, check, more } = activity;
  const tools = element('section', '', 'activity-tools');
  const goalLine = element('p', '', 'lead');
  goalLine.append(element('b', 'Goal: '), goal);
  const question = element('section', '', 'activity-check');
  const finished = element('p', '', 'activity-note');
  finished.setAttribute('role', 'status');
  const goOn = element('a', '', 'button go');
  goOn.href = `#${next.id}`;
  goOn.append(element('span', `Next: ${next.title}`));
  goOn.hidden = true;

  let didTask = false;
  let answered = false;
  const update = () => {
    if (!didTask || !answered || !goOn.hidden) return;
    goOn.hidden = false;
    finished.textContent = 'Lesson finished. It’s saved in this browser.';
    onFinish();
  };
  const choices = element('fieldset', '', 'choices');
  const legend = element('legend', check.question, 'question');
  const why = element('p', '', 'activity-why');
  why.setAttribute('role', 'status');
  choices.append(legend, ...check.choices.map(({ text, right, why: reason }) => {
    const label = element('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'check' });
    input.addEventListener('change', () => {
      choices.querySelectorAll('label').forEach((node) => { node.className = ''; });
      label.className = right ? 'right' : 'wrong';
      why.replaceChildren(element('b', right ? 'Right. ' : 'Not quite. '), reason);
      answered ||= Boolean(right);
      if (right && !didTask) finished.textContent = 'Now finish the activity above.';
      update();
    });
    label.append(input, element('span', text));
    return label;
  }));
  question.append(element('h3', 'Check yourself'), choices, why, finished, goOn);
  const extra = element('details', '', 'activity-more');
  extra.append(element('summary', 'Tell me more'), element('p', more));

  box.replaceChildren(element('h2', title), goalLine, element('p', task, 'question'), tools, question, extra);
  ACTIVITY_KINDS[kind](tools, activity, () => { didTask = true; update(); });
}
