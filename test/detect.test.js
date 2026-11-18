import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLook } from '../src/core/detect.js';

const v = ids => ids.map(id => ({ id, username: 'u' + id }));
const look = (ids, complete = true) => ({ storyId: 's', viewers: v(ids), complete, postedAt: null });
const base = ids => evaluateLook(null, look(ids), 1).state;
const flagged = r => r.newlyFlagged.map(x => x.id);

test('first look flags nobody', () => {
  const r = evaluateLook(null, look(['C', 'B', 'A']), 1);
  assert.deepEqual(flagged(r), []);
  assert.deepEqual(r.state.order, ['C', 'B', 'A']);
  assert.equal(r.state.firstSeenAt, 1);
});
test('rewatcher jumps to top', () =>
  assert.deepEqual(flagged(evaluateLook(base(['C', 'B', 'A']), look(['A', 'C', 'B']), 2)), ['A']));
test('new viewers above do not flag', () =>
  assert.deepEqual(flagged(evaluateLook(base(['B', 'A']), look(['D', 'C', 'B', 'A']), 2)), []));
test('partial look: absent counts as below', () =>
  assert.deepEqual(flagged(evaluateLook(base(['A', 'B', 'C', 'X']), look(['E', 'D', 'X'], false), 2)), ['X']));
test('complete look ignores absent viewers', () =>
  assert.deepEqual(flagged(evaluateLook(base(['A', 'B', 'X']), look(['X'], true), 2)), []));
test('top rewatch is invisible', () =>
  assert.deepEqual(flagged(evaluateLook(base(['A', 'B']), look(['A', 'B']), 2)), []));
test('two rewatchers both flagged, look order', () =>
  assert.deepEqual(flagged(evaluateLook(base(['C', 'B', 'A']), look(['B', 'A', 'C']), 2)), ['B', 'A']));
test('merged order keeps unseen tail', () =>
  assert.deepEqual(evaluateLook(base(['A', 'B', 'C', 'X']), look(['E', 'D', 'X'], false), 2).state.order,
    ['E', 'D', 'X', 'A', 'B', 'C']));
test('duplicate ids keep first position', () =>
  assert.deepEqual(evaluateLook(base(['A', 'B']), look(['B', 'A', 'B']), 2).state.order, ['B', 'A']));
test('rewatched accumulates and keeps earliest time', () => {
  const s1 = evaluateLook(base(['C', 'B', 'A']), look(['A', 'C', 'B']), 5).state;
  const s2 = evaluateLook(s1, look(['A', 'B', 'C']), 9).state; // B jumps C; A still top
  assert.deepEqual(s2.rewatched, { A: 5, B: 9 });
});

test('repeat rewatcher is counted once per look they jump in', () => {
  const s1 = evaluateLook(base(['C', 'B', 'A']), look(['A', 'C', 'B']), 5).state; // A rewatches
  const s2 = evaluateLook(s1, look(['C', 'A', 'B']), 6).state; // C rewatches
  const s3 = evaluateLook(s2, look(['A', 'C', 'B']), 7).state; // A rewatches again
  assert.deepEqual(s3.rewatchCount, { A: 2, C: 1 });
  assert.deepEqual(s3.rewatched, { A: 5, C: 6 });
});

test('saved state from before counts existed counts each flag as one', () => {
  const old = { ...evaluateLook(base(['C', 'B', 'A']), look(['A', 'C', 'B']), 5).state };
  delete old.rewatchCount;
  const s2 = evaluateLook(old, look(['C', 'A', 'B']), 6).state;
  const s3 = evaluateLook(s2, look(['A', 'C', 'B']), 7).state;
  assert.deepEqual(s3.rewatchCount, { A: 2, C: 1 });
});
