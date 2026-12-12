// A list of games for one mode (or all), with the filters on top.
import { findMode } from './data.js';
import { clearFilters, describeFilters, getFilter, matchingGames, pickable, pickGame, questions, setFilter } from './filters.js';
import { backButton, esc } from './util.js';
import { ageWords, playerWords, timeWords } from './words.js';

const filterGroup = ({ key, label, options }) => `
  <fieldset class="filter-group">
    <legend>${label}</legend>
    <div class="chips">
      <button type="button" class="chip" data-key="${key}" data-index="any">Any</button>
      ${options.map(([, text], i) => `<button type="button" class="chip" data-key="${key}" data-index="${i}">${text}</button>`).join('')}
    </div>
  </fieldset>`;

const gameRow = (game) => `
  <li>
    <a class="game-row" href="#/game/${esc(game.id)}">
      <span class="game-icon" aria-hidden="true">${esc(game.icon)}</span>
      <span>
        <span class="game-row-name">${esc(game.name)}</span>
        <span class="game-row-facts">Ages ${ageWords(game)}, ${playerWords(game)} players, ${timeWords(game)}</span>
      </span>
    </a>
  </li>`;

export function renderList(root, { id, query, go }) {
  const mode = findMode(id);
  if (!mode && id !== 'all') return false;

  root.innerHTML = `
    <header class="bar-header" style="--accent:${esc(mode?.color ?? '#FFC928')}">
      ${backButton}
      <h1>${mode ? `<span aria-hidden="true">${esc(mode.icon)}</span> ${esc(mode.name)}` : 'All games'}</h1>
    </header>
    <div class="page">
      <details class="filters"${query.get('filters') === 'open' ? ' open' : ''}>
        <summary><span id="filter-words"></span></summary>
        ${questions.map(filterGroup).join('')}
        <button type="button" class="quiet-button" id="clear">Clear all filters</button>
      </details>
      <p class="match-count" id="count" role="status"></p>
      <ul class="game-list" id="results"></ul>
    </div>
    <div class="action-bar"><button type="button" class="pick-button" id="pick">Pick for us</button></div>`;

  function draw() {
    const matches = matchingGames(id);
    const words = describeFilters();
    root.querySelector('#filter-words').textContent = words ? `Filters: ${words}` : 'Filters';
    root.querySelector('#clear').hidden = !words;
    root.querySelectorAll('.chip').forEach((chip) => {
      const { key, index } = chip.dataset;
      const value = index === 'any' ? null : questions.find((q) => q.key === key).options[index][0];
      chip.setAttribute('aria-pressed', String(getFilter(key) === value));
    });
    root.querySelector('#count').textContent = matches.length
      ? `${matches.length} ${matches.length === 1 ? 'game fits' : 'games fit'}`
      : 'No games fit all of that. Set one of the filters to Any.';
    root.querySelector('#results').innerHTML = matches.map(gameRow).join('');
    const pick = root.querySelector('#pick');
    pick.disabled = matches.length === 0;
    if (matches.length === 0) pick.textContent = 'No games fit';
    else if (matches.length === 1) pick.textContent = 'Show us the game';
    else pick.textContent = pickable(id).length < matches.length ? 'Pick a family game' : `Pick from ${matches.length} games`;
  }

  root.querySelector('.filters').addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (chip) {
      const { key, index } = chip.dataset;
      setFilter(key, index === 'any' ? null : questions.find((q) => q.key === key).options[index][0]);
      draw();
    } else if (event.target.closest('#clear')) {
      clearFilters();
      draw();
    }
  });

  root.querySelector('#pick').addEventListener('click', () => {
    const game = pickGame(id);
    if (game) go(`#/game/${game.id}?pick=${id}`);
  });

  draw();
  return true;
}
