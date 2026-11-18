// Runs in the page's own world. Reads the viewer-list responses Instagram's page
// already receives and forwards a copy to the extension. It never makes a request
// and never changes a response; any failure here is swallowed.
// Keep RE in sync with VIEWER_URL in src/page/parse.js (this file can't import).
(() => {
  const RE = /\/api\/v1\/media\/\d+\/list_reel_media_viewer\/?/;
  const urls = new WeakMap();

  function maxIdFrom(body) {
    try {
      if (body == null) return null;
      if (typeof body === 'string') return new URLSearchParams(body).get('max_id');
      if (body instanceof URLSearchParams) return body.get('max_id');
      if (body instanceof FormData) {
        const v = body.get('max_id');
        return typeof v === 'string' ? v : null;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function maxIdFromUrl(url) {
    try { return new URL(url, location.href).searchParams.get('max_id'); } catch (e) { return null; }
  }

  function forward(url, requestBody, text) {
    try {
      const body = JSON.parse(String(text).replace(/^for \(;;\);/, ''));
      const maxId = maxIdFrom(requestBody) ?? maxIdFromUrl(url);
      window.postMessage(
        { source: 'rewatch-tracker', url: String(url), maxId, body },
        location.origin,
      );
    } catch (e) { /* ignore */ }
  }

  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    try { urls.set(this, String(url)); } catch (e) { /* ignore */ }
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    try {
      const url = urls.get(this);
      if (url && RE.test(url)) {
        const xhr = this;
        xhr.addEventListener('load', () => {
          try {
            if (xhr.status !== 200) return;
            const t = xhr.responseType;
            const text = t === '' || t === 'text' ? xhr.responseText : t === 'json' ? JSON.stringify(xhr.response) : null;
            if (text != null) forward(url, body, text);
          } catch (e) { /* ignore */ }
        });
      }
    } catch (e) { /* ignore */ }
    return send.apply(this, arguments);
  };

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    const result = originalFetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
      if (url && RE.test(url)) {
        result
          .then(res => { if (res.ok) res.clone().text().then(t => forward(url, init && init.body, t), () => {}); })
          .catch(() => {});
      }
    } catch (e) { /* ignore */ }
    return result;
  };
})();
