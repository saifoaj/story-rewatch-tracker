import { evaluateLook } from '../core/detect.js';

/** @typedef {import('../core/detect.js').StoryState} StoryState */
/** @typedef {import('../core/detect.js').Viewer} Viewer */
/** @typedef {import('../page/parse.js').ViewerPage} ViewerPage */

/**
 * Tracks "looks": one opening of a story's viewer list. The first page starts a
 * look and fixes its baseline (the stored state from before the look). Later pages
 * extend it, and every page is compared against that same baseline. Pages are
 * handled one at a time, in arrival order.
 *
 * @param {{ loadStory: (id: string) => Promise<StoryState|null>,
 *           saveStory: (s: StoryState) => Promise<void>,
 *           now?: () => number }} deps
 * @returns {(page: ViewerPage) => Promise<{ state: StoryState, newlyFlagged: Viewer[], firstLook: boolean } | null>}
 */
export function createLookTracker({ loadStory, saveStory, now = () => Date.now() }) {
  /** @type {Map<string, { baseline: StoryState|null, viewers: Viewer[], postedAt: number|null }>} */
  const looks = new Map();
  let queue = Promise.resolve();

  async function handle(page) {
    let look = looks.get(page.storyId);
    if (page.isFirstPage) {
      look = { baseline: await loadStory(page.storyId), viewers: [], postedAt: page.postedAt };
      looks.set(page.storyId, look);
    } else if (!look) {
      return null;
    }
    look.viewers.push(...page.viewers);

    const result = evaluateLook(
      look.baseline,
      { storyId: page.storyId, viewers: look.viewers, complete: page.isLastPage, postedAt: look.postedAt },
      now(),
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
