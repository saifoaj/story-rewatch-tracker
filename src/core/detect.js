/** @typedef {{ id: string, username: string }} Viewer */
/** @typedef {{
 *   storyId: string,
 *   postedAt: number|null,
 *   firstSeenAt: number, lastLookAt: number,
 *   order: string[],
 *   names: Record<string, string>,
 *   rewatched: Record<string, number>,      // id -> ms when first flagged
 *   rewatchCount?: Record<string, number>   // id -> number of looks they were flagged in
 * }} StoryState */

/**
 * How many separate looks caught this person rewatching. A lower bound: several
 * rewatches between two looks show up as one. States saved before counts existed
 * count each flagged person as one.
 * @param {StoryState|null} state
 * @param {string} id
 */
export function countOf(state, id) {
  if (!state) return 0;
  return state.rewatchCount?.[id] ?? (id in state.rewatched ? 1 : 0);
}

/**
 * Compare one look at a story's viewer list against the state from before the look.
 *
 * A viewer is flagged as a rewatch when they are now above someone who was above
 * them before. View times only move later, so that can only happen if they watched
 * again. On a partial look (not every page loaded), anyone missing from the look
 * is below everyone in it, because the look is always the top of the list.
 * That last rule only holds within one snapshot, so it applies only to the first
 * `firstPageLength` viewers (the first page); later pages were fetched later, and
 * someone missing from all pages may simply have jumped above them in between.
 *
 * @param {StoryState|null} baseline
 * @param {{ storyId: string, viewers: Viewer[], complete: boolean, postedAt: number|null,
 *           firstPageLength?: number }} look
 * @param {number} now
 * @returns {{ state: StoryState, newlyFlagged: Viewer[] }}
 */
export function evaluateLook(baseline, look, now) {
  const seen = new Set();
  const viewers = look.viewers.filter(v => !seen.has(v.id) && seen.add(v.id));
  const lookPos = new Map(viewers.map((v, i) => [v.id, i]));

  const oldOrder = baseline ? baseline.order : [];
  const snapshotLength = look.firstPageLength ?? viewers.length;
  const newlyFlagged = [];
  for (const v of viewers) {
    const before = oldOrder.indexOf(v.id);
    if (before === -1) continue;
    const pos = lookPos.get(v.id);
    const absentCountsAsBelow = !look.complete && pos < snapshotLength;
    const jumped = oldOrder.slice(0, before).some(aboveId => {
      const p = lookPos.get(aboveId);
      return p === undefined ? absentCountsAsBelow : p > pos;
    });
    if (jumped) newlyFlagged.push(v);
  }

  const rewatched = { ...(baseline ? baseline.rewatched : {}) };
  for (const v of newlyFlagged) if (!(v.id in rewatched)) rewatched[v.id] = now;

  // Counted against the baseline, so re-evaluating a look as more pages load
  // never counts the same look twice.
  const rewatchCount = {};
  for (const id of Object.keys(rewatched)) rewatchCount[id] = countOf(baseline, id);
  for (const v of newlyFlagged) rewatchCount[v.id] += 1;

  const names = { ...(baseline ? baseline.names : {}) };
  for (const v of viewers) names[v.id] = v.username;

  const order = [...lookPos.keys(), ...oldOrder.filter(id => !lookPos.has(id))];

  return {
    state: {
      storyId: look.storyId,
      postedAt: look.postedAt ?? (baseline ? baseline.postedAt : null),
      firstSeenAt: baseline ? baseline.firstSeenAt : now,
      lastLookAt: now,
      order,
      names,
      rewatched,
      rewatchCount,
    },
    newlyFlagged,
  };
}
