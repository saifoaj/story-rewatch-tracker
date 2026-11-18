import { test } from 'node:test';
import assert from 'node:assert/strict';
import { popupView, listNumbers } from '../src/popup/view.js';

const story = (storyId, extra = {}) => ({
  storyId, postedAt: null, firstSeenAt: 0, lastLookAt: 0, order: [], names: {}, rewatched: {}, ...extra,
});

test('empty view when no stories', () => {
  assert.deepEqual(popupView([]), { empty: true, stories: [], people: [] });
});

test('stories numbered with counts and names', () => {
  const view = popupView([
    story('b', { postedAt: 2, lastLookAt: 50, names: { A: 'alice' }, rewatched: { A: 9 } }),
    story('a', { postedAt: 1, lastLookAt: 40 }),
  ]);
  assert.equal(view.empty, false);
  assert.deepEqual(view.stories, [
    { title: 'Story 1', count: 0, names: [], lastLookAt: 40 },
    { title: 'Story 2', count: 1, names: ['alice'], lastLookAt: 50 },
  ]);
});

test('people rows say which stories', () => {
  const view = popupView([
    story('1', { postedAt: 1, names: { A: 'alice', C: 'carl' }, rewatched: { A: 1, C: 1 } }),
    story('2', { postedAt: 2, names: { B: 'bob', C: 'carl' }, rewatched: { B: 1, C: 1 } }),
    story('3', { postedAt: 3, names: { A: 'alice', C: 'carl' }, rewatched: { A: 1, C: 1 } }),
  ]);
  assert.deepEqual(view.people, [
    { username: 'carl', text: 'rewatched 1, 2 and 3' },
    { username: 'alice', text: 'rewatched 1 and 3' },
    { username: 'bob', text: 'rewatched 2' },
  ]);
});

test('listNumbers joins naturally', () => {
  assert.equal(listNumbers([2]), '2');
  assert.equal(listNumbers([1, 3]), '1 and 3');
  assert.equal(listNumbers([1, 2, 3]), '1, 2 and 3');
});
