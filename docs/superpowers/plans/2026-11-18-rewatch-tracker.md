# Story Rewatch Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Chrome extension that, whenever I open my own story's "Seen by" list on instagram.com, tells me who rewatched since my last look and keeps a running tally per story.

**Architecture:** A main-world content script reads the viewer-list responses that Instagram's page already receives and forwards them to an isolated content script. That script parses them, compares the look against the stored order from before the look started, saves the merged state to `chrome.storage.local`, and draws a banner. A popup lists the retained stories and a per-person rollup. All comparison logic lives in pure ES modules tested with `node --test`.

**Tech Stack:** Chrome Manifest V3, plain JavaScript (ES modules), `node:test` on Node 24. No build step, no dependencies.

**Spec:** `docs/superpowers/specs/2026-11-18-rewatch-tracker-design.md`

## Global Constraints

- Manifest V3, plain JS, no build step, no runtime or dev dependencies (tests use `node:test` only).
- Permissions: `storage` only. Content scripts match `https://www.instagram.com/*` only.
- The extension never makes a network request and never changes a response. It only reads responses the page already received.
- No data leaves the computer.
- Delete a story's data 48 hours after it was first seen (`48 * 60 * 60 * 1000` ms).
- Real viewer data is never committed. Fixtures use fake IDs and usernames, and raw captures go in `recon-raw/`, which is gitignored.
- Banner copy: `"{n} rewatched since your last look · {total} total on this story"`, followed by the names. When n is 0: `"No new rewatches since your last look · {total} total on this story"`.
- Key everything by viewer ID, not username, because usernames can change. Store the username for display only.

## Review Focus

1. **A viewer disappears from the list** (they blocked me or deactivated). Everyone they used to be above would look like they jumped them. On a complete look, absent people are ignored (Task 2 test `complete look ignores absent viewers`). On a partial look this stays an accepted, rare false positive.
2. **Pages overlap or repeat an ID**, so the same viewer shows up twice in one look. The first occurrence wins (Task 2 test `duplicate ids keep first position`).
3. **Instagram changes the response shape.** The parser returns `null` and nothing gets written, so there's no crash and no bogus flags (Task 3 test `returns null for unrelated body`).
4. **Pages from two stories arrive interleaved**, or a later page arrives with no open look. Looks are keyed by story ID, and an orphan later page is ignored (Task 5, manual step 6).
5. **Reopening "Seen by" is served from cache with no new request.** No banner should claim a fresh look. Recon (Task 1) finds out whether this happens. If it does, the banner shows only for real network loads (Task 5, manual step 7).

## Shared types (JSDoc, used across tasks)

```js
/** @typedef {{ id: string, username: string }} Viewer */
/** @typedef {{
 *   storyId: string,
 *   postedAt: number|null,              // ms epoch, if recon finds it
 *   firstSeenAt: number, lastLookAt: number,
 *   order: string[],                    // viewer ids, newest first, last known
 *   names: Record<string, string>,      // id -> username
 *   rewatched: Record<string, number>   // id -> ms when first flagged
 * }} StoryState */
/** @typedef {{ storyId: string, viewers: Viewer[], isFirstPage: boolean,
 *   isLastPage: boolean, postedAt: number|null }} ViewerPage */
```

## File map

```
manifest.json
package.json                 # {"type":"module","scripts":{"test":"node --test"}}
.gitignore                   # recon-raw/, .DS_Store
docs/recon.md                # Task 1 findings
src/core/detect.js           # evaluateLook (pure)
src/core/stories.js          # pruneStories, numberStories, rollupByPerson (pure)
src/page/parse.js            # parseViewerPage (pure)
src/page/intercept.js        # MAIN world: forwards matching responses
src/content/main.js          # isolated world: looks, storage, banner
src/content/store.js         # chrome.storage.local wrapper
src/content/banner.js        # shadow-DOM banner
src/popup/popup.html, popup.js
test/detect.test.js, test/stories.test.js, test/parse.test.js
test/fixtures/*.json         # sanitized
```

---

### Task 1: Recon on instagram.com (with you)

This is done in your real Chrome, where you're signed in: Claude in Chrome reads the network requests, and you handle the second account. **Stop and report back if** the website has no viewer list, or if its order doesn't move a rewatcher to the top.

**Files:**
- Create: `docs/recon.md`, `test/fixtures/viewers-first-page.json`, `test/fixtures/viewers-next-page.json`, `test/fixtures/unrelated.json`

- [ ] **Step 1:** With an active story, open instagram.com, click my own profile picture, and confirm a "Seen by" control opens a list of viewers.
- [ ] **Step 2:** Open "Seen by" and scroll to the bottom. Record:
  - the request URL pattern, and whether it uses fetch or XHR
  - the paging parameter (expected: `max_id`) and how the last page is signaled (expected: no `next_max_id`)
  - where the viewer ID and username live (expected: `users[].pk` and `users[].username`)
  - where the story's media ID is
  - whether a posted-at time (`taken_at`) is present
- [ ] **Step 3:** Close "Seen by" and reopen it. Does it send a new request?
- [ ] **Step 4:** With two or more stories active: does opening story 1's list also load story 2's?
- [ ] **Step 5:** Order test. The second account views the story. Wait until someone else has viewed after it, so it's no longer at the top. The second account rewatches. Reopen "Seen by" on the web and confirm the second account is now at the top.
- [ ] **Step 6:** Save raw responses to `recon-raw/` (gitignored). Write sanitized fixtures: same structure, with IDs `"1001"`, `"1002"`… and usernames `user_a`, `user_b`…. `viewers-first-page.json` has 3 users and a next cursor. `viewers-next-page.json` has 2 users and no cursor. `unrelated.json` is any other Instagram API body captured in the same session.
- [ ] **Step 7:** Write `docs/recon.md` with the answers to steps 1–5, the exact URL regex for `intercept.js`, and the field paths. Delete `recon-raw/`.

### Task 2: Detection core

**Files:**
- Create: `package.json`, `.gitignore`, `src/core/detect.js`, `test/detect.test.js`

**Interfaces:**
- Produces: `evaluateLook(baseline: StoryState|null, look: {storyId, viewers: Viewer[], complete: boolean, postedAt: number|null}, now: number): {state: StoryState, newlyFlagged: Viewer[]}`

**Rule:** Viewer x in the look is flagged if x is in `baseline.order` and there is some y earlier than x in `baseline.order` where y is either (a) later than x in the look, or (b) absent from the look while `look.complete === false`. `newlyFlagged` is in look order. The new `order` is the look's IDs (first occurrence only) followed by the baseline IDs not in the look, in baseline order. `rewatched` is the baseline's map plus the newly flagged at `now`, keeping the earlier time where one already exists. Also update `names`, set `lastLookAt = now`, keep `firstSeenAt` (or set it to `now` when there's no baseline), and set `postedAt = look.postedAt ?? baseline.postedAt`.

- [ ] **Step 1:** Run `git init`, then create `package.json` and `.gitignore` as in the file map.
- [ ] **Step 2: Write failing tests** in `test/detect.test.js`. Use the helper `v = ids => ids.map(id => ({id, username: 'u' + id}))` and build each baseline with `evaluateLook(null, {storyId:'s', viewers: v(ids), complete:true, postedAt:null}, 1).state`.

```js
const flagged = r => r.newlyFlagged.map(x => x.id);
test('first look flags nobody', () => { const r = evaluateLook(null, look(['C','B','A']), 1);
  assert.deepEqual(flagged(r), []); assert.deepEqual(r.state.order, ['C','B','A']); assert.equal(r.state.firstSeenAt, 1); });
test('rewatcher jumps to top', () => assert.deepEqual(flagged(evaluateLook(base(['C','B','A']), look(['A','C','B']), 2)), ['A']));
test('new viewers above do not flag', () => assert.deepEqual(flagged(evaluateLook(base(['B','A']), look(['D','C','B','A']), 2)), []));
test('partial look: absent counts as below', () => assert.deepEqual(flagged(evaluateLook(base(['A','B','C','X']), look(['E','D','X'], false), 2)), ['X']));
test('complete look ignores absent viewers', () => assert.deepEqual(flagged(evaluateLook(base(['A','B','X']), look(['X'], true), 2)), []));
test('top rewatch is invisible', () => assert.deepEqual(flagged(evaluateLook(base(['A','B']), look(['A','B']), 2)), []));
test('two rewatchers both flagged, look order', () => assert.deepEqual(flagged(evaluateLook(base(['C','B','A']), look(['B','A','C']), 2)), ['B','A']));
test('merged order keeps unseen tail', () => assert.deepEqual(evaluateLook(base(['A','B','C','X']), look(['E','D','X'], false), 2).state.order, ['E','D','X','A','B','C']));
test('duplicate ids keep first position', () => assert.deepEqual(evaluateLook(base(['A','B']), look(['B','A','B']), 2).state.order, ['B','A']));
test('rewatched accumulates and keeps earliest time', () => {
  const s1 = evaluateLook(base(['C','B','A']), look(['A','C','B']), 5).state;
  const s2 = evaluateLook(s1, look(['A','B','C']), 9).state;   // B jumps C; A still top
  assert.deepEqual(s2.rewatched, { A: 5, B: 9 }); });
```
(`look(ids, complete = true)` returns `{storyId:'s', viewers: v(ids), complete, postedAt:null}`.)

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, because `evaluateLook` isn't defined yet.
- [ ] **Step 4:** Implement `evaluateLook` in `src/core/detect.js` per the rule. O(n²) is fine at 200 viewers.
- [ ] **Step 5:** Run `npm test`. Expected: all 10 pass.
- [ ] **Step 6:** Commit: `feat: rewatch detection core`.

### Task 3: Viewer-page parser

**Files:**
- Create: `src/page/parse.js`, `test/parse.test.js`

**Interfaces:**
- Consumes: the field paths and fixtures from `docs/recon.md` (Task 1)
- Produces: `parseViewerPage(url: string, body: unknown): ViewerPage | null`

- [ ] **Step 1: Write failing tests:**
  - **`parses first page`:** the first-page fixture with its recorded URL (no cursor param) gives `isFirstPage: true` and `isLastPage: false`. `viewers` deep-equals the fixture's users, in order, mapped to `{id: String(<id field>), username}`. `storyId` equals the media ID recorded in recon.
  - **`parses last page`:** the next-page fixture with a cursor URL gives `isFirstPage: false`, `isLastPage: true`, and 2 viewers.
  - **`returns null for unrelated body`:** `unrelated.json`, `{}`, and `null` all give `null`.
- [ ] **Step 2:** Run `npm test`. Expected: the 3 new tests fail.
- [ ] **Step 3:** Implement using the field paths from `docs/recon.md`. Any missing or mistyped field returns `null`, never throws. `postedAt` is milliseconds if recon found `taken_at`, otherwise `null`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: parse instagram viewer pages`.

### Task 4: Story bookkeeping

**Files:**
- Create: `src/core/stories.js`, `test/stories.test.js`

**Interfaces:**
- Produces:
  - `pruneStories(stories: StoryState[], now: number, maxAgeMs = 172800000): {keep: StoryState[], removeIds: string[]}`, based on `firstSeenAt`
  - `numberStories(stories: StoryState[]): Array<StoryState & {number: number}>`, sorted by `postedAt ?? firstSeenAt` ascending and numbered from 1
  - `rollupByPerson(numbered): Array<{id, username, stories: number[]}>`, which covers only people with at least one rewatch. Each `stories` list is ascending. Rows are sorted by `stories.length` descending, then by username.

- [ ] **Step 1: Write failing tests:**
  - **`prunes at 48h`:** a story with `firstSeenAt = 0` is kept at `now = 172800000` and removed at `172800001`.
  - **`numbers by postedAt then firstSeenAt`:** three stories `{postedAt:300}`, `{postedAt:null, firstSeenAt:100}`, `{postedAt:200}` get numbers in the order 100→1, 200→2, 300→3.
  - **`rollup groups per person`:** story 1 has `rewatched {A}` and story 2 has `rewatched {A, B}`. Result: `[{id:'A', stories:[1,2]}, {id:'B', stories:[2]}]`, with usernames taken from `names`.
- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3:** Implement the three functions.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: story pruning, numbering, rollup`.

### Task 5: Extension wiring and banner

**Files:**
- Create: `manifest.json`, `src/page/intercept.js`, `src/content/main.js`, `src/content/store.js`, `src/content/banner.js`

**Interfaces:**
- Consumes: `evaluateLook` (Task 2), `parseViewerPage` (Task 3), `pruneStories` (Task 4)
- Produces (`store.js`):
  - `loadStory(id): Promise<StoryState|null>`
  - `saveStory(state): Promise<void>`
  - `listStories(): Promise<StoryState[]>`
  - `removeStories(ids: string[]): Promise<void>`
  - storage keys are `story:<id>`
- Produces (`banner.js`): `showBanner({newlyFlagged: Viewer[], total: number}): void`

**Manifest:**
- name "Story Rewatch Tracker", version `0.1.0`, `permissions: ["storage"]`, `action.default_popup: "src/popup/popup.html"`
- two content scripts on `https://www.instagram.com/*` at `document_start`:
  - `src/page/intercept.js` with `"world": "MAIN"`
  - `src/content/main.js` in the isolated world
- `web_accessible_resources`: `src/core/*.js`, `src/page/parse.js`, `src/content/*.js` for the same match

**Behavior:**
- **`intercept.js`** (no imports): wraps `fetch` and `XMLHttpRequest`. For URLs matching the regex from recon, it reads a clone of the response as JSON and sends `window.postMessage({source: 'rewatch-tracker', url, body}, location.origin)`. It returns the original response untouched, and every failure is swallowed.
- **`main.js`:**
  - Registers the `message` listener synchronously, accepting only messages where `event.source === window` and `data.source === 'rewatch-tracker'`. It buffers those until `import(chrome.runtime.getURL(...))` resolves.
  - Prunes once at startup.
  - Keeps `looks: Map<storyId, {baseline, viewers}>`. A first page loads a fresh baseline from storage and starts a new look. A later page appends its viewers. A later page with no open look is ignored.
  - After each page, it runs `evaluateLook(baseline, {…, complete: page.isLastPage}, Date.now())`, saves the state, and calls `showBanner`.
- **`banner.js`:** a fixed-position, shadow-DOM banner with the exact copy from Global Constraints, the names listed below it, and a close button. It replaces itself on each call.

- [ ] **Step 1:** Write the five files.
- [ ] **Step 2:** Run `npm test`. Expected: still all pass.
- [ ] **Step 3:** In `chrome://extensions`, turn on Developer mode, choose Load unpacked, and select this folder. Expected: no errors on the card.
- [ ] **Step 4:** On instagram.com, open my story's "Seen by". Expected: the banner reads "No new rewatches since your last look · 0 total on this story". In DevTools → Application → Storage, there's a `story:<id>` entry with the viewer order.
- [ ] **Step 5:** In DevTools → Network, confirm the extension added zero requests: the same request count with the extension on and off.
- [ ] **Step 6:** With two stories, open each "Seen by" in turn. Expected: two separate `story:<id>` entries, and each banner counts only its own story.
- [ ] **Step 7:** If recon found that reopening uses cache, reopen "Seen by". Expected: no new banner and no change to the stored state.
- [ ] **Step 8:** Commit: `feat: extension wiring and banner`.

### Task 6: Popup

**Files:**
- Create: `src/popup/popup.html`, `src/popup/popup.js` (`<script type="module">`)

**Interfaces:**
- Consumes: `listStories`, `removeStories` (Task 5); `pruneStories`, `numberStories`, `rollupByPerson` (Task 4)

On open, the popup prunes, then shows:
- one row per story, in number order: "Story {number}", the rewatch count, the names, and "last look {h:mm}"
- a "By person" section from the rollup, e.g. "ali: rewatched 1 and 3"
- the empty state: "No stories tracked yet. Open “Seen by” on your story at instagram.com."

- [ ] **Step 1:** Write the popup.
- [ ] **Step 2:** Reload the extension and open the popup. Expected: it matches the stories stored in Task 5. With storage cleared, it shows the empty-state text.
- [ ] **Step 3:** Commit: `feat: popup with per-story and per-person views`.

### Task 7: End-to-end check with the second account

- [ ] **Step 1:** Open "Seen by" once so the extension records a baseline that includes the second account, below at least one other viewer.
- [ ] **Step 2:** The second account rewatches the story.
- [ ] **Step 3:** Reopen "Seen by". Expected: "1 rewatched since your last look · 1 total on this story", naming the second account. The popup shows it under the story and under "By person".
- [ ] **Step 4:** Reopen "Seen by" again with no new rewatches. Expected: "No new rewatches since your last look · 1 total on this story".
