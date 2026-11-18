import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruneStories, numberStories, rollupByPerson } from '../src/core/stories.js';

const story = (storyId, extra = {}) => ({
  storyId, postedAt: null, firstSeenAt: 0, lastLookAt: 0, order: [], names: {}, rewatched: {}, ...extra,
});

test('prunes at 48h', () => {
  const s = story('s', { firstSeenAt: 0 });
  assert.deepEqual(pruneStories([s], 172800000), { keep: [s], removeIds: [] });
  assert.deepEqual(pruneStories([s], 172800001), { keep: [], removeIds: ['s'] });
});

test('numbers by postedAt then firstSeenAt', () => {
  const numbered = numberStories([
    story('c', { postedAt: 300 }),
    story('a', { postedAt: null, firstSeenAt: 100 }),
    story('b', { postedAt: 200 }),
  ]);
  assert.deepEqual(numbered.map(s => [s.storyId, s.number]), [['a', 1], ['b', 2], ['c', 3]]);
});

test('rollup groups per person', () => {
  const numbered = numberStories([
    story('one', { postedAt: 1, names: { A: 'alice' }, rewatched: { A: 5 } }),
    story('two', { postedAt: 2, names: { A: 'alice', B: 'bob' }, rewatched: { A: 6, B: 7 } }),
  ]);
  assert.deepEqual(rollupByPerson(numbered), [
    { id: 'A', username: 'alice', stories: [1, 2] },
    { id: 'B', username: 'bob', stories: [2] },
  ]);
});
