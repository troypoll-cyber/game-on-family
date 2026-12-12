// Timed team turns with a deck: word, countdown and score on one screen.
// A game uses this when its data has "play": "turns". With "play": "tilt" the
// guesser holds the phone on their forehead and tips it to answer.
import { cardHtml, cardName, levelChips, openDeck } from './cards.js';
import { finishGame } from './finish.js';
import { addPoints, getBoard, makeTeams, newBoard, setTurn, zeroScores } from './scores.js';
import { good, pass, tick, unlockSound } from './sound.js';
import { watchTilt } from './tilt.js';
import { clockText, resetTimer, setTimer, startTimer, timeLeft, watchTimer } from './timer.js';
import { backButton, esc, fitText, keepWhole, store } from './util.js';

export function renderTurns(root, { game, deck, color }) {
  const cards = openDeck(game.deck, deck);
  const seconds = game.timer ?? 60;
  const onForehead = game.play === 'tilt';
  let board = getBoard(game.id) ?? newBoard(game.id, makeTeams(2));
  let stage = 'ready';
  let words = [];       // This turn: { card, got }
  let left = false;

  // Only for forehead games.
  let way = store.get('forehead-way', 'tilt');
  let tilt = null;
  let answer = null;    // "got" or "pass" while the big answer shows.
  let count = 0;
  let pause = null;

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
  const tilting = () => Boolean(tilt?.working());

  function drawReady() {
    box.innerHTML = `
      ${levelChips(deck)}
      <div class="card covered">
        <p class="turn-name">${esc(side().name)}, you're up</p>
        ${side().members?.length ? `<p class="turn-members">${esc(side().members.join(', '))}</p>` : ''}
        <p class="cover-text">${esc(deck.cover)}</p>
      </div>
      ${onForehead ? `
        <div class="chips" role="group" aria-label="How to answer">
          <button type="button" class="chip" data-way="tilt" aria-pressed="${way === 'tilt'}">Tilt to answer</button>
          <button type="button" class="chip" data-way="tap" aria-pressed="${way === 'tap'}">Tap buttons</button>
        </div>` : ''}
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

  function drawCounting() {
    const how = way === 'tap' || (tilt && !tilting())
      ? `${way === 'tilt' ? 'Tilting isn\'t working, so use' : 'Use'} the buttons. A friend can tap them for you.`
      : 'Tilt down when you get it. Tilt up to pass.';
    box.innerHTML = `
      <div class="card covered">
        <p class="cover-text">Phone on your forehead, screen facing out!</p>
        <p class="count-down">${count || ''}</p>
        <p class="turn-members">${how}</p>
      </div>`;
  }

  function drawPlaying() {
    const { card } = words[words.length - 1];
    if (answer) {
      box.innerHTML = `<div class="card big-answer ${answer}"><p class="card-word">${answer === 'got' ? 'Got it!' : 'Pass'}</p></div>`;
      return;
    }
    const word = onForehead ? `<p class="card-word fitted" id="word">${esc(card)}</p>` : cardHtml(deck, card);
    // With tilting there are no buttons, so a finger can't press one by mistake.
    box.innerHTML = `
      <div class="card">${word}</div>
      ${tilting() ? '' : `
        <div class="deck-actions">
          <button type="button" class="second-button wide" data-do="skip">${onForehead ? 'Pass' : 'Skip'}</button>
          <button type="button" class="pick-button" data-do="got">Got it</button>
        </div>`}`;
    fit();
  }

  function fit() {
    const word = box.querySelector('#word');
    if (word) fitText(word);
    else keepWhole(box);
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
              <span>${esc(cardName(deck, word.card))}</span><span>${word.got ? 'Got it' : 'No point'}</span>
            </button></li>`).join('')}
        </ul>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" data-do="next">Next turn</button></div>`;
  }

  function draw() {
    clock.hidden = stage !== 'playing';
    screen.classList.toggle('on-turn', onForehead && stage === 'playing');
    screen.classList.toggle('no-buttons', stage === 'playing' && tilting());
    ({ ready: drawReady, counting: drawCounting, playing: drawPlaying, done: drawDone })[stage]();
  }

  function stopTilt() {
    clearTimeout(pause);
    tilt?.stop();
    tilt = null;
    answer = null;
  }

  function finish() {
    if (left) return;
    stopTilt();
    board = addPoints(game.id, board.turn, points()) ?? board;
    stage = 'done';
    draw();
  }

  const nextWord = () => words.push({ card: cards.next(), got: false });

  function play() {
    words = [];
    nextWord();
    stage = 'playing';
    startTimer(finish);
    draw();
  }

  function showAnswer(got, byTilt) {
    words[words.length - 1].got = got;
    answer = got ? 'got' : 'pass';
    (got ? good : pass)();
    navigator.vibrate?.(got ? 120 : [50, 60, 50]);
    draw();
    if (!byTilt) pause = setTimeout(hideAnswer, 450);
  }

  function hideAnswer() {
    if (stage !== 'playing' || !answer) return;
    answer = null;
    nextWord();
    draw();
  }

  function onTilt(direction) {
    if (stage !== 'playing') return;
    if (direction === 'level') hideAnswer();
    else if (!answer) showAnswer(direction === 'down', true);
  }

  async function countDown() {
    unlockSound();
    const asking = way === 'tilt' ? watchTilt(onTilt) : null;
    stage = 'counting';
    count = 0;
    draw();
    const watching = await asking;
    if (left) {
      watching?.stop();
      return;
    }
    tilt = watching;
    count = 4;
    const step = () => {
      count -= 1;
      if (count === 0) {
        play();
        return;
      }
      tick();
      draw();
      pause = setTimeout(step, 1000);
    };
    // A moment for the tilt sensor to wake up.
    pause = setTimeout(step, 400);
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
    } else if (dataset.way) {
      way = dataset.way;
      store.set('forehead-way', way);
    } else if (dataset.do === 'start') {
      if (onForehead) countDown();
      else play();
      return;
    } else if (dataset.do === 'got' || dataset.do === 'skip') {
      if (stage !== 'playing' || answer) return;
      if (onForehead) {
        showAnswer(dataset.do === 'got', false);
        return;
      }
      words[words.length - 1].got = dataset.do === 'got';
      nextWord();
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
  window.addEventListener('resize', fit);
  draw();

  return () => {
    left = true;
    stopWatching();
    stopTilt();
    window.removeEventListener('resize', fit);
    resetTimer();
  };
}
