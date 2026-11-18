import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseViewerPage } from '../src/page/parse.js';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
const URL_ = 'https://www.instagram.com/api/v1/media/9000000000000000001/list_reel_media_viewer/';

test('parses first page', () => {
  const page = parseViewerPage(URL_, fixture('viewers-first-page'), null);
  assert.deepEqual(page, {
    storyId: '9000000000000000001',
    viewers: [
      { id: '1001', username: 'user_a' },
      { id: '1002', username: 'user_b' },
      { id: '1003', username: 'user_c' },
    ],
    isFirstPage: true,
    isLastPage: false,
    postedAt: (1795076922 - 86400) * 1000,
  });
});

test('parses last page', () => {
  const page = parseViewerPage(URL_, fixture('viewers-next-page'), '3');
  assert.equal(page.isFirstPage, false);
  assert.equal(page.isLastPage, true);
  assert.equal(page.viewers.length, 2);
  assert.equal(page.postedAt, null);
});

test('returns null for unrelated body', () => {
  assert.equal(parseViewerPage(URL_, fixture('unrelated'), null), null);
  assert.equal(parseViewerPage(URL_, {}, null), null);
  assert.equal(parseViewerPage(URL_, null, null), null);
  assert.equal(parseViewerPage('https://www.instagram.com/graphql/query', fixture('viewers-first-page'), null), null);
});

test('a page with no cursor and no updated_media is dropped', () => {
  const { updated_media, ...noMedia } = fixture('viewers-first-page');
  assert.equal(parseViewerPage(URL_, noMedia, null), null);
});
