// The Streak tab, the Memory Log, and the form for logging family time.
import { ask, say } from './ask.js';
import { findGame } from './data.js';
import { weeksWords } from './finish.js';
import { allMemories, dateWords, deleteMemory, findMemory, getPhoto, getStreak, saveMemory, today } from './memories.js';
import { shrinkPhoto } from './photo.js';
import { backButton, esc } from './util.js';

const PAGE = 20;

export function streakCard() {
  const { current, best, thisWeek, recent } = getStreak();
  const title = ['Start your family streak', 'Your streak has started!'][current] ?? `${weeksWords(current)} in a row`;
  const nudge = thisWeek > 0
    ? `This week: ${thisWeek} ${thisWeek === 1 ? 'connection' : 'connections'}.`
    : current > 0 ? 'Play something together by Sunday to keep it going.' : 'Play something together this week, then log it.';
  return `
    <section class="streak-card">
      <h2>${title}</h2>
      <p>${nudge}${best > 0 ? ` Best streak: ${weeksWords(best)}.` : ''}</p>
      <div class="weeks" role="img" aria-label="${recent.filter(Boolean).length} of the last 8 weeks had family time">
        ${recent.map((counted, i) => `<span class="${counted ? 'counted' : ''}${i === 7 ? ' now' : ''}"></span>`).join('')}
      </div>
      <p class="weeks-label" aria-hidden="true"><span>7 weeks ago</span><span>This week</span></p>
      <a class="pick-button" href="#/log">Log family time</a>
    </section>`;
}

export function renderStreak(root) {
  let shown = PAGE;
  const links = [];       // Photo addresses to let go of when leaving.

  root.innerHTML = `
    <header class="bar-header tab-header" style="--accent:#FFC928"><h1>Family streak</h1></header>
    <div class="page">
      ${streakCard()}
      <h2 class="section-title">Memory Log</h2>
      <ul class="memory-list" id="memories"></ul>
      <button type="button" class="second-button" id="more">Show older memories</button>
    </div>`;
  const list = root.querySelector('#memories');

  // Load each photo only when it is about to scroll into view.
  const watcher = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(async ({ target }) => {
      watcher.unobserve(target);
      const photo = await getPhoto(target.dataset.photo);
      if (!photo || !target.isConnected) return;
      const url = URL.createObjectURL(photo);
      links.push(url);
      target.src = url;
    });
  }, { rootMargin: '600px' });

  const row = (memory) => `
    <li><a class="memory" href="#/log/${esc(memory.id)}">
      ${memory.hasPhoto ? `<img data-photo="${esc(memory.id)}" alt="Photo from ${esc(memory.title)}">` : ''}
      <span class="memory-title">${esc(findGame(memory.gameId)?.icon ?? '💛')} ${esc(memory.title)}</span>
      <span class="memory-date">${esc(dateWords(memory.date))}</span>
      ${memory.note ? `<span class="memory-note">${esc(memory.note)}</span>` : ''}
    </a></li>`;

  function drawMore(from) {
    const memories = allMemories();
    list.insertAdjacentHTML('beforeend', memories.slice(from, shown).map(row).join(''));
    list.querySelectorAll('img:not([src])').forEach((image) => watcher.observe(image));
    root.querySelector('#more').hidden = shown >= memories.length;
  }

  if (allMemories().length === 0) {
    list.outerHTML = '<p>Nothing here yet. Games, walks, long talks and big dinners all count.</p>';
    root.querySelector('#more').hidden = true;
  } else {
    drawMore(0);
  }
  root.querySelector('#more').addEventListener('click', () => {
    const from = shown;
    shown += PAGE;
    drawMore(from);
  });

  return () => {
    watcher.disconnect();
    links.forEach((url) => URL.revokeObjectURL(url));
  };
}

export async function renderLog(root, { id, query, go, goBack, isCurrent }) {
  const old = id ? findMemory(id) : null;
  if (id && !old) return false;
  const game = findGame(query.get('game'));
  const oldPhoto = old?.hasPhoto ? await getPhoto(id) : null;
  if (!isCurrent()) return true;

  let photo;              // undefined: unchanged, null: removed, Blob: new.
  let photoUrl = null;

  root.innerHTML = `
    <header class="bar-header" style="--accent:#FFC928">
      ${backButton}
      <h1>${old ? 'Edit memory' : 'Log family time'}</h1>
    </header>
    <form class="page tool-page log-form" id="log">
      <div><label for="title">What did you do together?</label>
        <input id="title" required maxlength="60" autocomplete="off" autocapitalize="sentences" value="${esc(old?.title ?? game?.name ?? query.get('title') ?? '')}" placeholder="Evening walk"></div>
      <div><label for="date">When?</label>
        <input id="date" type="date" required max="${today()}" value="${esc(old?.date ?? today())}"></div>
      <div><label for="note">Anything to remember? (optional)</label>
        <textarea id="note" rows="3" maxlength="2000" autocapitalize="sentences">${esc(old?.note ?? '')}</textarea></div>
      <div>
        <img class="photo-preview" id="preview" alt="Your photo" hidden>
        <div class="add-row">
          <label class="second-button half" id="photo-label">
            <span id="photo-words"></span>
            <input type="file" id="photo" accept="image/*" class="file-input">
          </label>
          <button type="button" class="second-button" id="no-photo">Remove</button>
        </div>
      </div>
      ${old ? '<button type="button" class="quiet-button" id="delete">Delete this memory</button>' : ''}
    </form>
    <div class="action-bar"><button type="submit" form="log" class="pick-button" id="save">Save</button></div>`;

  const save = root.querySelector('#save');
  const preview = root.querySelector('#preview');

  function showPhoto(blob) {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = blob ? URL.createObjectURL(blob) : null;
    if (photoUrl) preview.src = photoUrl;
    else preview.removeAttribute('src');
    preview.hidden = !photoUrl;
    root.querySelector('#no-photo').hidden = !photoUrl;
    root.querySelector('#photo-words').textContent = photoUrl ? 'Change photo' : 'Add a photo (optional)';
  }
  showPhoto(oldPhoto);

  root.querySelector('#photo').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    save.disabled = true;
    try {
      photo = await shrinkPhoto(file);
      if (isCurrent()) showPhoto(photo);
    } catch (error) {
      console.error('Could not open the photo', error);
      say('That photo couldn\'t be opened. Try a different one.');
    }
    save.disabled = false;
  });
  root.querySelector('#no-photo').addEventListener('click', () => {
    photo = null;
    showPhoto(null);
  });

  root.querySelector('#delete')?.addEventListener('click', async () => {
    const answer = await ask({
      title: 'Delete this memory?',
      text: 'Its note and photo will be gone for good.',
      choices: [{ id: 'delete', label: 'Delete it' }, { id: 'keep', label: 'Keep it', quiet: true }],
    });
    if (answer !== 'delete') return;
    await deleteMemory(id);
    say('Memory deleted.');
    goBack();
  });

  root.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = root.querySelector('#title').value.trim();
    if (!title) {
      root.querySelector('#title').value = '';
      root.querySelector('form').reportValidity();
      return;
    }
    save.disabled = true;
    try {
      await saveMemory({
        ...(old ? { id } : { gameId: game?.id ?? null }),
        title,
        date: root.querySelector('#date').value,
        note: root.querySelector('#note').value.trim(),
      }, photo);
    } catch (error) {
      console.error('Could not save the memory', error);
      say('This phone couldn\'t save it. Check that it has free space.');
      save.disabled = false;
      return;
    }
    if (old) {
      say('Memory saved.');
      goBack();
    } else {
      say(`Logged! Your streak is ${weeksWords(getStreak().current)}.`);
      go('#/streak', { replace: true });
    }
  });

  return () => { if (photoUrl) URL.revokeObjectURL(photoUrl); };
}
