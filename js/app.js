// Starts the app and moves between screens. The part of the address after #
// says which screen to show, such as #/game/charades.
import { loadConfig } from './config.js';
import { loadData } from './data.js';
import { renderDeck } from './deck.js';
import { renderGame } from './game.js';
import { renderHome } from './home.js';
import { renderList } from './list.js';
import { setUpOffline } from './offline.js';

const SPLASH_MS = 1100;
const root = document.getElementById('app');

// Each screen returns false if it can't find what was asked for. It may return
// a function, which runs when someone leaves the screen.
const screens = { '': renderHome, games: renderList, game: renderGame, deck: renderDeck };

let config;
let cleanUp = null;
let visit = 0;
let depth = 0;
let replacing = false;
const scrollSpots = new Map();

function go(hash, { replace = false } = {}) {
  if (!replace) {
    location.hash = hash;
    return;
  }
  replacing = true;
  location.replace(hash);
}

function goBack() {
  if (depth > 0) history.back();
  else go('#/', { replace: true });
}

async function showScreen() {
  const thisVisit = ++visit;
  cleanUp?.();
  cleanUp = null;

  // Number each step, so Back knows whether there is anywhere to go back to.
  const returning = history.state?.depth !== undefined;
  if (returning) depth = history.state.depth;
  else {
    if (!replacing && thisVisit > 1) depth += 1;
    history.replaceState({ depth }, '');
  }
  replacing = false;

  const [path, search] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, id] = path.split('/');
  document.body.dataset.screen = name || 'home';

  const isCurrent = () => thisVisit === visit;
  let result;
  try {
    result = await (screens[name] ?? (() => false))(root, {
      id: decodeURIComponent(id ?? ''), query: new URLSearchParams(search), config, go, isCurrent,
    });
  } catch (error) {
    console.error('Could not show this screen', error);
    result = false;
  }
  if (!isCurrent()) {
    if (typeof result === 'function') result();
    return;
  }
  if (result === false) {
    go('#/', { replace: true });
    return;
  }
  if (typeof result === 'function') cleanUp = result;

  document.title = name ? `${root.querySelector('h1').textContent.trim()} | ${config.name}` : config.name;
  window.scrollTo(0, returning ? scrollSpots.get(depth) ?? 0 : 0);
  if (thisVisit > 1) {
    const heading = root.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

function hideSplash() {
  const splash = document.getElementById('splash');
  splash.classList.add('leaving');
  setTimeout(() => splash.remove(), 350);
}

config = await loadConfig();
document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = config.name; });
document.querySelectorAll('[data-app-tagline]').forEach((el) => { el.textContent = config.tagline; });

history.scrollRestoration = 'manual';
window.addEventListener('scroll', () => scrollSpots.set(depth, window.scrollY), { passive: true });
window.addEventListener('hashchange', showScreen);
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-back]')) goBack();
});

try {
  await loadData();
  await showScreen();
} catch (error) {
  console.error('Could not load the games', error);
  root.innerHTML = `
    <div class="page">
      <h1>The games didn't load</h1>
      <p>Check your signal, then try again.</p>
      <button type="button" class="pick-button" onclick="location.reload()">Try again</button>
    </div>`;
}
setTimeout(hideSplash, SPLASH_MS);
setUpOffline();
