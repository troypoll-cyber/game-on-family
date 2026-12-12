// The Question Game: a scene to act out, and a short timer that starts again
// after every question. Run out of time and you're out.
import { keepAwake } from '../awake.js';
import { cardHtml, openDeck } from '../cards.js';
import { loadDeck } from '../data.js';
import { finishGame } from '../finish.js';
import { resetTimer, setTimer, startTimer, timeLeft, watchTimer } from '../timer.js';
import { backButton, esc, store } from '../util.js';
import { chipRow, pressChips } from './shared.js';

export async function renderQuestions(root, { game, color, isCurrent }) {
  const deck = await loadDeck(game.deck);
  if (!isCurrent()) return undefined;
  const cards = openDeck(game.deck, deck);
  let seconds = store.get('question-seconds', '5');
  let scene = cards.next();
  let asked = 0;
  let stopWatching = () => {};
  const letSleep = keepAwake();

  const stages = {
    ready: () => `
      <div class="card">${cardHtml(deck, scene)}<p class="turn-members">Only questions! First player, start us off.</p></div>
      ${chipRow('seconds', [['3', '3 seconds'], ['5', '5 seconds'], ['8', '8 seconds']], 'Time to think')}
      <div class="deck-actions">
        <button type="button" class="second-button" data-do="scene">New scene</button>
        <button type="button" class="pick-button" data-do="start">Start</button>
      </div>`,
    going: () => `
      <button type="button" class="card next-question" data-do="asked">
        <span class="cover-text">${esc(scene)}</span>
        <span class="count-down" id="clock" role="timer"></span>
        <span class="cover-text">Tap after each question</span>
      </button>
      <div class="deck-actions"><button type="button" class="second-button wide" data-do="out">Out! Not a question, or a repeat</button></div>`,
    out: () => `
      <div class="card covered">
        <p class="turn-name">Out!</p>
        <p class="cover-text">You two asked ${asked} ${asked === 1 ? 'question' : 'questions'}. The next person steps in.</p>
      </div>
      <div class="deck-actions">
        <button type="button" class="second-button" data-do="finish">Finish</button>
        <button type="button" class="pick-button" data-do="scene">New scene</button>
      </div>`,
  };

  function draw(stage) {
    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        <div class="turn-stage">${stages[stage]()}</div>
      </div>`;
    pressChips(root, { seconds });
  }

  function stopClock() {
    stopWatching();
    stopWatching = () => {};
    resetTimer();
  }

  function out() {
    if (!isCurrent()) return;
    stopClock();
    draw('out');
  }

  function giveTime() {
    setTimer(Number(seconds));
    startTimer(out);
  }

  const actions = {
    scene() { scene = cards.next(); draw('ready'); },
    start() {
      asked = 0;
      draw('going');
      giveTime();
      stopWatching = watchTimer(() => {
        const clock = root.querySelector('#clock');
        if (clock) clock.textContent = Math.ceil(timeLeft() / 1000);
      });
    },
    asked() { asked += 1; giveTime(); },
    out,
    finish: () => finishGame(game),
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-seconds]');
    if (!button) return;
    if (button.dataset.do) {
      actions[button.dataset.do]();
      return;
    }
    seconds = button.dataset.seconds;
    store.set('question-seconds', seconds);
    pressChips(root, { seconds });
  };
  root.addEventListener('click', onClick);
  draw('ready');
  return () => {
    root.removeEventListener('click', onClick);
    stopClock();
    letSleep();
  };
}
