// Isolated-world content script. Receives viewer-list responses from
// src/page/intercept.js and hands them, in order, to the app module.
(() => {
  const ready = import(chrome.runtime.getURL('src/content/app.js'));
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== window || !data || data.source !== 'rewatch-tracker') return;
    ready
      .then(app => app.handle(data.url, data.body, data.maxId ?? null))
      .catch(err => console.warn('[rewatch-tracker]', err));
  });
})();
