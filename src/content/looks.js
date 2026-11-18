import { evaluateLook } from '../core/detect.js';

/** @typedef {import('../core/detect.js').StoryState} StoryState */
/** @typedef {import('../core/detect.js').Viewer} Viewer */
/** @typedef {import('../page/parse.js').ViewerPage} ViewerPage */

/** A later page arriving this long after the look's previous page is ignored. */
export const MAX_PAGE_GAP_MS = 60 * 1000;

/**
 * Tracks "looks": one opening of a story's viewer list. The first page starts a
 * look and fixes its baseline (the stored state from before the look). Later pages
 * extend it, and every page is compared against that same baseline. Pages are
 * handled one at a time, in arrival order. A later page that arrives long after the
 * previous one (e.g. scrolling a cached list hours later) is ignored, because the
 * list has changed in between.
 *
 * @param {{ loadStory: (id: string) => Promise<StoryState|null>,
 *           saveStory: (s: StoryState) => Promise<void>,
 *           now?: () => number }} deps
 * @returns {(page: ViewerPage) => Promise<{ state: StoryState, newlyFlagged: Viewer[], firstLook: boolean } | null>}
 */
export function createLookTracker({ loadStory, saveStory, now = () => Date.now() }) {
  /** @type {Map<string, { baseline: StoryState|null, viewers: Viewer[], postedAt: number|null,
   *                       firstPageLength: number, lastPageAt: number }>} */
  const looks = new Map();
  let queue = Promise.resolve();

  async function handle(page) {
    const at = now();
    let look = looks.get(page.storyId);
    if (page.isFirstPage) {
      look = {
        baseline: await loadStory(page.storyId),
        viewers: [],
        postedAt: page.postedAt,
        firstPageLength: new Set(page.viewers.map(v => v.id)).size,
        lastPageAt: at,
      };
      looks.set(page.storyId, look);
    } else if (!look || at - look.lastPageAt > MAX_PAGE_GAP_MS) {
      looks.delete(page.storyId);
      return null;
    }
    look.viewers.push(...page.viewers);
    look.lastPageAt = at;

    const result = evaluateLook(
      look.baseline,
      {
        storyId: page.storyId,
        viewers: look.viewers,
        complete: page.isLastPage,
        postedAt: look.postedAt,
        firstPageLength: look.firstPageLength,
      },
      at,
    );
    await saveStory(result.state);
    return { ...result, firstLook: look.baseline === null };
  }

  return page => {
    const run = queue.then(() => handle(page));
    queue = run.catch(() => {});
    return run;
  };
}
