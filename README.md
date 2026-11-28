# Story Rewatch Tracker

A Chrome extension that tells you who rewatched your Instagram story.

Instagram's "Seen by" list is ordered by each person's most recent view. If someone
was below another viewer at your last check and is above them now, they watched
again. The extension remembers the order each time you open the list and flags
everyone who moved up.

## How it stays safe

- It only reads the viewer list that instagram.com already downloads when you open
  "Seen by". It never sends requests to Instagram, clicks, or scrolls.
- Nothing leaves your computer. Data lives in Chrome's local extension storage and
  is deleted 48 hours after a story is first tracked.
- Permissions: `storage` only, and it runs only on `https://www.instagram.com/*`.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.
3. After pulling new code, click the reload button on the extension's card.

## Use

1. Reload instagram.com. Reopening "Seen by" without a reload shows a saved copy,
   so there's nothing new to compare.
2. Open your story and click **Seen by**. Scroll as far as you like; whatever you
   scroll through counts.
3. A banner shows who rewatched since your last check. The first check of a story
   just starts tracking it.
4. Click the extension's icon to see every live story and a per-person summary,
   e.g. `ali: rewatched 1 (×2) and 3`.

## Limits

- It only knows what's in the lists you open, so check often for best coverage,
  especially in the first few hours.
- Some rewatches can never be seen, such as someone who watches for the first time
  and rewatches between two of your checks.
- Counts like `×2` are a minimum: several rewatches between two checks show as one.
- Chrome on a computer only, not the Instagram app.

## Development

Plain JavaScript with no build step and no dependencies. Tests use Node's built-in
test runner (Node 24):

```bash
npm test
```

- `src/core/`: rewatch detection and story bookkeeping (pure functions)
- `src/page/`: reads the viewer-list responses inside the page
- `src/content/`: stores looks and shows the banner
- `src/popup/`: the toolbar popup
- `docs/`: design, plan, and notes on Instagram's viewer-list responses
