/** @typedef {{ id: string, username: string }} Viewer */
/** @typedef {{ storyId: string, viewers: Viewer[], isFirstPage: boolean,
 *   isLastPage: boolean, postedAt: number|null }} ViewerPage */

export const VIEWER_URL = /\/api\/v1\/media\/(\d+)\/list_reel_media_viewer\/?/;
const STORY_LIFETIME_S = 86400;

/**
 * Turn one viewer-list response from instagram.com into a ViewerPage.
 * Returns null for anything that doesn't look like one, and never throws.
 *
 * @param {string} url       request URL
 * @param {unknown} body     parsed JSON response
 * @param {string|null} maxId  the request's max_id cursor; null on the first page
 * @returns {ViewerPage|null}
 */
export function parseViewerPage(url, body, maxId) {
  const match = VIEWER_URL.exec(String(url));
  if (!match || !body || typeof body !== 'object' || !Array.isArray(body.users)) return null;

  const viewers = [];
  for (const u of body.users) {
    if (!u || (typeof u.pk !== 'string' && typeof u.pk !== 'number') || typeof u.username !== 'string') return null;
    viewers.push({ id: String(u.pk), username: u.username });
  }

  // A first page must show it positively: no cursor AND the first-page-only
  // `updated_media` block. A page whose cursor we couldn't read is dropped rather
  // than mistaken for a first page.
  const noCursor = maxId == null || maxId === '';
  const hasMedia = !!body.updated_media && typeof body.updated_media === 'object';
  if (noCursor && !hasMedia) return null;

  const expiringAt = hasMedia ? body.updated_media.expiring_at : undefined;
  return {
    storyId: match[1],
    viewers,
    isFirstPage: noCursor,
    isLastPage: body.next_max_id == null || body.next_max_id === '',
    postedAt: typeof expiringAt === 'number' ? (expiringAt - STORY_LIFETIME_S) * 1000 : null,
  };
}
