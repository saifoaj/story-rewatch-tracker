import { numberStories, rollupByPerson } from '../core/stories.js';

/** @typedef {import('../core/detect.js').StoryState} StoryState */

/** "2", "1 and 3", "1, 2 and 3" */
export function listNumbers(numbers) {
  if (numbers.length <= 1) return numbers.join('');
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

/**
 * Everything the popup shows, as plain data.
 * @param {StoryState[]} stories  already pruned
 */
export function popupView(stories) {
  if (!stories.length) return { empty: true, stories: [], people: [] };
  const numbered = numberStories(stories);
  return {
    empty: false,
    stories: numbered.map(s => {
      const ids = Object.keys(s.rewatched);
      return {
        title: `Story ${s.number}`,
        count: ids.length,
        names: ids.map(id => s.names[id] ?? id),
        lastLookAt: s.lastLookAt,
      };
    }),
    people: rollupByPerson(numbered).map(p => ({
      username: p.username,
      text: `rewatched ${listNumbers(p.stories)}`,
    })),
  };
}
