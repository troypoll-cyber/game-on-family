// The card deck: one big card at a time, with no repeats until all are seen.
import { keepAwake } from './awake.js';
import { cardHtml, levelChips, openDeck } from './cards.js';
import { findGame, findMode, loadDeck } from './data.js';
import { renderTurns } from './turns.js';
import { backButton, esc, keepWhole } from './util.js';

export async function renderDeck(root, { id, isCurrent }) {
  const game = findGame(id);
  if (!game?.deck) return false;

  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return true;

  const color = findMode(game.modes[0])?.color ?? '#FFC928';
  if (game.play === 'turns' || game.play === 'tilt') return renderTurns(root, { game, deck, color });

  const cards = openDeck(game.deck, deck);
  let shown = [];       // Cards from this sitting, so "Last card" works.
  let place = -1;
  let covered = deck.secret;

  root.innerHTML = `
    <div class="deck-screen" style="--accent:${esc(color)}">
      <header class="deck-top">
        ${backButton}
        <h1>${esc(game.name)}</h1>
      </header>
      ${levelChips(deck)}
      <div class="card" id="card" aria-live="polite"></div>
      <div class="deck-actions" id="actions"></div>
    </div>`;

  const cardBox = root.querySelector('#card');
  const actions = root.querySelector('#actions');

  function nextCard() {
    if (place === shown.length - 1) shown.push(cards.next());
    place += 1;
  }

  function draw() {
    root.querySelectorAll('[data-group]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.group) === cards.group));
    });
    cardBox.classList.toggle('covered', covered);
    if (covered) {
      cardBox.innerHTML = `<p class="cover-text">${esc(deck.cover)}</p>`;
      actions.innerHTML = '<button type="button" class="pick-button" data-do="show">Show the word</button>';
      return;
    }
    cardBox.innerHTML = cardHtml(deck, shown[place]);
    keepWhole(cardBox);
    actions.innerHTML = `
      ${deck.secret
        ? '<button type="button" class="second-button" data-do="hide">Hide it</button>'
        : `<button type="button" class="second-button" data-do="last"${place === 0 ? ' disabled' : ''}>Last card</button>`}
      <button type="button" class="pick-button" data-do="next">Next</button>`;
  }

  root.querySelector('.deck-screen').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.group !== undefined) {
      cards.setGroup(Number(button.dataset.group));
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
