import { numberStories, rollupByPerson, withTimes } from '../core/stories.js';
import { countOf } from '../core/detect.js';

/** @typedef {import('../core/detect.js').StoryState} StoryState */

/** "2", "1 and 3", "1, 2 and 3" */
export function listNumbers(numbers) {
  if (numbers.length <= 1) return numbers.join('');
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

/**
 * Everything the popup shows, as plain data. Only stories still live (posted in
 * the last 24 hours) are shown, so numbers match the story tray.
 * @param {StoryState[]} stories
 * @param {number} now
 */
export function popupView(stories, now) {
  const live = stories.filter(s => now - (s.postedAt ?? s.firstSeenAt) < STORY_LIFETIME_MS);
  if (!live.length) return { empty: true, stories: [], people: [] };
  const numbered = numberStories(live);
  const byNumber = new Map(numbered.map(s => [s.number, s]));
  return {
    empty: false,
    stories: numbered.map(s => {
      const ids = Object.keys(s.rewatched);
      return {
        title: `Story ${s.number}`,
        count: ids.length,
        names: ids.map(id => withTimes(s.names[id] ?? id, countOf(s, id))),
        lastLookAt: s.lastLookAt,
      };
    }),
    people: rollupByPerson(numbered).map(p => ({
      username: p.username,
      text: `rewatched ${listNumbers(p.stories.map(n => {
        const times = countOf(byNumber.get(n), p.id);
        return times > 1 ? `${n} (×${times})` : `${n}`;
      }))}`,
    })),
  };
}
