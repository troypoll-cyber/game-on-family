// Name That Carol, played like the old TV quiz: bid on how few notes you need,
// then the phone plays just that many. Fewer notes are worth more points.
import { keepAwake } from '../awake.js';
import { openDeck } from '../cards.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { addPoints, getBoard, newBoard, removeBoard, zeroScores } from '../scores.js';
import { good, playMelody, unlockSound } from '../sound.js';
import { backButton, esc, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

const MOST = 7;
const worth = (notes) => MOST + 1 - notes;

export async function renderCarol(root, { game, color, isCurrent }) {
  const songs = await loadList('carols');
  if (!isCurrent()) return undefined;
  // Shuffled like a card deck, so no song repeats until all have played.
  const order = openDeck('carols', { groups: [{ name: 'All', cards: songs.map((song) => song.title) }] });
  const letSleep = keepAwake();
  let board = getBoard(game.id);
  let notes = store.get('carol-notes', 3);
  let song = null;
  let stage = 'bid';
  let lit = 0;
  let stopMusic = () => {};

  const nextSong = () => {
    const title = order.next();
    song = songs.find((one) => one.title === title);
    stage = 'bid';
    lit = 0;
  };

  function silence() {
    stopMusic();
    stopMusic = () => {};
  }

  function setUp() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page"><section id="who"></section></div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    drawWhoIsPlaying(root.querySelector('#who'), () => {
      const ready = playingNow().length >= 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Play' : 'Add at least 2 players or teams';
    });
    start.addEventListener('click', () => {
      board = newBoard(game.id, playingNow().map(({ name, color: own }) => ({ name, color: own })));
      nextSong();
      draw();
      window.scrollTo(0, 0);
    });
  }

  const dots = () => `
    <p class="note-dots" aria-hidden="true">${Array.from({ length: notes }, (_, i) => `<i class="${i < lit ? 'on' : ''}">♪</i>`).join('')}</p>`;

  const scores = () => `
    <div class="score-strip many" aria-label="Scores">
      ${board.sides.map((side) => `
        <button type="button" disabled style="--side:${esc(side.color)}"><span>${esc(side.name)}</span><strong>${side.score}</strong></button>`).join('')}
    </div>`;

  const stages = {
    bid: () => `
      <div class="card covered">
        <p class="cover-text">Who can name this carol in the fewest notes?</p>
        ${dots()}
        <p class="turn-members">${notes} ${notes === 1 ? 'note' : 'notes'}, worth ${worth(notes)} ${worth(notes) === 1 ? 'point' : 'points'}</p>
      </div>
      ${chipRow('notes', Array.from({ length: MOST }, (_, i) => [String(i + 1), String(i + 1)]), 'How many notes')}
      ${scores()}
      <div class="deck-actions">
        <button type="button" class="second-button" data-do="answer">Answer</button>
        <button type="button" class="pick-button" data-do="play">Play ${notes} ${notes === 1 ? 'note' : 'notes'}</button>
      </div>
      <div class="quiet-row">
        <button type="button" class="quiet-button" data-do="skip">Skip this song</button>
        <button type="button" class="quiet-button" data-do="finish">Finish game</button>
        ${board.log.length ? '' : '<button type="button" class="quiet-button" data-do="players">Change players</button>'}
      </div>`,
    answer: () => `
      <div class="card">
        <p class="choice-intro">It's</p>
        <p class="choice">${esc(song.title)}</p>
        <p class="turn-members">Who named it in ${notes} ${notes === 1 ? 'note' : 'notes'}? ${worth(notes)} ${worth(notes) === 1 ? 'point' : 'points'}</p>
      </div>
      <div class="who-grid">
        ${board.sides.map((side, i) => `<button type="button" data-winner="${i}" style="--side:${esc(side.color)}">${esc(side.name)}</button>`).join('')}
      </div>
      <div class="deck-actions">
        <button type="button" class="second-button" data-do="again">Play it again</button>
        <button type="button" class="pick-button" data-do="nobody">Nobody got it</button>
      </div>`,
  };

  function draw() {
    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="turn-stage carol">${stages[stage]()}</div>
      </div>`;
    pressChips(root, { notes });
  }

  function light(i) {
    lit = i + 1;
    root.querySelectorAll('.note-dots i').forEach((dot, j) => dot.classList.toggle('on', j <= i));
  }

  function playWhole() {
    silence();
    unlockSound();
    stopMusic = playMelody(song);
  }

  const actions = {
    play() {
      silence();
      unlockSound();
      lit = 0;
      root.querySelectorAll('.note-dots i').forEach((dot) => dot.classList.remove('on'));
      stopMusic = playMelody(song, notes, light);
      return false;
    },
    answer() {
      stage = 'answer';
      draw();
      playWhole();
      return false;
    },
    again() { playWhole(); return false; },
    nobody() { silence(); nextSong(); },
    skip() { silence(); nextSong(); },
    players() {
      silence();
      removeBoard(game.id);
      board = null;
      setUp();
      return false;
    },
    finish() {
      silence();
      finishGame(game, board).then((done) => {
        if (!done) return;
        board = zeroScores(game.id);
        nextSong();
        if (isCurrent()) draw();
      });
      return false;
    },
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-notes], [data-winner]');
    if (!button || !board) return;
    const { dataset } = button;
    if (dataset.notes) {
      notes = Number(dataset.notes);
      store.set('carol-notes', notes);
      lit = 0;
    } else if (dataset.winner) {
      silence();
      unlockSound();
      good();
      board = addPoints(game.id, Number(dataset.winner), worth(notes));
      nextSong();
    } else if (actions[dataset.do]() === false) return;
    draw();
  };
  root.addEventListener('click', onClick);
  if (board) {
    nextSong();
    draw();
  } else setUp();
  return () => {
    root.removeEventListener('click', onClick);
    silence();
    letSleep();
  };
}
