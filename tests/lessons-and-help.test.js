import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './fixtures/browser.js';
import { ACTIVITIES } from '../src/activities.js';
import { findAnswer } from '../src/ask.js';
import { buildSchool } from '../src/blueprint.js';
import { leastCovered, spotsFor } from '../src/demo-place.js';
import { TOURS, addressOf } from '../src/demo-steps.js';
import { readDemo } from '../src/demo.js';
import { recordDrill } from '../src/drill.js';
import { readingQuestions } from '../src/handouts.js';
import { PIPELINE } from '../src/pipeline.js';
import { QUIZ, readScores, saveScore, scoreOf } from '../src/quiz.js';
import { TEMPLATES } from '../src/templates.js';
import { offlineFiles } from '../tools/offline-files.mjs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
function memory(start = {}) {
  const data = new Map(Object.entries(start));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: (key) => data.delete(key) };
}

test('every tour step opens a page that exists', async () => {
  assert.deepEqual([TOURS.short.length, TOURS.full.length], [5, 10]);
  for (const step of [...TOURS.short, ...TOURS.full]) {
    const html = await read(step.page);
    // In the explorer the hash names a model instead of a part of the page.
    if (step.hash && step.page !== 'explore.html') assert.match(html, new RegExp(`id="${step.hash}"`), `${addressOf(step)} has no #${step.hash}`);
    assert.ok(step.title && step.text && step.target && step.read > 0);
  }
});

test('the tour card moves off whatever it points at', () => {
  const page = { width: 1280, height: 800 };
  const card = { width: 390, height: 220 };
  const at = (left, top) => ({ left, top, right: left + 300, bottom: top + 100 });
  const place = (target, side) => { const { side: s, edge } = leastCovered(spotsFor(card, page, side), target); return `${edge} ${s}`; };
  assert.equal(place(at(20, 100)), 'bottom right');
  assert.equal(place(at(900, 650)), 'bottom left');
  assert.equal(place(at(20, 650), 'left'), 'bottom right');
  assert.equal(place({ left: 0, right: 1280, top: 600, bottom: 800 }), 'top right');
  assert.equal(leastCovered(spotsFor({ width: 366, height: 200 }, { width: 390, height: 844 }), at(20, 700)).edge, 'top');
});

test('a damaged tour bookmark is ignored', () => {
  assert.equal(readDemo(memory({ 'clearpath-demo': '{"tour":"short","step":4}' })).tour, 'short');
  for (const bad of ['{', '"hello"', '{"step":99}', '{"step":-1}', '{"tour":"short","step":7}']) {
    assert.equal(readDemo(memory({ 'clearpath-demo': bad })), null, bad);
  }
});

test('the quiz keeps the first score and replaces the second', () => {
  const storage = memory();
  assert.equal(scoreOf(QUIZ.map(({ right }) => right)), QUIZ.length);
  assert.equal(scoreOf([]), 0);
  saveScore(2, storage);
  saveScore(3, storage);
  saveScore(5, storage);
  assert.deepEqual(readScores(storage), { before: 2, after: 5 });
  assert.deepEqual(readScores(memory({ 'clearpath-quiz': '{"before":99}' })), { before: null, after: null });
});

test('every quiz question has a right answer and every activity its own name', () => {
  QUIZ.forEach(({ choices, right, question }) => assert.ok(choices[right], question));
  assert.equal(new Set(ACTIVITIES.map(({ id }) => id)).size, ACTIVITIES.length);
});

const TOPICS = [
  { question: 'Does it use AI?', text: 'A small neural network reads room names.' },
  { question: 'Does it work offline?', text: 'Yes, after the first visit.' },
];
test('help finds the right topic, and says so when there is none', () => {
  assert.equal(findAnswer(TOPICS, 'is there artificial intelligence').best, TOPICS[0]);
  assert.equal(findAnswer(TOPICS, 'can I use it without wifi').best, TOPICS[1]);
  assert.equal(findAnswer(TOPICS, 'pizza toppings').best, null);
});

test('help never answers a real emergency', () => {
  for (const asked of ['there is a fire right now', 'I smell smoke', 'we have an active shooter', 'I am trapped']) {
    assert.deepEqual(findAnswer(TOPICS, asked), { urgent: true, best: null, others: [] }, asked);
  }
});

test('every sample building works without fixing', () => {
  TEMPLATES.forEach(({ name, create }) => {
    const { school, problems } = buildSchool(create().blueprint);
    assert.deepEqual(problems, [], name);
    assert.equal(recordDrill({ school, closedExits: [], wheelchairCount: 2, seed: 1 }).stranded, 0, name);
  });
});

test('the answers on the chart worksheet come from the drill', () => {
  const points = [{ seconds: 0, safe: 0 }, { seconds: 10, safe: 1 }, { seconds: 20, safe: 5 }, { seconds: 40, safe: 10 }];
  const [first, half, left] = readingQuestions({ points, people: 10, seconds: 40 });
  assert.match(first.answer, /0:10/);
  assert.match(half.answer, /0:20/);
  assert.match(left.answer, /5 of 10/);
});

test('the list of files saved for offline use is up to date', async () => {
  assert.deepEqual(JSON.parse(await read('offline-files.json')), await offlineFiles(), 'run: node tools/offline-files.mjs');
});

test('the technology diagram points at files that exist', async () => {
  for (const file of PIPELINE.flatMap(({ files }) => files)) assert.ok((await read(file)).length > 0, file);
});
