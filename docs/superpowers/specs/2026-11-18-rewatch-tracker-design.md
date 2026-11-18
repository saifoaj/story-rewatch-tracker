# Story Rewatch Tracker — Design

Date: 2026-11-18
Status: Approved 2026-11-18

## Intent

Find out who rewatched my Instagram stories, out of curiosity. My stories reach a
couple hundred viewers at most. Zero risk to my account matters more than being
notified in real time.

## How the signal works (agreed)

- The viewer list shows each person once, ordered by their **most recent** view,
  newest first. (Confirmed in the app; the website still needs checking, see step 1.)
- View times only ever move later. So if person X was below person Y at an earlier
  look and is now above Y, X must have watched again. That's a guaranteed rewatch.
- Some rewatches can't be seen, and I'm fine with that: someone who first watches
  and rewatches between two looks, and someone already at the top who rewatches
  before anyone else watches.
- So the more often I look, especially in the first few hours, the more rewatches
  are caught.

## Approaches considered

| | What | Verdict |
|---|---|---|
| A | Scheduled browser script that checks hourly and pings me | Rejected: small but real ban risk, and the Mac must stay awake |
| B | Claude in Chrome / computer use on a schedule | Rejected: paid per check, slow, reads screenshots unreliably |
| C | Unofficial Instagram API library | Rejected: highest ban risk |
| **D** | **Passive Chrome extension that only reads what I open myself** | **Chosen: no automation, so no added risk; trade-off: no pings** |

## Goals

- When I open a story's viewer list on instagram.com in Chrome, the extension
  records the order and tells me who rewatched since my last look.
- Keep a running tally per story, so finds from earlier looks are never lost.
- Work with a partial scroll: whatever part of the list I scroll through counts.
- Handle several stories posted at once. Each one has its own viewer list, so
  each is tracked separately, and the popup also rolls them up per person
  (e.g. "ali: rewatched 1 and 3").

## Non-goals

- Pings or notifications of any kind.
- Doing anything on its own: no scheduled checks, no clicking, no scrolling.
- The mobile app, other browsers, multiple Instagram accounts.
- Counting how many times or when someone rewatched.

## Anti-goals (a failure even if it works)

- Any request to Instagram that the page wouldn't have made anyway.
- Any data leaving my computer.
- False positives: flagging someone who didn't really rewatch.

## Design

**Reading the list.** Instagram's page already downloads the viewer list when I
open it. The extension listens to those responses inside the page and reads the
viewer IDs and usernames in order. It never makes requests of its own. If that
isn't possible, it falls back to reading the names on screen.

**One "look"** = one opening of a story's viewer list. As I scroll and more
viewers load, the look's ordered list (always the top N, unbroken) grows.

**Getting there:** click my own profile picture (the one with the story ring) on
instagram.com, then open "Seen by" on each story.

**Stored state per story** (`chrome.storage.local`, keyed by the story's own
ID, so each of several simultaneous stories stands alone): the last
known order of everyone seen so far, plus the set of people flagged as rewatched.

**Detection, against the state from before this look started:**
- Anyone in the look who isn't in the stored order yet is a first-time viewer. No flag.
- Anyone in the look who is now above someone they were below in the stored order
  gets flagged. People missing from a partial look count as below everyone in it,
  since the look is always the top of the list.
- This stays correct with partial looks and merged history. Every ordering in the
  state was true at some point, and view times only increase, so any inversion
  means a real rewatch.

**Updating the state after a look:** the new order is this look's list, followed
by everyone else from the stored order in their previous relative order.

**What I see:**
- On instagram.com, a small banner over the viewer list: "3 rewatched since your
  last look · 11 total on this story", with the names.
- The extension popup: today's stories in posting order (1, 2, 3...), each
  with its total rewatch count, names, and the time of its last look, plus a
  per-person rollup across all of them.

**Cleanup:** delete a story's data 48 hours after it was first seen.

## Constraints

- Desktop Chrome, instagram.com, the account I'm already signed into.
- Chrome extension (Manifest V3), plain JavaScript, no build step. *(my call)*

## Left to the builder

- **Step 1, before writing logic:** confirm that instagram.com shows my story's
  viewer list, that it uses the same most-recent-first order as the app (test with
  a second account), and find out how the page loads it: which request, response
  shape, and paging. Also check whether opening one story's list loads the
  others' too; if so, a single look covers all of them.
- Banner and popup styling.
- How to tell when a look ends (viewer list closed vs. new pages loading). It
  doesn't matter much, as long as each look is compared to the state from before
  it started.
