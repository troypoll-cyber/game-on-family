// Just Us: a corner of the app for husband and wife. #/us is the menu,
// and #/us/dates lists date ideas with filters by budget and type.
import { ask, say } from './ask.js';
import { renderConnect } from './connect.js';
import { renderLove } from './love.js';
import { games, loadList } from './data.js';
import { weeksWords } from './finish.js';
import { getStreak, saveMemory, today } from './memories.js';
import { backButton, esc, randomItem, store } from './util.js';

const PINK = '#FFA9BC';
const header = (title, note = '') => `
  <header class="bar-header" style="--accent:${PINK}">
    ${backButton}
    <h1>${title}</h1>
    ${note ? `<p class="win">${esc(note)}</p>` : ''}
  </header>`;

function renderMenu(root, dates) {
  const forTwo = games.filter((game) => game.modes.includes('date-night')).length;
  root.innerHTML = `
    ${header('<span aria-hidden="true">💛</span> Just Us', 'Dates, games and ideas for the two of you.')}
    <div class="page">
      <nav class="us-menu" aria-label="Just Us">
        <a class="us-link" href="#/us/dates">
          <span class="us-icon" aria-hidden="true">🌙</span>
          <span><span class="us-name">Date ideas</span>
          <span class="us-note">${dates.dates.length} ideas, from free nights at home to bigger plans</span></span>
        </a>
        <a class="us-link" href="#/us/quiz">
          <span class="us-icon" aria-hidden="true">💞</span>
          <span><span class="us-name">Love Languages Quiz</span>
          <span class="us-note">Learn how each of you feels most loved</span></span>
        </a>
        <a class="us-link" href="#/us/connect">
          <span class="us-icon" aria-hidden="true">🌱</span>
          <span><span class="us-name">Stay connected</span>
          <span class="us-note">A question a day, a weekly check-in and love notes</span></span>
        </a>
        <a class="us-link" href="#/games/date-night">
          <span class="us-icon" aria-hidden="true">🎲</span>
          <span><span class="us-name">Games for two</span>
          <span class="us-note">${forTwo} games to play together</span></span>
        </a>
      </nav>
    </div>`;
}

const timeWords = (minutes) => {
  if (minutes >= 1440) return minutes >= 2880 ? 'A weekend' : 'Overnight';
  if (minutes < 60) return `${minutes} minutes`;
  const hours = minutes / 60;
  return hours === 1 ? 'About an hour' : `About ${hours} hours`;
};

function renderDates(root, { budgets, types, dates }, { go }) {
  const budgetName = Object.fromEntries(budgets);
  const typeOf = Object.fromEntries(types.map(([id, name, icon]) => [id, { name, icon }]));
  const choice = { cost: 'all', type: 'all', home: false, short: false, saved: false, ...store.get('date-filters', {}) };
  let saved = store.get('dates-saved', []);
  let done = store.get('dates-done', []);
  let picked = null;

  const matches = () => dates.filter((date) =>
    (choice.cost === 'all' || date.cost === choice.cost)
    && (choice.type === 'all' || date.type === choice.type)
    && (!choice.home || date.place === 'home')
    && (!choice.short || date.minutes <= 60)
    && (!choice.saved || saved.includes(date.title)));

  const card = (date, open = false) => {
    const type = typeOf[date.type];
    const isSaved = saved.includes(date.title);
    return `
      <li><details class="date-card${open ? ' picked' : ''}"${open ? ' open' : ''}>
        <summary>
          <span class="game-icon" aria-hidden="true">${type.icon}</span>
          <span>
            <span class="game-row-name">${esc(date.title)}${done.includes(date.title) ? ' <span class="date-done">✓ Done</span>' : ''}</span>
            <span class="game-row-facts">${esc(budgetName[date.cost])}, ${esc(type.name.toLowerCase())}, ${esc(timeWords(date.minutes).toLowerCase())}${date.place === 'home' ? ', at home' : ''}</span>
          </span>
        </summary>
        <div class="date-body">
          <p>${esc(date.how)}</p>
          <p class="date-talk"><strong>Talk about:</strong> ${esc(date.talk)}</p>
          <div class="add-row">
            <button type="button" class="second-button" data-save="${esc(date.title)}" aria-pressed="${isSaved}">${isSaved ? '♥ Saved' : '♡ Save'}</button>
            <button type="button" class="pick-button" data-done="${esc(date.title)}">We did this</button>
          </div>
        </div>
      </details></li>`;
  };

  const chip = (name, value, text) =>
    `<button type="button" class="chip" data-${name}="${esc(value)}" aria-pressed="${String(choice[name] === value)}">${esc(text)}</button>`;
  const toggle = (name, text) =>
    `<button type="button" class="chip" data-toggle="${name}" aria-pressed="${choice[name]}">${text}</button>`;

  function drawList() {
    const list = matches();
    root.querySelector('#picked').innerHTML = picked ? card(picked, true) : '';
    root.querySelector('#count').textContent = list.length
      ? `${list.length} ${list.length === 1 ? 'idea' : 'ideas'}`
      : choice.saved ? 'No saved ideas here yet. Tap ♡ Save on any idea to keep it.' : 'No ideas fit all of these. Try fewer filters.';
    root.querySelector('#dates').innerHTML = list.map((date) => card(date)).join('');
    root.querySelector('#surprise').disabled = !list.length;
  }

  function drawFilters() {
    const words = [
      choice.cost !== 'all' && budgetName[choice.cost],
      choice.type !== 'all' && typeOf[choice.type].name,
      choice.home && 'at home',
      choice.short && 'an hour or less',
      choice.saved && 'saved',
    ].filter(Boolean).join(', ');
    root.querySelector('#filter-words').textContent = words ? `Showing: ${words}` : 'Budget and kind of date';
    root.querySelector('#filters').innerHTML = `
      <fieldset class="filter-group"><legend>Budget</legend><div class="chips">
        ${chip('cost', 'all', 'All')}${budgets.map(([id, name]) => chip('cost', id, name)).join('')}
      </div></fieldset>
      <fieldset class="filter-group"><legend>Kind of date</legend><div class="chips">
        ${chip('type', 'all', 'All')}${types.map(([id, name]) => chip('type', id, name)).join('')}
      </div></fieldset>
      <fieldset class="filter-group"><legend>Only show</legend><div class="chips">
        ${toggle('home', 'At home')}${toggle('short', 'An hour or less')}${toggle('saved', '♥ Saved')}
      </div></fieldset>`;
  }

  root.innerHTML = `
    ${header('Date ideas')}
    <div class="page">
      <button type="button" class="pick-button surprise" id="surprise">Surprise us</button>
      <details class="filters date-filters">
        <summary id="filter-words"></summary>
        <div id="filters"></div>
      </details>
      <ul class="game-list date-list" id="picked" aria-live="polite"></ul>
      <p class="match-count" id="count"></p>
      <ul class="game-list date-list" id="dates"></ul>
    </div>`;
  drawFilters();
  drawList();

  async function logDate(title) {
    const answer = await ask({
      title: 'Log this date?',
      text: `${title} will go in your memories and count toward your streak.`,
      choices: [
        { id: 'yes', label: 'Yes, log it' },
        { id: 'more', label: 'Add a photo or note', quiet: true },
        { id: 'no', label: 'Not now', quiet: true },
      ],
    });
    if (answer !== 'yes' && answer !== 'more') return;
    done = [...new Set([...done, title])];
    store.set('dates-done', done);
    if (answer === 'more') {
      go(`#/log?title=${encodeURIComponent(`Date: ${title}`)}`);
      return;
    }
    try {
      await saveMemory({ date: today(), title: `Date: ${title}`, gameId: null, note: '' });
      say(`Logged! Your streak is ${weeksWords(getStreak().current)}.`);
    } catch (error) {
      console.error('Could not log the date', error);
      say('This phone couldn\'t save it. Check that it has free space.');
    }
    if (root.querySelector('#dates')) drawList();
  }

  root.querySelector('.page').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if (dataset.cost || dataset.type || dataset.toggle) {
      if (dataset.cost) choice.cost = dataset.cost;
      if (dataset.type) choice.type = dataset.type;
      if (dataset.toggle) choice[dataset.toggle] = !choice[dataset.toggle];
      store.set('date-filters', choice);
      picked = null;
      drawFilters();
      drawList();
    } else if (button.id === 'surprise') {
      const list = matches().filter((date) => date !== picked);
      picked = randomItem(list.length ? list : matches());
      drawList();
      root.querySelector('#picked').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (dataset.save) {
      saved = saved.includes(dataset.save) ? saved.filter((title) => title !== dataset.save) : [...saved, dataset.save];
      store.set('dates-saved', saved);
      const open = [...root.querySelectorAll('details[open] summary .game-row-name')].map((name) => name.firstChild.textContent);
      drawList();
      root.querySelectorAll('#dates details, #picked details').forEach((details) => {
        if (open.includes(details.querySelector('.game-row-name').firstChild.textContent)) details.open = true;
      });
    } else if (dataset.done) logDate(dataset.done);
  });
}

export async function renderUs(root, { id, go, isCurrent }) {
  if (id && !['dates', 'quiz', 'connect'].includes(id)) return false;
  if (id === 'connect') {
    const connect = await loadList('connect');
    return isCurrent() ? renderConnect(root, connect) : true;
  }
  if (id === 'quiz') {
    const love = await loadList('love');
    return isCurrent() ? renderLove(root, love) : true;
  }
  const dates = await loadList('dates');
  if (!isCurrent()) return true;
  if (id === 'dates') renderDates(root, dates, { go });
  else renderMenu(root, dates);
  return true;
}
