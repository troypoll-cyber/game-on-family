// Fancy Car Spotting. Tap a car, then its bonuses. The phone does the math.
import { ask } from '../ask.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { clockText, isRunning, setTimer, startTimer, timeLeft, totalTime, watchTimer } from '../timer.js';
import { esc, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

// The car being scored: { base, color, top, double }. Bonuses belong to it, so
// they can be tapped in any order and changed.
export const carPoints = (car) => (car ? (car.base + car.color + car.top) * (car.double ? 2 : 1) : 0);
const scoreOf = (side) => side.score + carPoints(side.car);
const plus = (points) => (points > 0 ? `+${points}` : `−${Math.abs(points)}`);

// False after the phone restarts the app, so the game clock can be brought back.
let clockSet = false;

export async function renderFancy(root, { game, color, isCurrent }) {
  const rules = await loadList('fancy-cars');
  if (!isCurrent()) return undefined;
  const biggest = Math.max(...rules.cars.map((kind) => kind.points));

  const load = () => store.get('fancy', null);
  const save = (state) => store.set('fancy', state);
  let stopWatching = () => {};

  const guide = `
    <details class="filters"><summary>Which cars count?</summary>
      <div class="car-guide">
        ${rules.cars.map((kind) => `<h3>${esc(kind.name)}: ${kind.points} ${kind.points === 1 ? 'point' : 'points'}</h3><p>${esc(kind.list.join(', '))}</p>`).join('')}
        <h3>Color bonus</h3>
        ${rules.colors.map((kind) => `<p>${plus(kind.points)}: ${esc(kind.list.join(', '))}</p>`).join('')}
        <p>White, black, silver and gray get no bonus.</p>
        <h3>Extras</h3>
        <p>Convertible with the top down: ${plus(rules.convertible)}</p>
        <p>Exotic in a bonus color: the whole car counts double</p>
        <p>Wrong brand called: ${plus(rules.wrong)}</p>
      </div>
    </details>`;

  function setUp() {
    let goal = store.get('fancy-goal', 'points');
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <section id="who"></section>
        <section><h2>How do we win?</h2>
          ${chipRow('goal', [['points', `First to ${rules.goal}`], ['15', '15 min'], ['30', '30 min'], ['60', '60 min']], 'How to win')}
          <p class="hint">With a time limit, the high score wins.</p></section>
        ${guide}
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    const draw = () => {
      pressChips(root, { goal });
      const ready = playingNow().length >= 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Start spotting' : 'Add at least 2 players';
    };
    drawWhoIsPlaying(root.querySelector('#who'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-goal]');
      if (!chip) return;
      goal = chip.dataset.goal;
      draw();
    });
    start.addEventListener('click', () => {
      store.set('fancy-goal', goal);
      save({ goal, endAt: goal === 'points' ? null : Date.now() + Number(goal) * 60_000, active: 0, past: [], sides: playingNow().map(({ name, color: own }) => ({ name, color: own, score: 0, car: null })) });
      if (goal !== 'points') {
        setTimer(Number(goal) * 60);
        startTimer();
        clockSet = true;
      }
      play();
      window.scrollTo({ top: 0 });
    });
  }

  function openCard(side) {
    const { car } = side;
    const button = (act, value, label, words, on, off = false) => `
      <button type="button" data-act="${act}" data-value="${value}" aria-pressed="${on}"${off ? ' disabled' : ''}>
        <strong>${label}</strong><span>${esc(words)}</span>
      </button>`;
    const canDouble = car?.base === biggest && car.color > 0;
    const total = carPoints(car);
    return `
      <p class="car-words" aria-live="polite">${car ? `This car: ${total} ${total === 1 ? 'point' : 'points'}` : 'Tap the car they spotted'}</p>
      <div class="car-buttons">
        ${rules.cars.map((kind) => button('car', kind.points, plus(kind.points), kind.name, car?.base === kind.points)).join('')}
        ${rules.colors.map((kind) => button('color', kind.points, plus(kind.points), kind.name, car?.color === kind.points, !car)).join('')}
        ${button('top', rules.convertible, plus(rules.convertible), 'Top down', Boolean(car?.top), !car)}
        ${button('double', 2, '×2', 'Jackpot', Boolean(car?.double), !canDouble)}
        ${button('wrong', rules.wrong, plus(rules.wrong), 'Wrong call', false)}
      </div>`;
  }

  function play() {
    const { goal, endAt } = load();
    let savedEnd = endAt;
    if (goal !== 'points' && !clockSet) {
      clockSet = true;
      if (endAt > Date.now()) {
        setTimer((endAt - Date.now()) / 1000);
        startTimer();
      }
    }
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <p class="fancy-goal" id="goal"></p>
        <ul class="fancy-list" id="sides"></ul>
        ${guide}
        <button type="button" class="quiet-button" id="change">Start a new game</button>
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" id="undo">Undo</button>
        <button type="button" class="pick-button" id="finish">Finish game</button>
      </div>`;

    const drawGoal = () => {
      const box = root.querySelector('#goal');
      if (!box) return;
      const winners = goal === 'points' ? load().sides.filter((side) => scoreOf(side) >= rules.goal) : [];
      box.classList.toggle('reached', winners.length > 0);
      if (winners.length) box.textContent = `${winners.map((side) => side.name).join(' and ')} reached ${rules.goal}! Tap Finish game.`;
      else if (goal === 'points') box.textContent = `First to ${rules.goal} wins`;
      else if (isRunning()) {
        box.textContent = `${clockText(timeLeft())} left. High score wins.`;
        // Pausing moves the finish time, so keep the saved one right.
        const end = Date.now() + timeLeft();
        if (Math.abs(end - savedEnd) > 2000) {
          savedEnd = end;
          save({ ...load(), endAt: end });
        }
      } else if (timeLeft() < totalTime()) box.textContent = `Clock paused at ${clockText(timeLeft())}.`;
      else box.textContent = 'Time\'s up! High score wins. Tap Finish game.';
    };
    const draw = () => {
      const state = load();
      root.querySelector('#undo').disabled = state.past.length === 0;
      root.querySelector('#sides').innerHTML = state.sides.map((side, i) => `
        <li class="fancy-card${i === state.active ? ' open' : ''}" style="--side:${esc(side.color)}">
          <button type="button" class="fancy-top" data-open="${i}" aria-expanded="${i === state.active}">
            <span>${esc(side.name)}</span><strong>${scoreOf(side)}</strong>
          </button>
          ${i === state.active ? openCard(side) : ''}
        </li>`).join('');
      drawGoal();
    };

    root.querySelector('#sides').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const state = load();
      if (button.dataset.open) {
        state.active = Number(button.dataset.open);
        save(state);
        draw();
        return;
      }
      const side = state.sides[state.active];
      const { act } = button.dataset;
      const value = Number(button.dataset.value);
      state.past = [...state.past, { active: state.active, score: side.score, car: side.car && { ...side.car } }].slice(-100);
      if (act === 'car' || act === 'wrong') {
        // A new call locks in the points from the car before it.
        side.score += carPoints(side.car) + (act === 'wrong' ? value : 0);
        side.car = act === 'car' ? { base: value, color: 0, top: 0, double: false } : null;
      }
      if (act === 'color') {
        side.car.color = side.car.color === value ? 0 : value;
        if (!side.car.color) side.car.double = false;
      }
      if (act === 'top') side.car.top = side.car.top ? 0 : value;
      if (act === 'double') side.car.double = !side.car.double;
      save(state);
      navigator.vibrate?.(30);
      draw();
    });
    root.querySelector('#undo').addEventListener('click', () => {
      const state = load();
      const last = state.past.pop();
      if (!last) return;
      state.active = last.active;
      Object.assign(state.sides[last.active], { score: last.score, car: last.car });
      save(state);
      draw();
    });

    const end = () => {
      stopWatching();
      if (goal !== 'points') setTimer(60);
      save(null);
      if (root.querySelector('#sides')) setUp();
    };
    root.querySelector('#finish').addEventListener('click', async () => {
      const { sides, past } = load();
      const board = { log: past, sides: sides.map((side) => ({ name: side.name, score: scoreOf(side) })) };
      if (await finishGame(game, board)) end();
    });
    root.querySelector('#change').addEventListener('click', async () => {
      if (load().past.length > 0) {
        const answer = await ask({
          title: 'Start a new game?',
          text: 'This clears these scores.',
          choices: [{ id: 'yes', label: 'New game' }, { id: 'no', label: 'Keep playing', quiet: true }],
        });
        if (answer !== 'yes') return;
      }
      end();
    });
    draw();
    if (goal !== 'points') stopWatching = watchTimer(drawGoal);
  }

  if (load()) play();
  else setUp();
  return () => stopWatching();
}
