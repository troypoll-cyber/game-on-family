// Guess in 10. The phone counts the questions and works out the points:
// 11 minus the number of questions used, with the right guess counting as one.
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { addPoints, getBoard, newBoard, removeBoard, setTurn, zeroScores } from '../scores.js';
import { good, unlockSound } from '../sound.js';
import { backButton, esc, store } from '../util.js';
import { playHeader } from './shared.js';

const MOST = 10;

export function renderGuess(root, { game, color, isCurrent }) {
  let board = getBoard(game.id);
  let asked = store.get('guess-asked', 0);
  let choosing = false;
  const count = (number) => {
    asked = number;
    store.set('guess-asked', number);
  };
  const worth = () => MOST - asked;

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
      count(0);
      draw();
      window.scrollTo(0, 0);
    });
  }

  function draw() {
    const keeper = board.sides[board.turn].name;
    const over = asked === MOST;
    const guessers = board.sides.map((side, i) => ({ ...side, i })).filter(({ i }) => i !== board.turn);
    const middle = choosing ? `
      <p class="turn-name">Who guessed it?</p>
      <div class="who-grid">${guessers.map((side) => `<button type="button" data-guesser="${side.i}" style="--side:${esc(side.color)}">${esc(side.name)}</button>`).join('')}</div>`
      : `
      <p class="cover-text">${over ? `No more questions! ${esc(keeper)}, tell everyone the secret.` : `${esc(keeper)} has a secret: an animal, a place or a person.`}</p>
      <p class="count-down">${MOST - asked}</p>
      <p class="turn-members">${over ? 'Nobody scores this time.' : `${worth() === 1 ? 'question' : 'questions'} left. A right guess now is worth ${worth()}.`}</p>`;
    const buttons = choosing ? [['back', 'Go back', true]]
      : over ? [['next', 'Next secret']]
        : [['right', 'Got it!', true], ['ask', 'Count a question']];

    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="turn-stage">
          <div class="card covered">${middle}</div>
          <div class="score-strip many" role="group" aria-label="Who has the secret">
            ${board.sides.map((side, i) => `
              <button type="button" data-side="${i}" aria-pressed="${i === board.turn}" style="--side:${esc(side.color)}">
                <span>${esc(side.name)}</span><strong>${side.score}</strong>
              </button>`).join('')}
          </div>
          <div class="deck-actions">
            ${buttons.map(([id, label, second]) => `<button type="button" class="${second ? 'second-button' : 'pick-button'}" data-do="${id}">${label}</button>`).join('')}
          </div>
          <div class="quiet-row">
            ${asked && !choosing ? '<button type="button" class="quiet-button" data-do="undo">Undo a question</button>' : ''}
            <button type="button" class="quiet-button" data-do="finish">Finish game</button>
            ${board.log.length ? '' : '<button type="button" class="quiet-button" data-do="players">Change players</button>'}
          </div>
        </div>
      </div>`;
  }

  function nextSecret() {
    board = setTurn(game.id, (board.turn + 1) % board.sides.length);
    count(0);
    choosing = false;
  }

  function score(guesser) {
    unlockSound();
    good();
    board = addPoints(game.id, guesser, worth());
    nextSecret();
  }

  const actions = {
    ask() { count(asked + 1); },
    undo() { count(asked - 1); },
    next: nextSecret,
    back() { choosing = false; },
    right() {
      // With two players, only one of them can be guessing.
      if (board.sides.length === 2) score(1 - board.turn);
      else choosing = true;
    },
    players() {
      removeBoard(game.id);
      board = null;
      setUp();
      return false;
    },
    finish() {
      finishGame(game, board).then((done) => {
        if (!done) return;
        board = zeroScores(game.id);
        count(0);
        if (isCurrent()) draw();
      });
      return false;
    },
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-side], [data-guesser]');
    if (!button || !board) return;
    const { dataset } = button;
    if (dataset.guesser) score(Number(dataset.guesser));
    else if (dataset.side) {
      board = setTurn(game.id, Number(dataset.side));
      choosing = false;
    } else if (actions[dataset.do]() === false) return;
    draw();
  };
  root.addEventListener('click', onClick);
  if (board) draw();
  else setUp();
  return () => root.removeEventListener('click', onClick);
}
