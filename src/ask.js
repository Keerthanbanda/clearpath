// "Ask ClearPath": finds the best written answer in the Help page. It's a search
// with a word list, not an AI, so it can only say what a person has written.
const COMMON = new Set('a an and are as at be by can do does for from get have how i if in is it its me my of on or the there this to was what when where which who why will with you your please about into use using'.split(' '));
// Each group of words means the same thing to the search.
const SAME = [
  ['export', 'print', 'pdf', 'download', 'share'], ['save', 'saved', 'store', 'stored', 'storage', 'keep'], ['blueprint', 'plan', 'drawing', 'map', 'layout'],
  ['picture', 'image', 'photo', 'upload', 'scan'], ['wheelchair', 'accessible', 'accessibility', 'ramp', 'steps', 'disability'],
  ['ai', 'artificial', 'intelligence', 'neural', 'chatgpt', 'claude', 'machine'], ['offline', 'internet', 'wifi', 'connection'],
  ['begin', 'start', 'first', 'new'], ['fix', 'broken', 'wrong', 'problem', 'error', 'mistake'], ['delete', 'remove', 'clear', 'erase'],
  ['style', 'styles', 'mode', 'modes', 'view', 'views', 'cutaway', 'exploded', 'transparent'], ['compare', 'twinview', 'versus', 'side'],
  ['accurate', 'accuracy', 'trust', 'true', 'assume', 'assumes', 'assumption', 'assumptions', 'limits'], ['private', 'privacy', 'account', 'data', 'login'],
  ['move', 'pan', 'zoom', 'turn', 'rotate'], ['teacher', 'class', 'classroom', 'lesson', 'lessons'], ['shortcut', 'shortcuts', 'keyboard', 'keys'],
];
const URGENT = /\b(right now|help me|(there('s| is)|we have) an? (fire|shooter|emergency|gun)|active shooter|on fire|smell (smoke|gas)|trapped|call 911|real emergency|happening now)\b/i;
const GOOD_ENOUGH = 2;

export const URGENT_ANSWER = 'If this is a real emergency, stop using this and follow your school’s staff or call your local emergency number. ClearPath only makes practice models and can’t tell you where to go.';

const stem = (word) => word.replace(/(ing|ed|es|s)$/, '');
const wordsIn = (text) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []);
const meaning = (word) => { const i = SAME.findIndex((group) => group.includes(word) || group.some((other) => stem(other) === stem(word))); return i < 0 ? stem(word) : `#${i}`; };

// `entries` are { question, text }. Words in a question count more than words in its answer.
export function findAnswer(entries, asked) {
  if (URGENT.test(asked)) return { urgent: true, best: null, others: [] };
  const wanted = [...new Set(wordsIn(asked).filter((word) => !COMMON.has(word)).map(meaning))];
  const scored = entries.map((entry) => {
    const title = new Set(wordsIn(entry.question).map(meaning));
    const body = new Set(wordsIn(entry.text).map(meaning));
    const points = wanted.reduce((sum, word) => sum + (title.has(word) ? 3 : body.has(word) ? 1 : 0), 0);
    return { entry, points };
  }).filter(({ points }) => points >= Math.max(GOOD_ENOUGH, wanted.length)).sort((a, b) => b.points - a.points);
  return { urgent: false, best: scored[0]?.entry ?? null, others: scored.slice(1, 4).map(({ entry }) => entry) };
}
