import test from 'node:test';
import assert from 'node:assert/strict';
import { tipName, tipPlace } from '../src/tooltips.js';

const page = { width: 400, height: 300 };
const tip = { width: 100, height: 30 };

test('a tip sits centered under its button', () => {
  assert.deepEqual(tipPlace({ left: 180, top: 100, bottom: 140, width: 40 }, tip, page), { left: 150, top: 148 });
});

test('a tip moves above a button at the bottom of the window', () => {
  assert.equal(tipPlace({ left: 180, top: 250, bottom: 290, width: 40 }, tip, page).top, 212);
});

test('a tip never leaves the side of the window', () => {
  assert.equal(tipPlace({ left: 370, top: 0, bottom: 30, width: 30 }, tip, page).left, 292);
  assert.equal(tipPlace({ left: 0, top: 0, bottom: 30, width: 30 }, tip, page).left, 8);
});

test('a tip uses the same name a screen reader hears', () => {
  const button = (label, textContent) => ({ getAttribute: () => label, textContent });
  assert.equal(tipName(button('Zoom in', '+')), 'Zoom in');
  assert.equal(tipName(button(null, ' Top \n view ')), 'Top view');
});
