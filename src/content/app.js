import { parseViewerPage } from '../page/parse.js';
import { pruneStories } from '../core/stories.js';
import { createLookTracker } from './looks.js';
import { loadStory, saveStory, listStories, removeStories } from './store.js';
import { showBanner } from './banner.js';

const track = createLookTracker({ loadStory, saveStory });
const pruned = listStories()
  .then(stories => removeStories(pruneStories(stories, Date.now()).removeIds))
  .catch(() => {});

/**
 * Handle one viewer-list response forwarded from the page.
 * @param {string} url
 * @param {unknown} body
 * @param {string|null} maxId
 */
export async function handle(url, body, maxId) {
  const page = parseViewerPage(url, body, maxId);
  if (!page) return;
  await pruned;
  const result = await track(page);
  if (!result) return;
  showBanner({
    newlyFlagged: result.newlyFlagged,
    total: Object.keys(result.state.rewatched).length,
    firstLook: result.firstLook,
    counts: result.state.rewatchCount,
  });
}
