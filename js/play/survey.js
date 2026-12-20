// Survey Showdown: two teams try to find the top answers to a survey.
// The host holds the phone and taps each answer as a team says it.
import { celebrate } from '../celebrate.js';
import { levelChips, openDeck } from '../cards.js';
import { loadList } from '../data.js';
import { inSeason } from '../filters.js';
import { finishGame } from '../finish.js';
import { COLORS } from '../players.js';
import { addPoints, getBoard, newBoard, removeBoard, zeroScores } from '../scores.js';
import { ding, strike, unlockSound } from '../sound.js';
import { backButton, esc, store } from '../util.js';
import { playHeader } from './shared.js';

const GOAL = 300;
const TIMES = (round) => (round >= 5 ? 3 : round === 4 ? 2 : 1);
const TIMES_WORDS = { 2: 'Double points!', 3: 'Triple points!' };

export async function renderSurvey(root, { game, color, isCurrent }) {
  const deck = await loadList('surveys');
  if (!isCurrent()) return undefined;
  const fresh = store.get('deck:surveys', null) === null;
  const cards = openDeck('surveys', deck);
  if (fresh && inSeason()) cards.setGroup(deck.groups.findIndex((group) => group.name === 'Christmas'));

  let board = getBoard(game.id);
  // The round in play is saved, so a phone call or a locked screen loses nothing.
  let round = store.get('survey-round', null);
  let peek = store.get('survey-peek', true);
  const save = () => store.set('survey-round', round);

  function newRound(number) {
    round = {
      number, survey: cards.next(), shown: [], strikes: 0,
      control: null, stealing: false, done: false, winner: null, award: 0, allShown: false,
    };
    save();
  }

  function setUp() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <form class="page tool-page" id="teams" autocomplete="off">
        <div class="bowl-name"><label for="team-0">Team 1</label>
          <input id="team-0" maxlength="20" required autocapitalize="words" value="Orange team"></div>
        <div class="bowl-name"><label for="team-1">Team 2</label>
          <input id="team-1" maxlength="20" required autocapitalize="words" value="Teal team"></div>
        <div><h2>Surveys</h2>${levelChips(deck)}</div>
        <p class="hint">One grown-up is the host and holds the phone. The host can see the answers, so keep the screen facing you.</p>
      </form>
      <div class="action-bar"><button type="submit" form="teams" class="pick-button">Start the show</button></div>`;
    const pressGroup = () => root.querySelectorAll('[data-group]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.group) === cards.group));
    });
    pressGroup();
    root.querySelector('form').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-group]');
      if (!chip) return;
      cards.setGroup(Number(chip.dataset.group));
      pressGroup();
    });
    root.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const names = [0, 1].map((i) => root.querySelector(`#team-${i}`).value.trim() || `Team ${i + 1}`);
      board = newBoard(game.id, names.map((name, i) => ({ name, color: COLORS[i] })));
      newRound(1);
      draw();
      window.scrollTo(0, 0);
    });
  }

  const bank = () => round.shown.reduce((sum, i) => sum + round.survey.a[i][1], 0);
  const team = (i) => esc(board.sides[i].name);

  function tiles() {
    const { a } = round.survey;
    const rows = Math.ceil(a.length / 2);
    return `
      <div class="survey-board" style="--rows:${rows}">
        ${a.map(([answer, points], i) => {
          const open = round.shown.includes(i) || round.allShown;
          return open
            ? `<button type="button" class="tile open${round.shown.includes(i) ? '' : ' missed'}" disabled>
                <span class="tile-answer">${esc(answer)}</span><strong>${points}</strong></button>`
            : `<button type="button" class="tile" data-tile="${i}"${round.done ? ' disabled' : ''}>
                <span class="tile-number">${i + 1}</span>${peek ? `<span class="tile-peek">${esc(answer)} · ${points}</span>` : ''}</button>`;
        }).join('')}
      </div>`;
  }

  function status() {
    const times = TIMES(round.number);
    const x = (count) => `<span class="strikes" aria-label="${count} strikes">${'✗'.repeat(count)}</span>`;
    if (round.done) {
      const words = round.winner === null || !round.award ? 'No points this time.'
        : `${team(round.winner)} wins ${round.award} points!`;
      return [words, round.allShown || round.shown.length === round.survey.a.length
        ? [['next', 'Next survey']]
        : [['reveal', 'Show the rest', true], ['next', 'Next survey']]];
    }
    if (round.stealing) {
      const other = 1 - round.control;
      return [`${team(other)} can steal! One guess, talk it over first. ${x(3)}`,
        [['missed', 'Steal missed', true]]];
    }
    if (round.control === null) {
      return [`Face-off! One player from each team slaps the table to answer first. ${times > 1 ? TIMES_WORDS[times] : ''}`,
        board.sides.map((side, i) => [`control-${i}`, `${esc(side.name)} plays`, i === 1])];
    }
    return [`${team(round.control)} is playing. ${x(round.strikes)}`, [['wrong', '✗ Wrong answer']]];
  }

  function draw() {
    const [words, buttons] = status();
    root.innerHTML = `
      <div class="deck-screen survey-screen">
        <header class="deck-top">${backButton}<h1>Round ${round.number}</h1></header>
        <div class="turn-stage">
          <div class="survey-question">
            <p>${esc(round.survey.q)}</p>
            <p class="survey-bank">${bank()}${TIMES(round.number) > 1 ? ` × ${TIMES(round.number)}` : ''}</p>
          </div>
          ${tiles()}
          <p class="survey-status" aria-live="polite">${words}</p>
          <div class="deck-actions">
            ${buttons.map(([id, label, second]) => `<button type="button" class="${second ? 'second-button' : 'pick-button'}" data-do="${id}">${label}</button>`).join('')}
          </div>
          <div class="score-strip" aria-label="Scores">
            ${board.sides.map((side) => `
              <button type="button" disabled style="--side:${esc(side.color)}"><span>${esc(side.name)}</span><strong>${side.score}</strong></button>`).join('')}
          </div>
          <div class="quiet-row">
            <button type="button" class="quiet-button" data-do="peek">${peek ? 'Hide the answers' : 'Show me the answers'}</button>
            ${round.shown.length || round.done ? '' : '<button type="button" class="quiet-button" data-do="skip">Different survey</button>'}
            <button type="button" class="quiet-button" data-do="finish">Finish game</button>
            ${board.log.length ? '' : '<button type="button" class="quiet-button" data-do="teams">Change teams</button>'}
          </div>
        </div>
      </div>`;
  }

  function endRound(winner) {
    round.done = true;
    round.winner = winner;
    round.award = winner === null ? 0 : bank() * TIMES(round.number);
    if (winner !== null && round.award > 0) {
      board = addPoints(game.id, winner, round.award);
      const champ = board.sides.find((side) => side.score >= GOAL);
      if (champ) celebrate(`${champ.name} wins!`, `First to ${GOAL} points`);
    }
    save();
  }

  function showX(count) {
    document.querySelector('.strike-flash')?.remove();
    const box = document.createElement('div');
    box.className = 'strike-flash';
    box.setAttribute('aria-hidden', 'true');
    box.textContent = '✗'.repeat(count);
    document.body.append(box);
    setTimeout(() => box.remove(), 1100);
  }

  function takeControl(i) {
    round.control = i;
    // Every answer may already be up from the face-off.
    if (round.shown.length === round.survey.a.length) endRound(i);
    save();
  }

  function reveal(i) {
    unlockSound();
    ding();
    round.shown.push(i);
    if (round.stealing) endRound(1 - round.control);
    else if (round.control !== null && round.shown.length === round.survey.a.length) endRound(round.control);
    save();
  }

  const actions = {
    'control-0': () => takeControl(0),
    'control-1': () => takeControl(1),
    wrong() {
      unlockSound();
      strike();
      round.strikes += 1;
      showX(round.strikes);
      if (round.strikes >= 3) round.stealing = true;
      save();
    },
    missed() {
      unlockSound();
      strike();
      showX(1);
      endRound(round.control);
    },
    reveal() { round.allShown = true; save(); },
    next() { newRound(round.number + 1); },
    skip() { round.survey = cards.next(); save(); },
    peek() {
      peek = !peek;
      store.set('survey-peek', peek);
    },
    teams() {
      removeBoard(game.id);
      board = null;
      round = null;
      save();
      setUp();
      return false;
    },
    finish() {
      finishGame(game, board).then((done) => {
        if (!done) return;
        board = zeroScores(game.id);
        newRound(1);
        if (isCurrent()) draw();
      });
      return false;
    },
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-do], [data-tile]');
    if (!button || !board || !round) return;
    if (button.dataset.tile) reveal(Number(button.dataset.tile));
    else if (actions[button.dataset.do]() === false) return;
    draw();
  };
  root.addEventListener('click', onClick);

  if (board && round) draw();
  else if (board) {
    newRound(1);
    draw();
  } else setUp();
  return () => root.removeEventListener('click', onClick);
}
