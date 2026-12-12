// Road Trip Bingo: a random card that remembers what you've spotted.
import { ask } from '../ask.js';
import { celebrate } from '../celebrate.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { unlockSound } from '../sound.js';
import { esc, store } from '../util.js';
import { playHeader } from './shared.js';

const FREE = 12;
const FIVE = [0, 1, 2, 3, 4];
export const LINES = [
  ...FIVE.map((row) => FIVE.map((column) => row * 5 + column)),
  ...FIVE.map((column) => FIVE.map((row) => row * 5 + column)),
  FIVE.map((i) => i * 6),
  FIVE.map((i) => (i + 1) * 4),
];
export const fullLines = (marked) => LINES.filter((line) => line.every((i) => marked[i]));

function newCard(items) {
  const pile = [...items];
  const squares = Array.from({ length: 25 }, (_, i) => (
    i === FREE ? { icon: '⭐', text: 'Free' } : pile.splice(Math.floor(Math.random() * pile.length), 1)[0]
  ));
  return { squares, marked: squares.map((_, i) => i === FREE) };
}

export async function renderBingo(root, { game, color, isCurrent }) {
  const items = await loadList('bingo');
  if (!isCurrent()) return;
  let card = store.get('bingo', null) ?? newCard(items);
  const save = () => store.set('bingo', card);
  save();

  root.innerHTML = `
    ${playHeader(game, color)}
    <div class="page bingo-page">
      <p class="bingo-words" id="words" role="status"></p>
      <div class="bingo" id="card"></div>
    </div>
    <div class="action-bar">
      <button type="button" class="second-button" id="new">New card</button>
      <button type="button" class="pick-button" id="finish">Finish game</button>
    </div>`;

  const draw = () => {
    const winning = new Set(fullLines(card.marked).flat());
    const lines = fullLines(card.marked).length;
    const spotted = card.marked.filter(Boolean).length - 1;
    root.querySelector('#words').textContent = spotted === 24 ? 'Full card!'
      : lines ? `${lines} ${lines === 1 ? 'bingo' : 'bingos'}! Can you fill the card?` : `${spotted} spotted. Get 5 in a row.`;
    root.querySelector('#card').innerHTML = card.squares.map((square, i) => `
      <button type="button" data-square="${i}" aria-pressed="${card.marked[i]}" class="${winning.has(i) ? 'winning' : ''}"${i === FREE ? ' disabled' : ''}>
        <span aria-hidden="true">${esc(square.icon)}</span>${esc(square.text)}
      </button>`).join('');
  };

  root.querySelector('#card').addEventListener('click', (event) => {
    const square = event.target.closest('[data-square]');
    if (!square) return;
    unlockSound();
    const i = Number(square.dataset.square);
    const before = fullLines(card.marked).length;
    card.marked[i] = !card.marked[i];
    save();
    draw();
    if (card.marked.every(Boolean)) celebrate('Full card!', 'You spotted every single thing.');
    else if (fullLines(card.marked).length > before) celebrate('Bingo!', 'Keep going to fill the whole card.');
  });

  const start = () => {
    card = newCard(items);
    save();
    if (root.querySelector('#card')) draw();
  };
  root.querySelector('#new').addEventListener('click', async () => {
    if (card.marked.filter(Boolean).length > 1) {
      const answer = await ask({
        title: 'Get a new card?',
        text: 'This clears what you\'ve spotted.',
        choices: [{ id: 'yes', label: 'New card' }, { id: 'no', label: 'Keep this one', quiet: true }],
      });
      if (answer !== 'yes') return;
    }
    start();
  });
  root.querySelector('#finish').addEventListener('click', async () => {
    const lines = fullLines(card.marked).length;
    const title = card.marked.every(Boolean) ? 'Full card!' : lines ? `${lines} ${lines === 1 ? 'bingo' : 'bingos'}!` : 'Good game!';
    if (await finishGame(game, null, { title })) start();
  });
  draw();
}
