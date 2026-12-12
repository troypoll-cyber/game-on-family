// Dream Board. Three boxes that save to the Memory Log as one entry.
import { say } from '../ask.js';
import { allMemories, dateWords, saveMemory, today } from '../memories.js';
import { esc, store } from '../util.js';
import { playHeader } from './shared.js';

const BOXES = [
  ['one', 'In 1 year', 'A weekend away, just us'],
  ['five', 'In 5 years', 'A home with a big garden'],
  ['ten', 'In 10 years', 'See the northern lights'],
  ['step', 'One small step this week', 'Pick the weekend'],
];

export function renderDreams(root, { game, color, go }) {
  // What you type is kept, so a phone call can't lose it.
  const draft = store.get('dreams', {});
  const older = allMemories().filter((memory) => memory.gameId === game.id);

  root.innerHTML = `
    ${playHeader(game, color)}
    <form class="page tool-page log-form" id="dreams">
      <p class="hint">Talk about each one first. Then write down the dreams you both love.</p>
      ${BOXES.map(([id, label, example]) => `
        <div><label for="${id}">${label}</label>
          <textarea id="${id}" rows="3" maxlength="400" autocapitalize="sentences" placeholder="${example}">${esc(draft[id] ?? '')}</textarea></div>`).join('')}
      <p class="problem" id="problem" role="alert"></p>
      ${older.length ? `
        <div><h2>Look back</h2>
          ${older.map((memory) => `<a class="quiet-button" href="#/log/${esc(memory.id)}">${esc(dateWords(memory.date))}</a>`).join('')}</div>` : ''}
    </form>
    <div class="action-bar"><button type="submit" form="dreams" class="pick-button" id="save">Save to Memory Log</button></div>`;

  const form = root.querySelector('form');
  form.addEventListener('input', (event) => {
    draft[event.target.id] = event.target.value;
    store.set('dreams', draft);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const problem = root.querySelector('#problem');
    const note = BOXES
      .map(([id, label]) => [label, (draft[id] ?? '').trim()])
      .filter(([, words]) => words)
      .map(([label, words]) => `${label}: ${words}`)
      .join('\n\n');
    if (!note) {
      problem.textContent = 'Write down at least one dream first.';
      return;
    }
    const save = root.querySelector('#save');
    save.disabled = true;
    try {
      await saveMemory({ date: today(), title: 'Our Dream Board', gameId: game.id, note });
    } catch (error) {
      console.error('Could not save the dreams', error);
      problem.textContent = 'This phone couldn\'t save it. Check that it has free space.';
      save.disabled = false;
      return;
    }
    store.set('dreams', {});
    say('Your dreams are saved.');
    go('#/streak', { replace: true });
  });
  return undefined;
}
