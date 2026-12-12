// The card deck: one big card at a time, with no repeats until all are seen.
import { findGame, findMode, loadDeck } from './data.js';
import { backButton, esc, randomItem, store } from './util.js';

// Keeps the screen from going dark mid-game, where the phone allows it.
function keepAwake() {
  let lock = null;
  let done = false;
  const request = async () => {
    if (done || document.visibilityState !== 'visible') return;
    try {
      const next = await navigator.wakeLock?.request('screen');
      if (done) next?.release();
      else lock = next;
    } catch { /* Low battery mode can refuse. The game still works. */ }
  };
  document.addEventListener('visibilitychange', request);
  request();
  return () => {
    done = true;
    document.removeEventListener('visibilitychange', request);
    lock?.release();
  };
}

function cardHtml(deck, card) {
  if (deck.type === 'choice') {
    return `
      <p class="choice-intro">Would you rather</p>
      <p class="choice choice-a">${esc(card.a)}</p>
      <p class="choice-or">or</p>
      <p class="choice choice-b">${esc(card.b)}?</p>`;
  }
  return `<p class="card-word${card.length > 16 ? ' long' : ''}">${esc(card)}</p>`;
}

export async function renderDeck(root, { id, isCurrent }) {
  const game = findGame(id);
  if (!game?.deck) return false;

  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return true;

  const key = `deck:${game.deck}`;
  const sizes = deck.groups.map((group) => group.cards.length);
  const saved = store.get(key, null);
  // If cards were added or removed, start a fresh shuffle.
  const state = saved && String(saved.sizes) === String(sizes)
    ? saved
    : { sizes, group: 0, seen: deck.groups.map(() => []) };

  let shown = [];       // Cards from this sitting, so "Last card" works.
  let place = -1;
  let covered = deck.secret;

  root.innerHTML = `
    <div class="deck-screen" style="--accent:${esc(findMode(game.modes[0])?.color ?? '#FFC928')}">
      <header class="deck-top">
        ${backButton}
        <h1>${esc(game.name)}</h1>
      </header>
      ${deck.groups.length > 1 ? `<div class="chips deck-groups" role="group" aria-label="Level">
        ${deck.groups.map((group, i) => `<button type="button" class="chip" data-group="${i}">${esc(group.name)}</button>`).join('')}
      </div>` : ''}
      <div class="card" id="card" aria-live="polite"></div>
      <div class="deck-actions" id="actions"></div>
    </div>`;

  const cardBox = root.querySelector('#card');
  const actions = root.querySelector('#actions');

  function nextCard() {
    if (place < shown.length - 1) {
      place += 1;
      return;
    }
    const { cards } = deck.groups[state.group];
    let seen = state.seen[state.group];
    if (seen.length >= cards.length) seen = cards.length > 1 ? seen.slice(-1) : [];
    const index = randomItem(cards.map((_, i) => i).filter((i) => !seen.includes(i)));
    state.seen[state.group] = [...seen, index];
    store.set(key, state);
    shown.push(cards[index]);
    place = shown.length - 1;
  }

  function draw() {
    root.querySelectorAll('[data-group]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.group) === state.group));
    });
    cardBox.classList.toggle('covered', covered);
    if (covered) {
      cardBox.innerHTML = `<p class="cover-text">${esc(deck.cover)}</p>`;
      actions.innerHTML = '<button type="button" class="pick-button" data-do="show">Show the word</button>';
      return;
    }
    cardBox.innerHTML = cardHtml(deck, shown[place]);
    actions.innerHTML = `
      ${deck.secret
        ? '<button type="button" class="second-button" data-do="hide">Hide it</button>'
        : `<button type="button" class="second-button" data-do="last"${place === 0 ? ' disabled' : ''}>Last card</button>`}
      <button type="button" class="pick-button" data-do="next">Next</button>`;
  }

  // Listening on the whole screen means a fast double tap can't hit a button
  // that has just been replaced.
  root.querySelector('.deck-screen').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.group !== undefined) {
      state.group = Number(button.dataset.group);
      store.set(key, state);
      shown = [];
      place = -1;
      if (!covered) nextCard();
    } else if (button.dataset.do === 'show') {
      covered = false;
      nextCard();
    } else if (button.dataset.do === 'hide') {
      covered = true;
    } else if (button.dataset.do === 'next') {
      nextCard();
    } else if (button.dataset.do === 'last') {
      place = Math.max(0, place - 1);
    } else {
      return;
    }
    draw();
  });

  if (!covered) nextCard();
  draw();
  return keepAwake();
}
