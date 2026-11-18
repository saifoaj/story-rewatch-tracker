import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLookTracker } from '../src/content/looks.js';
import { evaluateLook } from '../src/core/detect.js';

const v = ids => ids.map(id => ({ id, username: 'u' + id }));
const page = (storyId, ids, { first = true, last = true } = {}) =>
  ({ storyId, viewers: v(ids), isFirstPage: first, isLastPage: last, postedAt: null });

function memoryStore(initial = {}) {
  const data = { ...initial };
  let saves = 0;
  return {
    data,
    saves: () => saves,
    loadStory: async id => data[id] ?? null,
    saveStory: async s => { saves++; data[s.storyId] = s; },
  };
}
const flagged = r => r.newlyFlagged.map(x => x.id);

test('first page starts a look and saves state', async () => {
  const store = memoryStore();
  const track = createLookTracker({ ...store, now: () => 7 });
  const r = await track(page('s', ['C', 'B', 'A']));
  assert.equal(r.firstLook, true);
  assert.deepEqual(store.data.s.order, ['C', 'B', 'A']);
});

test('later page extends the look against the same baseline', async () => {
  const baseline = evaluateLook(null, { storyId: 's', viewers: v(['C', 'B', 'A']), complete: true, postedAt: null }, 1).state;
  const store = memoryStore({ s: baseline });
  const track = createLookTracker({ ...store, now: () => 2 });
  const r1 = await track(page('s', ['A'], { first: true, last: false }));
  const r2 = await track(page('s', ['C', 'B'], { first: false, last: true }));
  assert.equal(r1.firstLook, false);
  assert.deepEqual(flagged(r1), ['A']);
  assert.deepEqual(flagged(r2), ['A']);
  assert.deepEqual(store.data.s.order, ['A', 'C', 'B']);
});

test('orphan later page is ignored', async () => {
  const store = memoryStore();
  const track = createLookTracker({ ...store, now: () => 2 });
  assert.equal(await track(page('s', ['A'], { first: false, last: true })), null);
  assert.equal(store.saves(), 0);
});

test('interleaved stories stay separate', async () => {
  const store = memoryStore();
  const track = createLookTracker({ ...store, now: () => 2 });
  await track(page('one', ['A', 'B'], { first: true, last: false }));
  await track(page('two', ['X'], { first: true, last: true }));
  await track(page('one', ['C'], { first: false, last: true }));
  assert.deepEqual(store.data.one.order, ['A', 'B', 'C']);
  assert.deepEqual(store.data.two.order, ['X']);
});

test('a rewatch between pages does not flag people below the rewatcher', async () => {
  const ids = Array.from({ length: 70 }, (_, i) => 'p' + i);
  const baseline = evaluateLook(null, { storyId: 's', viewers: v(ids), complete: true, postedAt: null }, 1).state;
  const store = memoryStore({ s: baseline });
  let t = 0;
  const track = createLookTracker({ ...store, now: () => t });
  await track(page('s', ids.slice(0, 20), { first: true, last: false }));
  // p30 rewatches before page 2 loads: list is now [p30, p0..p29, p31..p69]
  const later = ['p30', ...ids.slice(0, 30), ...ids.slice(31)];
  t = 5000;
  const r = await track(page('s', later.slice(20, 50), { first: false, last: false }));
  assert.deepEqual(flagged(r), []);
});

test('a later page long after the previous one is ignored', async () => {
  const store = memoryStore();
  let t = 0;
  const track = createLookTracker({ ...store, now: () => t });
  await track(page('s', ['A', 'B'], { first: true, last: false }));
  t = 60001;
  assert.equal(await track(page('s', ['C'], { first: false, last: true })), null);
  assert.deepEqual(store.data.s.order, ['A', 'B']);
});

test('someone flagged on two pages of one look is counted once', async () => {
  const baseline = evaluateLook(null, { storyId: 's', viewers: v(['C', 'B', 'A']), complete: true, postedAt: null }, 1).state;
  const store = memoryStore({ s: baseline });
  const track = createLookTracker({ ...store, now: () => 2 });
  await track(page('s', ['A'], { first: true, last: false }));
  await track(page('s', ['C', 'B'], { first: false, last: true }));
  assert.deepEqual(store.data.s.rewatchCount, { A: 1 });
});
