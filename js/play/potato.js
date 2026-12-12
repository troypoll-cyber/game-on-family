// Hot Potato. Pass the phone before it buzzes. Three letters, H-O-T, and you're out.
import { ask } from '../ask.js';
import { keepAwake } from '../awake.js';
import { openDeck } from '../cards.js';
import { celebrate } from '../celebrate.js';
import { loadDeck } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { buzz, tick, unlockSound } from '../sound.js';
import { flash } from '../timer.js';
import { backButton, esc, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

const LETTERS = 'HOT';
// Shortest and longest round in seconds. Nobody sees how long is left.
const LENGTH = { pass: [8, 30], name: [20, 60] };

export async function renderPotato(root, { game, color, isCurrent }) {
  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return undefined;
  const cards = openDeck(game.deck, deck);
  const load = () => store.get('potato', null);
  const save = (state) => store.set('potato', state);
  let ticking = null;
  let letSleep = null;

  function stopRound() {
    clearInterval(ticking);
    letSleep?.();
    ticking = letSleep = null;
  }

  function setUp() {
    let way = store.get('potato-way', 'pass');
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <section id="who"></section>
        <section><h2>How do we pass?</h2>
          ${chipRow('way', [['pass', 'Just pass it'], ['name', 'Name something first']], 'How to pass')}
          <p class="hint" id="way-words"></p></section>
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    const draw = () => {
      pressChips(root, { way });
      root.querySelector('#way-words').textContent = way === 'pass'
        ? 'Hold it, then hand it on as fast as you can.'
        : 'The phone shows a category. Name something that fits before you pass. No repeats!';
      const ready = playingNow().length >= 3;
      start.disabled = !ready;
      start.textContent = ready ? 'Play' : 'Add at least 3 players';
    };
    drawWhoIsPlaying(root.querySelector('#who'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-way]');
      if (!chip) return;
      way = chip.dataset.way;
      store.set('potato-way', way);
      draw();
    });
    start.addEventListener('click', () => {
      save({ way, last: null, players: playingNow().map(({ name, color: own }) => ({ name, color: own, letters: 0 })) });
      between();
    });
  }

  function between() {
    const { players, last } = load();
    const stillIn = players.filter((player) => player.letters < 3);
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <ul class="potato-list">
          ${players.map((player) => `
            <li class="${player.letters >= 3 ? 'out' : ''}" style="--side:${esc(player.color)}">
              <span>${esc(player.name)}</span>
              <strong aria-label="${player.letters >= 3 ? 'Out' : `${player.letters} of 3 letters`}">${[...LETTERS].map((letter, i) => `<i class="${i < player.letters ? 'got' : ''}">${letter}</i>`).join('')}</strong>
            </li>`).join('')}
        </ul>
        <p class="hint">${stillIn.length} still in. Sit in a circle and face each other.</p>
        <button type="button" class="quiet-button" id="change">Start over</button>
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" id="undo"${last === null ? ' disabled' : ''}>Undo</button>
        <button type="button" class="pick-button" id="go">Start passing</button>
      </div>`;
    root.querySelector('#go').addEventListener('click', pass);
    root.querySelector('#undo').addEventListener('click', () => {
      const state = load();
      state.players[state.last].letters -= 1;
      state.last = null;
      save(state);
      between();
    });
    root.querySelector('#change').addEventListener('click', async () => {
      const answer = await ask({
        title: 'Start over?',
        text: 'This clears everyone\'s letters.',
        choices: [{ id: 'yes', label: 'Start over' }, { id: 'no', label: 'Keep playing', quiet: true }],
      });
      if (answer !== 'yes') return;
      save(null);
      setUp();
    });
  }

  function pass() {
    unlockSound();
    const { way } = load();
    const [shortest, longest] = LENGTH[way];
    const endAt = Date.now() + (shortest + Math.random() * (longest - shortest)) * 1000;
    root.innerHTML = `
      <div class="deck-screen potato-screen">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="card potato-card">
          <p class="potato" aria-hidden="true">🥔</p>
          ${way === 'name'
            ? `<p class="choice-intro">Name something, then pass it</p><p class="choice">${esc(cards.next())}</p>`
            : '<p class="card-word">Pass it!</p>'}
        </div>
      </div>`;
    window.scrollTo(0, 0);
    letSleep = keepAwake();
    // The ticking never speeds up, so it can't give the ending away.
    let seconds = 0;
    ticking = setInterval(() => {
      if (Date.now() >= endAt) {
        stopRound();
        buzz();
        flash();
        caught();
        return;
      }
      seconds += 1;
      if (seconds % 5 === 0) {
        tick();
        navigator.vibrate?.(25);
      }
    }, 150);
  }

  function caught() {
    const { players } = load();
    root.innerHTML = `
      <div class="deck-screen potato-screen">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="card covered">
          <p class="turn-name">Buzz! Who's holding it?</p>
          <div class="who-grid">
            ${players.map((player, i) => (player.letters >= 3 ? '' : `
              <button type="button" data-player="${i}" style="--side:${esc(player.color)}">${esc(player.name)}</button>`)).join('')}
          </div>
        </div>
        <div class="deck-actions"><button type="button" class="second-button wide" id="nobody">Nobody. Do it over</button></div>
      </div>`;
    root.querySelector('#nobody').addEventListener('click', between);
    root.querySelector('.who-grid').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-player]');
      if (!button) return;
      const state = load();
      state.last = Number(button.dataset.player);
      state.players[state.last].letters += 1;
      save(state);
      between();
      const stillIn = state.players.filter((player) => player.letters < 3);
      if (stillIn.length > 1) return;
      const title = `${stillIn[0].name} wins!`;
      await celebrate(title, 'The last one still in the game.');
      if (!isCurrent() || !await finishGame(game, null, { title })) return;
      save(null);
      if (isCurrent()) setUp();
    });
  }

  if (load()) between();
  else setUp();
  return stopRound;
}
