import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bannerText, isStoryPage } from '../src/content/banner.js';

const v = names => names.map((username, i) => ({ id: String(i), username }));

test('banner copy with new rewatches', () => {
  const t = bannerText({ newlyFlagged: v(['ali', 'sara', 'omar']), total: 11, firstLook: false });
  assert.equal(t.headline, '3 rewatched since your last look · 11 total on this story');
  assert.deepEqual(t.names, ['ali', 'sara', 'omar']);
});

test('banner copy with no new rewatches', () => {
  const t = bannerText({ newlyFlagged: [], total: 1, firstLook: false });
  assert.equal(t.headline, 'No new rewatches since your last look · 1 total on this story');
  assert.deepEqual(t.names, []);
});

test('banner copy on the first look at a story', () => {
  const t = bannerText({ newlyFlagged: [], total: 0, firstLook: true });
  assert.equal(t.headline, 'Started tracking this story · check again later to see rewatches');
});

test('banner always reminds to reload', () => {
  assert.equal(bannerText({ newlyFlagged: [], total: 0, firstLook: false }).hint,
    'Reload instagram.com before your next check — reopening “Seen by” without reloading shows a saved copy.');
});

test('banner belongs only on story pages', () => {
  assert.equal(isStoryPage('/stories/someone/4033005165002256399/'), true);
  assert.equal(isStoryPage('/stories/someone/'), true);
  assert.equal(isStoryPage('/'), false);
  assert.equal(isStoryPage('/someone/'), false);
});

test('repeat rewatchers show how many times', () => {
  const t = bannerText({ newlyFlagged: v(['ali', 'sara']), total: 2, firstLook: false, counts: { 0: 3, 1: 1 } });
  assert.deepEqual(t.names, ['ali ×3', 'sara']);
});
