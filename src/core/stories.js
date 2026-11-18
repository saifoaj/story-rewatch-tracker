/** @typedef {import('./detect.js').StoryState} StoryState */

export const MAX_AGE_MS = 48 * 60 * 60 * 1000;

/** "ali" for one rewatch, "ali ×3" for three. */
export function withTimes(name, count) {
  return count > 1 ? `${name} ×${count}` : name;
}

/**
 * Split stories into ones to keep and ones first seen more than maxAgeMs ago.
 * @param {StoryState[]} stories
 * @param {number} now
 * @param {number} [maxAgeMs]
 * @returns {{ keep: StoryState[], removeIds: string[] }}
 */
export function pruneStories(stories, now, maxAgeMs = MAX_AGE_MS) {
  const keep = [];
  const removeIds = [];
  for (const s of stories) {
    if (now - s.firstSeenAt > maxAgeMs) removeIds.push(s.storyId);
    else keep.push(s);
  }
  return { keep, removeIds };
}

/**
 * Number stories 1, 2, 3… in posting order (first-seen time when posting time is unknown).
 * @param {StoryState[]} stories
 * @returns {Array<StoryState & { number: number }>}
 */
export function numberStories(stories) {
  const when = s => s.postedAt ?? s.firstSeenAt;
  return [...stories]
    .sort((a, b) => when(a) - when(b))
    .map((s, i) => ({ ...s, number: i + 1 }));
}

/**
 * One row per person who rewatched at least one story, listing which ones.
 * @param {Array<StoryState & { number: number }>} numbered
 * @returns {Array<{ id: string, username: string, stories: number[] }>}
 */
export function rollupByPerson(numbered) {
  const people = new Map();
  for (const s of numbered) {
    for (const id of Object.keys(s.rewatched)) {
      const row = people.get(id) ?? { id, username: s.names[id] ?? id, stories: [] };
      row.stories.push(s.number);
      people.set(id, row);
    }
  }
  return [...people.values()]
    .map(row => ({ ...row, stories: row.stories.sort((a, b) => a - b) }))
    .sort((a, b) => b.stories.length - a.stories.length || a.username.localeCompare(b.username));
}
