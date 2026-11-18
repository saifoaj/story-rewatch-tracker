import { listStories, removeStories } from '../content/store.js';
import { pruneStories } from '../core/stories.js';
import { popupView } from './view.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};
const time = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

async function render() {
  const app = document.getElementById('app');
  const { keep, removeIds } = pruneStories(await listStories(), Date.now());
  await removeStories(removeIds);
  const view = popupView(keep, Date.now());

  if (view.empty) {
    app.append(el('div', 'empty', 'No stories tracked yet. Open “Seen by” on your story at instagram.com.'));
    return;
  }

  const stories = el('section');
  stories.append(el('h2', null, 'Stories'));
  for (const s of view.stories) {
    const row = el('div', 'story');
    const head = el('div', 'story-head');
    head.append(
      el('span', 'story-title', s.title),
      el('span', 'meta', `${s.count} rewatched · last look ${time(s.lastLookAt)}`),
    );
    row.append(head);
    if (s.names.length) row.append(el('div', 'names', s.names.join(', ')));
    stories.append(row);
  }
  app.append(stories);

  if (view.people.length) {
    const people = el('section');
    people.append(el('h2', null, 'By person'));
    for (const p of view.people) {
      const row = el('div', 'person');
      row.append(el('span', null, p.username), el('span', 'meta', p.text));
      people.append(row);
    }
    app.append(people);
  }
}

render().catch(err => {
  document.getElementById('app').append(el('div', 'empty', 'Something went wrong reading saved stories.'));
  console.error(err);
});
