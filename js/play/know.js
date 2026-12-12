// How Well Do You Know Me. One of the two reads a question about themself,
// and the other one guesses. board.turn is whoever the question is about.
import { keepAwake } from '../awake.js';
import { openDeck } from '../cards.js';
import { loadDeck } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { addPoints, getBoard, newBoard, removeBoard, setTurn, zeroScores } from '../scores.js';
import { good, unlockSound } from '../sound.js';
import { backButton, esc } from '../util.js';
import { playHeader } from './shared.js';

export async function renderKnow(root, { game, color, isCurrent }) {
  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return undefined;
  const cards = openDeck(game.deck, deck);
  const letSleep = keepAwake();
  let board = getBoard(game.id);
  let question = cards.next();
  let telling = false;

  function setUp() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page"><section id="who"></section></div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    drawWhoIsPlaying(root.querySelector('#who'), () => {
      const ready = playingNow().length === 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Play' : 'Choose 2 players';
    });
    start.addEventListener('click', () => {
      board = newBoard(game.id, playingNow().map(({ name, color: own }) => ({ name, color: own })));
      telling = false;
      draw();
      window.scrollTo(0, 0);
    });
  }

  function draw() {
    const about = esc(board.sides[board.turn].name);
    const guesser = esc(board.sides[1 - board.turn].name);
    const buttons = telling
      ? [['no', 'Not quite', true], ['yes', 'Yes, 1 point']]
      : [['skip', 'Skip', true], ['tell', `${guesser} guessed`]];
    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="turn-stage">
          <div class="card${telling ? ' covered' : ''}">
            <p class="choice-intro">${telling ? `${about}, what's the real answer?` : `${about}, read this out loud`}</p>
            <p class="choice">${esc(question)}</p>
            <p class="turn-members">${telling ? `Tell the story behind it. Did ${guesser} get it?` : `Keep your answer secret while ${guesser} guesses.`}</p>
          </div>
          <div class="score-strip" role="group" aria-label="Who the question is about">
            ${board.sides.map((side, i) => `
              <button type="button" data-side="${i}" aria-pressed="${i === board.turn}" style="--side:${esc(side.color)}">
                <span>${esc(side.name)}</span><strong>${side.score}</strong>
              </button>`).join('')}
          </div>
          <div class="deck-actions">
            ${buttons.map(([id, label, second]) => `<button type="button" class="${second ? 'second-button' : 'pick-button'}" data-do="${id}">${label}</button>`).join('')}
          </div>
          <div class="quiet-row">
            <button type="button" class="quiet-button" data-do="finish">Finish game</button>
            ${board.log.length ? '' : '<button type="button" class="quiet-button" data-do="players">Change players</button>'}
          </div>
        </div>
      </div>`;
  }

  function nextQuestion() {
    board = setTurn(game.id, 1 - board.turn);
    question = cards.next();
    telling = false;
  }

  const actions = {
    skip() { question = cards.next(); },
    tell() { telling = true; },
    no: nextQuestion,
    yes() {
      unlockSound();
      good();
      board = addPoints(game.id, 1 - board.turn, 1);
      nextQuestion();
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
        telling = false;
        question = cards.next();
        if (isCurrent()) draw();
      });
      return false;
    },
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-side]');
    if (!button || !board) return;
    if (button.dataset.side) {
      board = setTurn(game.id, Number(button.dataset.side));
      telling = false;
    } else if (actions[button.dataset.do]() === false) return;
    draw();
  };
  root.addEventListener('click', onClick);
  if (board) draw();
  else setUp();
  return () => {
    root.removeEventListener('click', onClick);
    letSleep();
  };
}
