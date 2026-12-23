import { games, jokes, modes } from './data.js';
import { clearFilters, describeFilters, inSeason, pickGame } from './filters.js';
import { setUpInstall } from './install.js';
import { paintOfflineStatus } from './offline.js';
import { streakCard } from './streak.js';
import { esc } from './util.js';

const ticks = Array.from({ length: 12 }, (_, i) =>
  `<line x1="256" y1="150" x2="256" y2="${i % 3 === 0 ? 178 : 166}" transform="rotate(${i * 30} 256 286)"/>`
).join('');

const stopwatch = `
  <svg class="watch" viewBox="60 20 392 448" aria-hidden="true">
    <g class="watch-case">
      <rect x="216" y="32" width="80" height="40" rx="16"/>
      <rect x="238" y="60" width="36" height="50"/>
      <rect x="356" y="134" width="64" height="40" rx="14" transform="rotate(45 388 154)"/>
    </g>
    <circle cx="256" cy="286" r="170" fill="#FF7A1A" class="watch-rim" stroke-width="12"/>
    <circle cx="256" cy="286" r="144" fill="#FFFFFF"/>
    <path d="M256 286 V158 A128 128 0 0 1 346.5 195.5 Z" fill="#12A597"/>
    <g stroke="#07363B" stroke-width="10" stroke-linecap="round">${ticks}</g>
    <g class="watch-hand">
      <line x1="256" y1="316" x2="256" y2="176" stroke="#07363B" stroke-width="16" stroke-linecap="round"/>
    </g>
    <circle cx="256" cy="286" r="20" fill="#07363B"/>
  </svg>`;

let firstVisit = true;

function filterLine() {
  const words = describeFilters();
  return words
    ? `<a class="quiet-button" href="#/games/all?filters=open">${esc(words)}</a>
       <button type="button" class="quiet-button" data-clear>Clear</button>`
    : '<a class="quiet-button" href="#/games/all?filters=open">Set age, players, time and place</a>';
}

// In season, the Seasonal tile comes first. The rest of the year it goes last.
function orderedModes() {
  const seasonal = modes.filter((mode) => mode.id === 'seasonal');
  const others = modes.filter((mode) => mode.id !== 'seasonal');
  return inSeason() ? [...seasonal, ...others] : [...others, ...seasonal];
}

function modeTile(mode) {
  // The spouse games live inside Just Us, with the date ideas.
  if (mode.id === 'date-night') {
    return `
    <a class="mode-tile" href="#/us" style="--accent:${esc(mode.color)}">
      <span class="mode-icon" aria-hidden="true">${esc(mode.icon)}</span>
      <span class="mode-name">Just Us</span>
      <span class="mode-count">Dates and games for two</span>
    </a>`;
  }
  const count = games.filter((game) => game.modes.includes(mode.id)).length;
  return `
    <a class="mode-tile" href="#/games/${esc(mode.id)}" style="--accent:${esc(mode.color)}">
      <span class="mode-icon" aria-hidden="true">${esc(mode.icon)}</span>
      <span class="mode-name">${esc(mode.name)}</span>
      <span class="mode-count">${count} ${count === 1 ? 'game' : 'games'}</span>
    </a>`;
}

const jokeTile = (deck) => `
  <a class="mode-tile joke-tile" href="#/jokes/${esc(deck.id)}" style="--accent:${esc(deck.color)}">
    <span class="mode-icon" aria-hidden="true">${esc(deck.icon)}</span>
    <span class="mode-name">${esc(deck.name)}</span>
  </a>`;

export function renderHome(root, { config, go }) {
  root.innerHTML = `
    <header class="hero${firstVisit ? ' first-visit' : ''}">
      <div class="hero-inner">
        <h1 class="app-name">${esc(config.name)}</h1>
        <p class="tagline">${esc(config.tagline)}</p>
        ${stopwatch}
        <div class="hero-actions">
          <button type="button" class="pick-button" id="pick">Pick a game for us</button>
          <div class="filter-line" id="filter-line">${filterLine()}</div>
        </div>
      </div>
    </header>
    <div class="below">
      ${streakCard()}
      <nav class="mode-tiles" aria-label="Kinds of games">${orderedModes().map(modeTile).join('')}</nav>
      <section>
        <h2 class="section-title">Need a laugh?</h2>
        <div class="mode-tiles">${jokes.map(jokeTile).join('')}</div>
      </section>
      <section class="install" id="install" hidden></section>
      <p class="offline" id="offline-status" role="status"></p>
    </div>`;
  firstVisit = false;

  const pickButton = root.querySelector('#pick');
  pickButton.addEventListener('click', async () => {
    const game = pickGame();
    if (!game) {
      go('#/games/all?filters=open');
      return;
    }
    pickButton.disabled = true;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.querySelector('.watch-hand').animate(
        [{ transform: 'rotate(45deg)' }, { transform: 'rotate(1125deg)' }],
        { duration: 900, easing: 'cubic-bezier(.4, 0, .2, 1)' }
      );
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
    // Skip the jump if someone tapped something else during the spin.
    if (pickButton.isConnected) go(`#/game/${game.id}?pick=all`);
  });

  root.querySelector('#filter-line').addEventListener('click', (event) => {
    if (!event.target.closest('[data-clear]')) return;
    clearFilters();
    root.querySelector('#filter-line').innerHTML = filterLine();
  });

  setUpInstall(root.querySelector('#install'));
  paintOfflineStatus();
}
