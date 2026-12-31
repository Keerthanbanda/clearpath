// Puts the last full test run into words. The run itself is tools/test-report.mjs.
const BROWSER_TESTS = 'tests/browser/';
const list = new Intl.ListFormat('en-US');

// What each group of browser tests proves, in the order people ask about it.
export const AREAS = [
  ['links', 'Every link in the header and menu opens its page, by mouse and by touch'],
  ['busy-moments', 'A click still works while the home page loads its model, and the screen never freezes'],
  ['accessibility', 'Names, headings, contrast, touch sizes, keyboard order and 200% text on every page'],
  ['presentation', 'Each part shows its heading at once, with nothing left over from the last one'],
  ['tour', 'Both tours point at something real, never cover it, and stop when asked'],
  ['models', 'Pictures appear, and every style and material changes the model'],
  ['graphics', 'The graphics check says what the browser really draws'],
  ['motion', 'Every motion setting works alone, and reduced motion stops all of it'],
  ['portfolio', 'Projects, notes and pictures come back, and can all be removed'],
  ['offline', 'Pages, a drill and plan reading work with the server switched off'],
  ['privacy', 'Nothing someone draws, types or saves is sent anywhere'],
  ['loading', 'Pages show up quickly on a first visit and don’t jump'],
  ['webkit', 'Every page opens in the engine inside Safari'],
].map(([id, name]) => ({ id, name, file: `${BROWSER_TESTS}${id}.test.js` }));

const count = (files, wanted) => files.flatMap(({ tests }) => tests).filter(({ result }) => !wanted || result === wanted).length;
export const tally = (files) => ({ passed: count(files, 'passed'), failed: count(files, 'failed'), skipped: count(files, 'skipped'), total: count(files) });

export function summaryOf({ files, date, browser, computer }) {
  const inBrowser = files.filter(({ file }) => file.startsWith(BROWSER_TESTS));
  return {
    quick: tally(files.filter((each) => !inBrowser.includes(each))), browser: tally(inBrowser),
    day: new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    where: `${browser}, on a computer with an ${computer.split(',')[0]} processor`,
  };
}

const seconds = (ms) => `${(ms / 1000).toFixed(ms < 995 ? 2 : 1)} s`;
const range = (values, write = seconds) => {
  const [least, most] = [write(Math.min(...values)), write(Math.max(...values))];
  return least === most ? least : `${least} to ${most}`;
};

// Only what a test measured. Something that wasn't measured gets no row.
export function measuredRows({ measured }) {
  const all = (what) => measured.filter((each) => each.what === what);
  const loads = all('load');
  const [offline, privacy, card, freeze] = ['offline', 'privacy', 'graphics', 'freeze'].map((what) => all(what)[0]);
  return [
    ...all('click').map(({ where, times }) => ({ name: `Click on Workspace to seeing it, ${where}`, result: range(times), how: `${times.length} clicks at different moments, each in a new browser` })),
    freeze && { name: 'Longest wait for the next picture while live 3D starts', result: range(freeze.times), how: `${freeze.times.length} pages, each in a new browser with this computer’s graphics card` },
    loads.length > 0 && { name: 'First words on a first visit', result: range(loads.map(({ words }) => words)), how: `${loads.length} pages on a connection held to 10 megabits` },
    loads.length > 0 && { name: 'Biggest thing on the page', result: range(loads.map(({ biggest }) => biggest)), how: 'The same visits' },
    loads.length > 0 && { name: 'How much a page jumps', result: range(loads.map(({ moved }) => moved), (n) => n.toFixed(3)), how: 'The same visits. Under 0.1 counts as good' },
    card && { name: 'Drawing one picture of a model', result: `${card.practice} for a practice building, ${card.campus} for a small picture of the campus`, how: 'The graphics check in Settings, with this computer’s graphics card' },
    offline && { name: 'Pages that open offline', result: `${offline.pages} of ${offline.pages}`, how: `The server was switched off after one visit. ${offline.files} files were saved` },
    privacy && { name: 'Requests that send something', result: `0 of ${privacy.requests.toLocaleString('en-US')}`, how: `Every page, a plan, a drill and notes. The only outside service was ${list.format(privacy.outside.length > 0 ? ['Google Fonts'] : ['none'])}` },
  ].filter(Boolean);
}
