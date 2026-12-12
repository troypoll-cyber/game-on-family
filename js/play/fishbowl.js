// Fishbowl. Everyone secretly adds names, then the same names are played three
// ways. A turn only counts once the team has checked it, so nothing is lost if
// the phone stops partway through.
import { ask } from '../ask.js';
import { celebrate } from '../celebrate.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { makeTeams } from '../scores.js';
import { cheer, unlockSound } from '../sound.js';
import { clockText, resetTimer, setTimer, startTimer, timeLeft, watchTimer } from '../timer.js';
import { backButton, esc, fitText, shuffle, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

const ROUNDS = [
  { name: 'Describe it', rule: 'Say anything except the name or any part of it.' },
  { name: 'One word', rule: 'Say just one word for each name. Choose it well!' },
  { name: 'Act it out', rule: 'No talking and no sounds.' },
];

export function renderFishbowl(root, { game, color, isCurrent }) {
  const seconds = game.timer ?? 60;
  let state = store.get('fishbowl', null);
  let stopWatching = () => {};
  const save = () => store.set('fishbowl', state);
  const side = () => state.sides[state.turn];
  const clueGiver = () => side().members[side().clue % side().members.length];

  const frame = (inside) => {
    root.innerHTML = `
      <div class="deck-screen" style="--accent:${esc(side().color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1><p class="turn-clock" id="clock" role="timer" hidden></p></header>
        <div class="turn-stage">${inside}</div>
      </div>`;
    window.scrollTo(0, 0);
  };
  const on = (selector, action) => root.querySelector(selector)?.addEventListener('click', action);

  function setUp() {
    let each = store.get('fishbowl-each', '2');
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <section id="who"></section>
        <section><h2>How many names does each person add?</h2>
          ${chipRow('each', [['2', '2'], ['3', '3'], ['4', '4']], 'Names each')}
          <p class="hint" id="total"></p></section>
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    const draw = () => {
      pressChips(root, { each });
      const players = playingNow().length;
      root.querySelector('#total').textContent = players >= 4 ? `That puts ${players * Number(each)} names in the bowl.` : '';
      start.disabled = players < 4;
      start.textContent = players < 4 ? 'Add at least 4 players' : 'Make teams';
    };
    drawWhoIsPlaying(root.querySelector('#who'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-each]');
      if (!chip) return;
      each = chip.dataset.each;
      store.set('fishbowl-each', each);
      draw();
    });
    start.addEventListener('click', () => {
      state = {
        stage: 'teams', each: Number(each), players: playingNow().map((player) => player.name),
        bowl: [], writer: 0, pile: [], round: 0, turn: 0, words: [],
      };
      splitTeams();
      draws[state.stage]();
    });
  }

  function splitTeams() {
    const mixed = shuffle(state.players);
    state.sides = makeTeams(2).map((team, i) => ({ ...team, score: 0, clue: 0, members: mixed.filter((_, place) => place % 2 === i) }));
    save();
  }

  function drawTeams() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <ul class="team-list">
          ${state.sides.map((team) => `<li style="--side:${esc(team.color)}"><h2>${esc(team.name)}</h2><p>${esc(team.members.join(', '))}</p></li>`).join('')}
        </ul>
        <p class="hint">Sit so the two teams take turns around the circle. Next, everyone secretly adds names of famous people, real or made up.</p>
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" id="mix">Mix again</button>
        <button type="button" class="pick-button" id="go">Add names</button>
      </div>`;
    on('#mix', () => {
      splitTeams();
      drawTeams();
    });
    on('#go', () => {
      state.stage = 'names';
      save();
      drawPassTo();
    });
  }

  function drawPassTo() {
    const name = state.players[state.writer];
    frame(`
      <div class="card covered">
        <p class="cover-text">Pass the phone to</p>
        <p class="turn-name">${esc(name)}</p>
        <p class="turn-members">Everyone else, no peeking!</p>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="me">I'm ${esc(name)}</button></div>`);
    on('#me', drawWriting);
  }

  function drawWriting() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <form class="page tool-page" id="names" autocomplete="off">
        <h2>${esc(state.players[state.writer])}, add ${state.each} famous people</h2>
        <p class="hint">Real or made up. Pick names most of the group will know.</p>
        ${Array.from({ length: state.each }, (_, i) => `
          <div class="bowl-name"><label for="name-${i}">Name ${i + 1}</label>
            <input id="name-${i}" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" enterkeyhint="${i + 1 === state.each ? 'done' : 'next'}"></div>`).join('')}
        <p class="problem" id="problem" role="alert"></p>
      </form>
      <div class="action-bar"><button type="submit" form="names" class="pick-button">Hide and pass on</button></div>`;
    window.scrollTo(0, 0);
    root.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const taken = new Set(state.bowl.map((name) => name.toLowerCase()));
      const names = [];
      for (const input of root.querySelectorAll('input')) {
        const name = input.value.trim().replace(/\s+/g, ' ');
        const problem = !name ? 'Fill in every name first.'
          : taken.has(name.toLowerCase()) ? `${name} is already in the bowl. Pick someone else.` : '';
        if (problem) {
          root.querySelector('#problem').textContent = problem;
          input.focus();
          return;
        }
        taken.add(name.toLowerCase());
        names.push(name);
      }
      state.bowl.push(...names);
      state.writer += 1;
      if (state.writer === state.players.length) {
        state.pile = shuffle(state.bowl);
        state.stage = 'ready';
      }
      save();
      draws[state.stage]();
    });
  }

  const scoreStrip = () => `
    <div class="score-strip" role="group" aria-label="Whose turn">
      ${state.sides.map((team, i) => `
        <button type="button" data-side="${i}" aria-pressed="${i === state.turn}" style="--side:${esc(team.color)}">
          <span>${esc(team.name)}</span><strong>${team.score}</strong>
        </button>`).join('')}
    </div>`;

  function drawReady() {
    const round = ROUNDS[state.round];
    const { length } = state.pile;
    frame(`
      <div class="card covered">
        <p class="turn-members">Round ${state.round + 1} of 3</p>
        <p class="turn-name">${round.name}</p>
        <p class="cover-text">${round.rule}</p>
        <p class="turn-members">${esc(side().name)}: ${esc(clueGiver())} takes the phone and gives the clues. ${length} ${length === 1 ? 'name' : 'names'} in the bowl.</p>
      </div>
      ${scoreStrip()}
      <div class="deck-actions">
        <button type="button" class="second-button" id="quit">Quit</button>
        <button type="button" class="pick-button" id="start">Start ${seconds} seconds</button>
      </div>`);
    root.querySelector('.score-strip').addEventListener('click', (event) => {
      const button = event.target.closest('[data-side]');
      if (!button) return;
      state.turn = Number(button.dataset.side);
      save();
      drawReady();
    });
    on('#start', playTurn);
    on('#quit', async () => {
      const answer = await ask({
        title: 'Quit this game?',
        text: 'This empties the bowl and clears the scores.',
        choices: [{ id: 'yes', label: 'Quit' }, { id: 'no', label: 'Keep playing', quiet: true }],
      });
      if (answer === 'yes') clear();
    });
  }

  function playTurn() {
    unlockSound();
    const waiting = shuffle(state.pile);
    const got = [];
    const skipped = new Set();
    let over = false;

    const finish = () => {
      if (over || !isCurrent()) return;
      over = true;
      stopWatching();
      // Whatever was showing or skipped can still be counted on the next screen.
      if (waiting.length) skipped.add(waiting[0]);
      state.words = [
        ...got.map((name) => ({ name, got: true })),
        ...[...skipped].filter((name) => !got.includes(name)).map((name) => ({ name, got: false })),
      ];
      state.stage = 'check';
      save();
      drawCheck();
    };

    frame(`
      <div class="card"><p class="card-word fitted" id="word"></p></div>
      <div class="deck-actions">
        <button type="button" class="second-button wide" id="skip">Skip</button>
        <button type="button" class="pick-button" id="got">Got it</button>
      </div>`);
    root.querySelector('.deck-screen').classList.add('on-turn');
    const word = root.querySelector('#word');
    const draw = () => {
      word.textContent = waiting[0];
      fitText(word);
      root.querySelector('#skip').disabled = waiting.length < 2;
    };
    on('#got', () => {
      got.push(waiting.shift());
      navigator.vibrate?.(40);
      if (waiting.length) draw();
      else {
        resetTimer();
        cheer();
        finish();
      }
    });
    on('#skip', () => {
      skipped.add(waiting[0]);
      waiting.push(waiting.shift());
      draw();
    });
    draw();

    setTimer(seconds);
    startTimer(finish);
    const clock = root.querySelector('#clock');
    clock.hidden = false;
    stopWatching = watchTimer(() => {
      clock.textContent = clockText(timeLeft());
      clock.classList.toggle('low', timeLeft() <= 10_000);
    });
  }

  function drawCheck() {
    const total = state.words.filter((word) => word.got).length;
    const empty = total === state.pile.length;
    frame(`
      <div class="card turn-result">
        <p class="turn-name">${empty ? 'The bowl is empty!' : 'Time!'} ${esc(side().name)}: ${total} ${total === 1 ? 'point' : 'points'}</p>
        <p>Tap a name to change whether it counts.${empty ? '' : ' The rest go back in the bowl.'}</p>
        <ul class="turn-words">
          ${state.words.map((word, i) => `
            <li><button type="button" data-word="${i}" aria-pressed="${word.got}">
              <span>${esc(word.name)}</span><span>${word.got ? 'Got it' : 'No point'}</span>
            </button></li>`).join('')}
        </ul>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="next">${empty ? (state.round === 2 ? 'See who won' : 'Next round') : 'Next turn'}</button></div>`);
    root.querySelector('.turn-words').addEventListener('click', (event) => {
      const button = event.target.closest('[data-word]');
      if (!button) return;
      const word = state.words[Number(button.dataset.word)];
      word.got = !word.got;
      save();
      drawCheck();
    });
    on('#next', count);
  }

  // Adds the checked turn to the score and moves the game along.
  function count() {
    const got = state.words.filter((word) => word.got).map((word) => word.name);
    side().score += got.length;
    side().clue += 1;
    state.pile = state.pile.filter((name) => !got.includes(name));
    state.words = [];
    state.turn = 1 - state.turn;
    state.stage = 'ready';
    if (state.pile.length === 0) {
      state.round += 1;
      if (state.round === ROUNDS.length) state.stage = 'over';
      else state.pile = shuffle(state.bowl);
    }
    save();
    draws[state.stage]();
    if (state.stage === 'over') celebrate(winner(), `${state.sides[0].score} to ${state.sides[1].score}`).then(end);
  }

  function winner() {
    const [a, b] = state.sides;
    return a.score === b.score ? 'It\'s a tie!' : `${(a.score > b.score ? a : b).name} wins!`;
  }

  function drawOver() {
    frame(`
      <div class="card covered">
        <p class="turn-name">${winner()}</p>
        <p class="cover-text">${state.sides.map((team) => `${esc(team.name)}: ${team.score}`).join('<br>')}</p>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="end">Finish game</button></div>`);
    on('#end', end);
  }

  async function end() {
    if (isCurrent() && await finishGame(game, null, { title: winner() })) clear();
  }

  function clear() {
    state = null;
    save();
    if (isCurrent()) setUp();
  }

  const draws = { teams: drawTeams, names: drawPassTo, ready: drawReady, check: drawCheck, over: drawOver };
  if (state) draws[state.stage]();
  else setUp();
  return () => {
    stopWatching();
    resetTimer();
  };
}
