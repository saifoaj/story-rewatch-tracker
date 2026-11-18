import { withTimes } from '../core/stories.js';

/** @typedef {import('../core/detect.js').Viewer} Viewer */

const HOST_ID = 'rewatch-tracker-banner';

/** The banner only makes sense inside the story viewer; it closes itself elsewhere. */
export function isStoryPage(pathname) {
  return pathname.startsWith('/stories/');
}

/**
 * The banner's words, kept apart from the DOM so they can be tested.
 * @param {{ newlyFlagged: Viewer[], total: number, firstLook: boolean,
 *           counts?: Record<string, number> }} look
 * @returns {{ headline: string, names: string[], hint: string }}
 */
export function bannerText({ newlyFlagged, total, firstLook, counts = {} }) {
  const n = newlyFlagged.length;
  let headline;
  if (firstLook) headline = 'Started tracking this story · check again later to see rewatches';
  else if (n === 0) headline = `No new rewatches since your last look · ${total} total on this story`;
  else headline = `${n} rewatched since your last look · ${total} total on this story`;
  return {
    headline,
    names: newlyFlagged.map(v => withTimes(v.username, counts[v.id] ?? 1)),
    hint: 'Reload instagram.com before your next check — reopening “Seen by” without reloading shows a saved copy.',
  };
}

const STYLE = `
  :host { all: initial; }
  .card {
    position: fixed; top: 16px; left: 16px;
    z-index: 2147483647; max-width: min(360px, calc(100vw - 32px));
    background: #fff; color: #111; border-radius: 12px; padding: 12px 40px 12px 16px;
    box-shadow: 0 8px 28px rgba(0,0,0,.35);
    font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .headline { font-weight: 600; }
  .names { margin: 6px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 10px; }
  .names li { color: #0064e0; }
  .hint { margin-top: 8px; font-size: 12px; color: #666; }
  button {
    position: absolute; top: 8px; right: 8px; width: 24px; height: 24px;
    border: 0; background: transparent; font-size: 18px; line-height: 1; color: #666; cursor: pointer;
  }
`;

/**
 * Show (or replace) the banner at the top of the page.
 * @param {{ newlyFlagged: Viewer[], total: number, firstLook: boolean }} look
 */
export function showBanner(look) {
  const { headline, names, hint } = bannerText(look);
  document.getElementById(HOST_ID)?.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = STYLE;
  const card = document.createElement('div');
  card.className = 'card';
  card.setAttribute('role', 'status');

  const h = document.createElement('div');
  h.className = 'headline';
  h.textContent = headline;
  card.append(h);

  if (names.length) {
    const list = document.createElement('ul');
    list.className = 'names';
    for (const name of names) {
      const li = document.createElement('li');
      li.textContent = name;
      list.append(li);
    }
    card.append(list);
  }

  const hintEl = document.createElement('div');
  hintEl.className = 'hint';
  hintEl.textContent = hint;
  card.append(hintEl);

  const close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  close.addEventListener('click', () => host.remove());
  card.append(close);

  root.append(style, card);
  document.documentElement.append(host);

  // Instagram changes pages without reloading, so check the address now and then
  // and close the banner once the story viewer is gone.
  const watch = setInterval(() => {
    if (!host.isConnected) clearInterval(watch);
    else if (!isStoryPage(location.pathname)) { host.remove(); clearInterval(watch); }
  }, 500);
}
