// The timer screen. The countdown itself lives in ../timer.js.
import { findGame } from '../data.js';
import { clockText, isRunning, pauseTimer, resetTimer, setTimer, startTimer, timeLeft, totalTime, watchTimer } from '../timer.js';
import { toolHeader } from './list.js';

const PRESETS = [[5, '5 sec'], [30, '30 sec'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [900, '15 min'], [1800, '30 min'], [3600, '60 min']];

export function renderTimer(root, { query }) {
  const game = findGame(query.get('game'));
  if (game?.timer && !isRunning() && timeLeft() === totalTime()) setTimer(game.timer);

  root.innerHTML = `
    ${toolHeader('timer', game?.name)}
    <div class="page tool-page timer-page">
      <p class="big-clock" id="clock" role="timer"></p>
      <div class="timer-track" aria-hidden="true"><div id="track"></div></div>
      <div class="chips adjust">
        <button type="button" class="chip" data-add="-30">− 30 sec</button>
        <button type="button" class="chip" data-add="30">+ 30 sec</button>
      </div>
      <div class="chips presets" role="group" aria-label="Set the timer">
        ${PRESETS.map(([seconds, label]) => `<button type="button" class="chip" data-seconds="${seconds}">${label}</button>`).join('')}
      </div>
    </div>
    <div class="action-bar">
      <button type="button" class="second-button" id="reset">Reset</button>
      <button type="button" class="pick-button" id="go"></button>
    </div>`;

  const clock = root.querySelector('#clock');
  const goButton = root.querySelector('#go');

  root.querySelector('.timer-page').addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (chip?.dataset.seconds) setTimer(Number(chip.dataset.seconds));
    if (chip?.dataset.add) setTimer(Math.min(5940, Math.max(5, totalTime() / 1000 + Number(chip.dataset.add))));
  });
  goButton.addEventListener('click', () => (isRunning() ? pauseTimer() : startTimer()));
  root.querySelector('#reset').addEventListener('click', resetTimer);

  return watchTimer(() => {
    const ms = timeLeft();
    const running = isRunning();
    const fresh = !running && ms === totalTime();
    clock.textContent = clockText(ms);
    clock.classList.toggle('low', running && ms <= 10_000);
    root.querySelector('#track').style.transform = `scaleX(${ms / totalTime()})`;
    goButton.textContent = running ? 'Pause' : fresh ? 'Start' : 'Keep going';
    root.querySelector('#reset').disabled = fresh;
    root.querySelectorAll('[data-add]').forEach((chip) => { chip.disabled = !fresh; });
    root.querySelectorAll('[data-seconds]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.seconds) * 1000 === totalTime()));
    });
  });
}
