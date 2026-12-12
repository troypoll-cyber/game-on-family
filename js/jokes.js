// The joke decks. Tap anywhere on the card for the next one. A joke with a
// " | " in it keeps its punch line hidden until the first tap.
import { keepAwake } from './awake.js';
import { openDeck } from './cards.js';
import { jokes, loadDeck } from './data.js';
import { backButton, esc } from './util.js';

export async function renderJokes(root, { id, isCurrent }) {
  const about = jokes.find((one) => one.id === id);
  if (!about) return false;
  const deck = await loadDeck(id);
  if (!isCurrent()) return true;

  const cards = openDeck(id, deck);
  const shown = [cards.next()];   // Jokes from this sitting, so "Last one" works.
  let place = 0;
  let told = false;

  root.innerHTML = `
    <div class="deck-screen" style="--accent:${esc(about.color)}">
      <header class="deck-top">${backButton}<h1>${esc(about.name)}</h1></header>
      <button type="button" class="card joke" data-do="next"><span id="joke" aria-live="polite"></span></button>
      <div class="deck-actions">
        <button type="button" class="second-button" data-do="last">Last one</button>
        <button type="button" class="pick-button" data-do="next" id="next"></button>
      </div>
    </div>`;

  function draw() {
    const [start, punchLine] = shown[place].split(' | ');
    const waiting = punchLine && !told;
    root.querySelector('#joke').innerHTML = `
      <span class="choice">${esc(start)}</span>
      ${punchLine && told ? `<span class="choice choice-a">${esc(punchLine)}</span>` : ''}`;
    root.querySelector('#next').textContent = waiting ? 'Punch line' : 'Next';
    root.querySelector('[data-do="last"]').disabled = place === 0;
  }

  root.querySelector('.deck-screen').addEventListener('click', (event) => {
    const what = event.target.closest('[data-do]')?.dataset.do;
    if (!what) return;
    if (what === 'last') {
      place -= 1;
      told = true;
    } else if (shown[place].includes(' | ') && !told) {
      told = true;
    } else {
      place += 1;
      if (place === shown.length) shown.push(cards.next());
      told = false;
    }
    draw();
  });

  draw();
  return keepAwake();
}
