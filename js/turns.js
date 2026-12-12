// Timed team turns with a deck: word, countdown and score on one screen.
// A game uses this when its data has "play": "turns".
import { cardHtml, levelChips, openDeck } from './cards.js';
import { finishGame } from './finish.js';
import { addPoints, getBoard, makeTeams, newBoard, setTurn, zeroScores } from './scores.js';
import { clockText, resetTimer, setTimer, startTimer, timeLeft, watchTimer } from './timer.js';
import { backButton, esc } from './util.js';

export function renderTurns(root, { game, deck, color }) {
  const cards = openDeck(game.deck, deck);
  const seconds = game.timer ?? 60;
  let board = getBoard(game.id) ?? newBoard(game.id, makeTeams(2));
  let stage = 'ready';
  let words = [];       // This turn: { card, got }
  let left = false;

  setTimer(seconds);

  root.innerHTML = `
    <div class="deck-screen" style="--accent:${esc(color)}">
      <header class="deck-top">
        ${backButton}
        <h1>${esc(game.name)}</h1>
        <p class="turn-clock" id="clock" role="timer" hidden></p>
      </header>
      <div id="stage" class="turn-stage"></div>
    </div>`;
  const screen = root.querySelector('.deck-screen');
  const box = root.querySelector('#stage');
  const clock = root.querySelector('#clock');

  const side = () => board.sides[board.turn];
  const points = () => words.filter((word) => word.got).length;

  function drawReady() {
    box.innerHTML = `
      ${levelChips(deck)}
      <div class="card covered">
        <p class="turn-name">${esc(side().name)}, you're up</p>
        ${side().members?.length ? `<p class="turn-members">${esc(side().members.join(', '))}</p>` : ''}
        <p class="cover-text">${esc(deck.cover)}</p>
      </div>
      <div class="score-strip" role="group" aria-label="Whose turn">
        ${board.sides.map((s, i) => `
          <button type="button" data-side="${i}" aria-pressed="${i === board.turn}" style="--side:${esc(s.color)}">
            <span>${esc(s.name)}</span><strong>${s.score}</strong>
          </button>`).join('')}
      </div>
      <div class="deck-actions">
        ${board.log.length ? '<button type="button" class="second-button" data-do="finish">Finish</button>' : ''}
        <button type="button" class="pick-button" data-do="start">Start ${seconds} seconds</button>
      </div>`;
    box.querySelectorAll('[data-group]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.group) === cards.group));
    });
  }

  function drawPlaying() {
    box.innerHTML = `
      <div class="card">${cardHtml(deck, words[words.length - 1].card)}</div>
      <div class="deck-actions">
        <button type="button" class="second-button wide" data-do="skip">Skip</button>
        <button type="button" class="pick-button" data-do="got">Got it</button>
      </div>`;
  }

  function drawDone() {
    const total = points();
    box.innerHTML = `
      <div class="card turn-result">
        <p class="turn-name">Time! ${esc(side().name)}: ${total} ${total === 1 ? 'point' : 'points'}</p>
        <p>Tap a word to change whether it counts.</p>
        <ul class="turn-words">
          ${words.map((word, i) => `
            <li><button type="button" data-word="${i}" aria-pressed="${word.got}">
              <span>${esc(word.card)}</span><span>${word.got ? 'Got it' : 'No point'}</span>
            </button></li>`).join('')}
        </ul>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" data-do="next">Next turn</button></div>`;
  }

  function draw() {
    clock.hidden = stage !== 'playing';
    ({ ready: drawReady, playing: drawPlaying, done: drawDone })[stage]();
  }

  function finish() {
    if (left) return;
    board = addPoints(game.id, board.turn, points()) ?? board;
    stage = 'done';
    draw();
  }

  async function endGame() {
    if (!await finishGame(game, board)) return;
    board = zeroScores(game.id);
    if (!left) draw();
  }

  screen.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.dataset.back !== undefined) return;
    const { dataset } = button;

    if (dataset.group !== undefined) {
      cards.setGroup(Number(dataset.group));
    } else if (dataset.side !== undefined) {
      board = setTurn(game.id, Number(dataset.side));
    } else if (dataset.do === 'start') {
      words = [{ card: cards.next(), got: false }];
      stage = 'playing';
      startTimer(finish);
    } else if (dataset.do === 'got' || dataset.do === 'skip') {
      if (stage !== 'playing') return;
      words[words.length - 1].got = dataset.do === 'got';
      words.push({ card: cards.next(), got: false });
    } else if (dataset.word !== undefined) {
      const word = words[Number(dataset.word)];
      word.got = !word.got;
      board = addPoints(game.id, board.turn, word.got ? 1 : -1);
    } else if (dataset.do === 'finish') {
      endGame();
      return;
    } else if (dataset.do === 'next') {
      board = setTurn(game.id, (board.turn + 1) % board.sides.length);
      stage = 'ready';
    } else {
      return;
    }
    draw();
  });

  const stopWatching = watchTimer(() => {
    if (stage !== 'playing') return;
    clock.textContent = clockText(timeLeft());
    clock.classList.toggle('low', timeLeft() <= 10_000);
  });
  draw();

  return () => {
    left = true;
    stopWatching();
    resetTimer();
  };
}
