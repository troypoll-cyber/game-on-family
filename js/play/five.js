// 5-Second Categories. One person reads, and the player names 3 things in 5 seconds.
import { openDeck } from '../cards.js';
import { loadDeck } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { addPoints, getBoard, newBoard, removeBoard, setTurn, zeroScores } from '../scores.js';
import { good, unlockSound } from '../sound.js';
import { resetTimer, setTimer, startTimer, timeLeft, watchTimer } from '../timer.js';
import { backButton, esc } from '../util.js';
import { playHeader } from './shared.js';

export async function renderFive(root, { game, color, isCurrent }) {
  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return undefined;
  const cards = openDeck(game.deck, deck);
  let board = getBoard(game.id);
  let stage = 'ready';
  let prompt = '';
  let stopWatching = () => {};

  function setUp() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page"><section id="who"></section></div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    drawWhoIsPlaying(root.querySelector('#who'), () => {
      const ready = playingNow().length >= 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Play' : 'Add at least 2 players';
    });
    start.addEventListener('click', () => {
      board = newBoard(game.id, playingNow().map(({ name, color: own }) => ({ name, color: own })));
      stage = 'ready';
      draw();
      window.scrollTo(0, 0);
    });
  }

  const stages = {
    ready: () => [`
      <div class="card covered">
        <p class="turn-name">${esc(board.sides[board.turn].name)}, you're up</p>
        <p class="cover-text">Give the phone to someone else. They read, you answer.</p>
      </div>
      <div class="score-strip many" role="group" aria-label="Whose turn">
        ${board.sides.map((side, i) => `
          <button type="button" data-side="${i}" aria-pressed="${i === board.turn}" style="--side:${esc(side.color)}">
            <span>${esc(side.name)}</span><strong>${side.score}</strong>
          </button>`).join('')}
      </div>`, [
      board.log.length ? ['finish', 'Finish', true] : ['change', 'Players', true],
      ['show', 'Show the category'],
    ]],
    read: () => [`
      <div class="card">
        <p class="choice-intro">Read this out loud, then tap Go</p>
        <p class="choice">Name 3 ${esc(prompt)}</p>
      </div>`, [['swap', 'Swap it', true], ['go', 'Go!']]],
    going: () => [`
      <div class="card">
        <p class="choice">Name 3 ${esc(prompt)}</p>
        <p class="count-down" id="clock" role="timer"></p>
      </div>`, [['yes', 'Got all 3!']]],
    over: () => [`
      <div class="card covered">
        <p class="turn-name">Time! Did ${esc(board.sides[board.turn].name)} name 3?</p>
        <p class="cover-text">${esc(prompt[0].toUpperCase() + prompt.slice(1))}</p>
      </div>`, [['no', 'Not quite', true], ['yes', 'Yes, 1 point']]],
  };

  function draw() {
    const [inside, buttons] = stages[stage]();
    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="turn-stage">${inside}
          <div class="deck-actions">
            ${buttons.map(([id, label, second]) => `<button type="button" class="${second ? 'second-button' : 'pick-button'}" data-do="${id}">${label}</button>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function stopClock() {
    stopWatching();
    stopWatching = () => {};
    resetTimer();
  }

  const actions = {
    show() { prompt = cards.next(); stage = 'read'; },
    swap() { prompt = cards.next(); },
    go() {
      unlockSound();
      stage = 'going';
      draw();
      setTimer(5);
      startTimer(() => {
        if (!isCurrent()) return;
        stopWatching();
        stage = 'over';
        draw();
      });
      stopWatching = watchTimer(() => {
        const clock = root.querySelector('#clock');
        if (clock) clock.textContent = Math.ceil(timeLeft() / 1000);
      });
      return false;
    },
    yes() {
      if (stage === 'going') {
        stopClock();
        good();
      }
      board = addPoints(game.id, board.turn, 1);
      actions.no();
    },
    no() {
      board = setTurn(game.id, (board.turn + 1) % board.sides.length);
      stage = 'ready';
    },
    change() {
      removeBoard(game.id);
      setUp();
      return false;
    },
    finish() {
      finishGame(game, board).then((done) => {
        if (!done) return;
        board = zeroScores(game.id);
        if (isCurrent()) draw();
      });
      return false;
    },
  };

  // The listener goes on the screen's own box, so it has to be taken off again.
  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-side]');
    if (!button || !board) return;
    if (button.dataset.side) board = setTurn(game.id, Number(button.dataset.side));
    else if (actions[button.dataset.do]() === false) return;
    draw();
  };
  root.addEventListener('click', onClick);

  if (board) draw();
  else setUp();
  return () => {
    root.removeEventListener('click', onClick);
    stopClock();
  };
}
