// A voluntary quiz to take before and after the lessons. It only measures whether the
// ideas in the lessons stuck. The scores stay in this browser and are never sent.
const KEY = 'clearpath-quiz';
export const QUIZ = [
  { question: 'On a floor plan, what does a quarter circle next to a gap mean?', choices: ['A round room', 'Which way a door swings', 'A person can turn around here'], right: 1 },
  { question: 'Every exit becomes twice as wide. The time to empty the building…', choices: ['is always cut in half', 'can drop, but walking and noticing the alarm still take time', 'never changes'], right: 1 },
  { question: 'Why does a simulation list its assumptions?', choices: ['So others can see what the answer depends on', 'Because the computer is too slow', 'To prove the answer is right'], right: 0 },
  { question: 'On a chart of people getting out, a flat stretch means…', choices: ['people are leaving quickly', 'the drill is over', 'nobody got out during that time'], right: 2 },
  { question: 'A simulation shows a quicker route than your school’s plan. In the next drill you should…', choices: ['try the quicker route', 'follow the school’s plan', 'let each person choose'], right: 1 },
];
export const scoreOf = (answers) => QUIZ.filter(({ right }, i) => answers[i] === right).length;

const isScore = (n) => Number.isInteger(n) && n >= 0 && n <= QUIZ.length;
export function readScores(storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY)) ?? {};
    return { before: isScore(saved.before) ? saved.before : null, after: isScore(saved.after) ? saved.after : null };
  } catch {
    return { before: null, after: null };
  }
}

// The first try is the "before" score. Every later one replaces the "after" score.
export function saveScore(score, storage = localStorage) {
  const old = readScores(storage);
  const scores = old.before === null ? { ...old, before: score } : { ...old, after: score };
  try { storage.setItem(KEY, JSON.stringify(scores)); } catch { /* storage is off, so it lasts until the page closes */ }
  return scores;
}
export function clearScores(storage = localStorage) {
  try { storage.removeItem(KEY); } catch { /* nothing was saved */ }
}
