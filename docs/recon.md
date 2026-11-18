# Recon: how instagram.com loads story viewers (2026-11-18)

Observed in desktop Chrome, signed in, with two active stories (one public, one Close Friends).

## Answers

1. **Does "Seen by" exist on the web?** Yes. Click your own profile picture
   (top right of the home feed) to open your story; "Seen by N" is at the bottom
   left of each story and opens a "Viewers" dialog.
2. **How the list loads:**
   - `POST https://www.instagram.com/api/v1/media/<mediaId>/list_reel_media_viewer/`
     via **XMLHttpRequest** (not fetch).
   - Request body (form-encoded): `include_blacklist_sample=true`, plus `max_id=<cursor>`
     on every page after the first, plus CSRF fields (`fb_dtsg`, `jazoest`) that we
     never read or store.
   - Pages: first 20 viewers, then 50 per page. For 123 viewers the cursors were
     (none) → `"20"` → `"70"` → `"120"`; the last page (3 viewers) had `next_max_id: null`.
   - Response keys: `next_max_id`, `user_count`, `total_viewer_count`, `users`,
     `viewers`, `reactions`, `status`; the **first page only** also has `updated_media`.
   - `users[]`: `pk`, `pk_id`, `id` (all the same numeric string), `username`,
     `full_name`, … `viewers[]`: `{ user: {pk, username, …}, has_liked, reply_text,
     is_spam_viewer }`, same order as `users[]`.
   - **No per-view timestamp** anywhere, so order is the only signal (as designed).
   - `updated_media` has `id` = `<mediaId>_<ownerId>` and `expiring_at` (unix seconds).
     `taken_at` wasn't visible; posted time = `expiring_at - 86400`.
3. **Reopening "Seen by" sends no new request.** Within one page load the list is
   cached, both when you close and reopen it and when you scroll back through it.
   **A fresh look needs a page reload** (or a new tab).
4. **Each story has its own list and its own request**, keyed by that story's media ID.
   Opening one doesn't load the others.
5. **Rewatch order on the web:** not tested. Saif confirmed it in the app and chose
   to skip the second-account test (they'll report back if it doesn't hold).

## Values the code uses

- URL regex: `/\/api\/v1\/media\/(\d+)\/list_reel_media_viewer\/?/`
- Story ID: capture group 1 of that regex.
- First page: the request body has no `max_id`. Last page: `next_max_id` is `null` or missing.
- Viewers, in order: `users[]` → `{ id: String(pk), username }`.
- Posted time (ms): `(updated_media.expiring_at - 86400) * 1000` when present, else `null`.
- Intercept XHR (and fetch, in case Instagram switches); strip an optional
  `for (;;);` prefix before parsing JSON.
