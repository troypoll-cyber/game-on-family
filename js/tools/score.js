// Scorekeeper for saved players or teams.
import { findGame } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { addPoints, getBoard, makeTeams, newBoard, removeBoard, undoPoints, zeroScores } from '../scores.js';
import { esc, store } from '../util.js';
import { toolHeader } from './list.js';

const STEPS = [1, 5, 10];

export function renderScore(root, { query }) {
  const game = findGame(query.get('game'));
  const key = game?.id ?? 'general';

  function setUp() {
    let kind = game?.scoreBy ?? 'players';
    let teams = 2;
    root.innerHTML = `
      ${toolHeader('score', game?.name)}
      <div class="page tool-page">
        <div class="chips" role="group" aria-label="Keep score for">
          <button type="button" class="chip" data-kind="players">Players</button>
          <button type="button" class="chip" data-kind="teams">Teams</button>
        </div>
        <section id="who"></section>
        <section id="teams">
          <h2>How many teams?</h2>
          <div class="chips">${[2, 3, 4].map((n) => `<button type="button" class="chip" data-teams="${n}">${n}</button>`).join('')}</div>
          <p class="hint">Want mixed-up teams? Use the <a href="#/tool/teams${game ? `?game=${esc(game.id)}` : ''}">team splitter</a>.</p>
        </section>
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start">Start scoring</button></div>`;

    const start = root.querySelector('#start');
    const draw = () => {
      root.querySelectorAll('[data-kind]').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.kind === kind)));
      root.querySelectorAll('[data-teams]').forEach((chip) => chip.setAttribute('aria-pressed', String(Number(chip.dataset.teams) === teams)));
      root.querySelector('#who').hidden = kind !== 'players';
      root.querySelector('#teams').hidden = kind !== 'teams';
      const ready = kind === 'teams' || playingNow().length >= 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Start scoring' : 'Add at least 2 players';
    };
    drawWhoIsPlaying(root.querySelector('#who'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('.chip');
      if (chip?.dataset.kind) kind = chip.dataset.kind;
      if (chip?.dataset.teams) teams = Number(chip.dataset.teams);
      draw();
    });
    start.addEventListener('click', () => {
      newBoard(key, kind === 'teams' ? makeTeams(teams) : playingNow().map(({ name, color }) => ({ name, color })));
      play();
    });
  }

  function play() {
    let step = store.get('score-step', 1);
    const board = getBoard(key);
    root.innerHTML = `
      ${toolHeader('score', game?.name)}
      <div class="page tool-page">
        <ul class="score-list">
          ${board.sides.map((side, i) => `
            <li class="score-row" style="--side:${esc(side.color)}">
              <button type="button" class="score-button" data-side="${i}" data-sign="-1" aria-label="Take points from ${esc(side.name)}">−</button>
              <div class="score-middle">
                <span class="score-name">${esc(side.name)}</span>
                <strong class="score-number" data-score="${i}" aria-live="polite"></strong>
                ${side.members?.length ? `<span class="score-members">${esc(side.members.join(', '))}</span>` : ''}
              </div>
              <button type="button" class="score-button" data-side="${i}" data-sign="1" aria-label="Give points to ${esc(side.name)}">+</button>
            </li>`).join('')}
        </ul>
        <div class="chips count-by" role="group" aria-label="Count by">
          <span>Count by</span>
          ${STEPS.map((n) => `<button type="button" class="chip" data-step="${n}">${n}</button>`).join('')}
        </div>
        <div class="quiet-row">
          <button type="button" class="quiet-button" id="reset">Set scores to 0</button>
          <button type="button" class="quiet-button" id="change">Change who's playing</button>
        </div>
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" id="undo">Undo</button>
        <button type="button" class="pick-button" id="finish">Finish game</button>
      </div>`;

    const draw = () => {
      const now = getBoard(key);
      now.sides.forEach((side, i) => { root.querySelector(`[data-score="${i}"]`).textContent = side.score; });
      root.querySelector('#undo').disabled = now.log.length === 0;
      root.querySelectorAll('[data-step]').forEach((chip) => chip.setAttribute('aria-pressed', String(Number(chip.dataset.step) === step)));
    };
    const okToClear = (question) => getBoard(key).log.length === 0 || confirm(question);

    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button?.dataset.sign) addPoints(key, Number(button.dataset.side), Number(button.dataset.sign) * step);
      if (button?.dataset.step) {
        step = Number(button.dataset.step);
        store.set('score-step', step);
      }
      draw();
    });
    root.querySelector('#undo').addEventListener('click', () => { undoPoints(key); draw(); });
    root.querySelector('#reset').addEventListener('click', () => {
      if (okToClear('Set every score back to 0?')) { zeroScores(key); draw(); }
    });
    root.querySelector('#finish').addEventListener('click', async () => {
      if (!await finishGame(game, getBoard(key))) return;
      zeroScores(key);
      if (root.querySelector('#finish')) draw();
    });
    root.querySelector('#change').addEventListener('click', () => {
      if (okToClear('Changing players clears these scores. Go ahead?')) { removeBoard(key); setUp(); }
    });
    draw();
  }

  if (getBoard(key)) play();
  else setUp();
}
