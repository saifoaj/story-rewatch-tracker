import { test } from 'node:test';
import assert from 'node:assert/strict';
import { popupView, listNumbers } from '../src/popup/view.js';

const story = (storyId, extra = {}) => ({
  storyId, postedAt: null, firstSeenAt: 0, lastLookAt: 0, order: [], names: {}, rewatched: {}, ...extra,
});

test('empty view when no stories', () => {
  assert.deepEqual(popupView([], 0), { empty: true, stories: [], people: [] });
});

test('stories numbered with counts and names', () => {
  const view = popupView([
    story('b', { postedAt: 2, lastLookAt: 50, names: { A: 'alice' }, rewatched: { A: 9 } }),
    story('a', { postedAt: 1, lastLookAt: 40 }),
  ], 10);
  assert.equal(view.empty, false);
  assert.deepEqual(view.stories, [
    { title: 'Story 1', count: 0, names: [], lastLookAt: 40 },
    { title: 'Story 2', count: 1, names: ['alice'], lastLookAt: 50 },
  ], 10);
});

test('people rows say which stories', () => {
  const view = popupView([
    story('1', { postedAt: 1, names: { A: 'alice', C: 'carl' }, rewatched: { A: 1, C: 1 } }),
    story('2', { postedAt: 2, names: { B: 'bob', C: 'carl' }, rewatched: { B: 1, C: 1 } }),
    story('3', { postedAt: 3, names: { A: 'alice', C: 'carl' }, rewatched: { A: 1, C: 1 } }),
  ], 10);
  assert.deepEqual(view.people, [
    { username: 'carl', text: 'rewatched 1, 2 and 3' },
    { username: 'alice', text: 'rewatched 1 and 3' },
    { username: 'bob', text: 'rewatched 2' },
  ], 10);
});

test('listNumbers joins naturally', () => {
  assert.equal(listNumbers([2]), '2');
  assert.equal(listNumbers([1, 3]), '1 and 3');
  assert.equal(listNumbers([1, 2, 3]), '1, 2 and 3');
});

test('only stories still live are shown and numbered', () => {
  const DAY = 86400000;
  const now = 10 * DAY;
  const view = popupView([
    story('old', { postedAt: now - 30 * 3600000 }),
    story('new2', { postedAt: now - 2 * 3600000 }),
    story('new1', { postedAt: now - 5 * 3600000 }),
    story('unknownOld', { postedAt: null, firstSeenAt: now - 25 * 3600000 }),
  ], now);
  assert.deepEqual(view.stories.map(s => s.title), ['Story 1', 'Story 2']);
  assert.equal(view.stories.length, 2);
});

test('repeat rewatchers show counts in stories and by person', () => {
  const view = popupView([
    story('1', { postedAt: 1, names: { A: 'alice', B: 'bob' }, rewatched: { A: 1, B: 1 }, rewatchCount: { A: 3, B: 1 } }),
    story('2', { postedAt: 2, names: { A: 'alice' }, rewatched: { A: 1 }, rewatchCount: { A: 1 } }),
  ], 10);
  assert.deepEqual(view.stories[0].names, ['alice ×3', 'bob']);
  assert.deepEqual(view.people[0], { username: 'alice', text: 'rewatched 1 (×3) and 2' });
});
