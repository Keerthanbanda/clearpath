// Shows the before and after quiz.
import { element } from './format.js';
import { QUIZ, clearScores, readScores, saveScore, scoreOf } from './quiz.js';

export function showQuiz(box) {
  const { before } = readScores();
  const isFirst = before === null;
  const form = element('form', '', 'quiz-form');
  form.append(...QUIZ.map(({ question, choices }, i) => {
    const set = element('fieldset', '', 'choices');
    set.append(element('legend', `${i + 1}. ${question}`, 'question'), ...choices.map((text, k) => {
      const label = element('label');
      label.append(Object.assign(document.createElement('input'), { type: 'radio', name: `quiz-${i}`, value: k, required: true }), element('span', text));
      return label;
    }));
    return set;
  }));
  const send = element('button', isFirst ? 'See my first score' : 'See my new score', 'primary');
  form.append(send);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const answers = QUIZ.map((_, i) => Number(new FormData(form).get(`quiz-${i}`)));
    showScores(box, saveScore(scoreOf(answers)), answers);
  });
  box.replaceChildren(
    element('h2', isFirst ? 'Before you start' : 'See what stuck'),
    element('p', isFirst ? 'Five questions, if you’d like. Take it now, do some lessons, then take it again. A low score now is normal.' : `Your first score was ${before} of ${QUIZ.length}. Take it again to compare.`, 'lead'),
    form,
  );
}

function showScores(box, { before, after }, answers) {
  const isFirst = after === null;
  const row = element('div', '', 'result-names');
  [['Before', before], ['After', after]].filter(([, score]) => score !== null).forEach(([name, score], i) => {
    const part = element('div', '', `result result-${i}`);
    part.append(element('b', `${score}/${QUIZ.length}`), element('span', name));
    row.append(part);
  });
  const actions = element('div', '', 'actions');
  if (isFirst) {
    const go = element('a', 'Start the first lesson', 'button go');
    go.href = '#symbols';
    actions.append(go);
  } else {
    const again = element('button', 'Clear both scores and start over');
    again.type = 'button';
    again.addEventListener('click', () => { clearScores(); showQuiz(box); });
    actions.append(again);
  }
  const list = element('ol', '', 'quiz-answers');
  // The answers stay hidden the first time, or the second score would mean nothing.
  if (!isFirst) list.append(...QUIZ.map(({ question, choices, right }, i) => element('li', `${question} ${answers[i] === right ? 'You got this one' : 'The answer'}: ${choices[right]}.`)));
  box.replaceChildren(
    element('h2', isFirst ? 'That’s your starting point' : 'Before and after'), row,
    element('p', isFirst ? 'Come back after a few lessons to see what changed. We’ll show the answers then.' : 'This only shows whether the ideas in the lessons stuck. It doesn’t show that anyone is safer.', 'lead'),
    list, actions, element('p', 'Your scores are saved in this browser and never sent anywhere.', 'hint'),
  );
  box.scrollIntoView({ block: 'start' });
}
