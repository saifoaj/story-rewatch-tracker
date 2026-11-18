/** @typedef {import('../core/detect.js').StoryState} StoryState */

const PREFIX = 'story:';
const key = id => PREFIX + id;

/** @returns {Promise<StoryState|null>} */
export async function loadStory(id) {
  const got = await chrome.storage.local.get(key(id));
  return got[key(id)] ?? null;
}

/** @param {StoryState} state */
export async function saveStory(state) {
  await chrome.storage.local.set({ [key(state.storyId)]: state });
}

/** @returns {Promise<StoryState[]>} */
export async function listStories() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(PREFIX)).map(([, v]) => v);
}

/** @param {string[]} ids */
export async function removeStories(ids) {
  if (ids.length) await chrome.storage.local.remove(ids.map(key));
}
