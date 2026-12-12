// Dice and coin flip.
import { store } from '../util.js';
import { toolHeader } from './list.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Which of the nine spots are filled for each number.
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (value) => `
  <svg class="die" viewBox="0 0 100 100" role="img" aria-label="${value}">
    <rect x="3" y="3" width="94" height="94" rx="20" fill="#FFFFFF" stroke="#07363B" stroke-width="6"/>
    ${PIPS[value].map((spot) => `<circle cx="${26 + (spot % 3) * 24}" cy="${26 + Math.floor(spot / 3) * 24}" r="9.5" fill="#07363B"/>`).join('')}
  </svg>`;

export function renderDice(root) {
  let count = store.get('dice', 2);
  let timer = null;

  root.innerHTML = `
    ${toolHeader('dice')}
    <div class="page tool-page">
      <div class="chips" role="group" aria-label="How many dice">
        ${[1, 2, 3, 4, 5, 6].map((n) => `<button type="button" class="chip" data-count="${n}">${n}</button>`).join('')}
      </div>
      <div class="dice" id="dice"></div>
      <p class="result plain" id="total" aria-live="polite"></p>
    </div>
    <div class="action-bar"><button type="button" class="pick-button" id="roll">Roll</button></div>`;

  const show = (final) => {
    const values = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6));
    root.querySelector('#dice').innerHTML = values.map(die).join('');
    root.querySelector('#total').textContent = final && count > 1 ? `Total: ${values.reduce((a, b) => a + b)}` : '';
  };
  const roll = () => {
    clearInterval(timer);
    let turns = calm() ? 1 : 8;
    timer = setInterval(() => {
      turns -= 1;
      show(turns <= 0);
      if (turns <= 0) clearInterval(timer);
    }, 70);
  };
  const draw = () => root.querySelectorAll('[data-count]').forEach((chip) => {
    chip.setAttribute('aria-pressed', String(Number(chip.dataset.count) === count));
  });

  root.querySelectorAll('[data-count]').forEach((chip) => chip.addEventListener('click', () => {
    count = Number(chip.dataset.count);
    store.set('dice', count);
    draw();
    roll();
  }));
  root.querySelector('#roll').addEventListener('click', roll);
  draw();
  show(true);
  root.querySelector('#total').textContent = 'Tap Roll to start';
  return () => clearInterval(timer);
}

export function renderCoin(root) {
  let timer = null;
  let turns = 0;
  root.innerHTML = `
    ${toolHeader('coin')}
    <div class="page tool-page">
      <div class="coin-space"><div class="coin" id="coin">
        <span class="coin-face">Heads</span><span class="coin-face tails">Tails</span>
      </div></div>
      <p class="result plain" id="side" aria-live="polite">Call it in the air!</p>
    </div>
    <div class="action-bar"><button type="button" class="pick-button" id="flip">Flip</button></div>`;

  const coin = root.querySelector('#coin');
  const button = root.querySelector('#flip');
  button.addEventListener('click', () => {
    const tails = Math.random() < 0.5;
    // Always turn forward: four full spins, then land on the right side.
    turns = (Math.floor(turns) + 4) + (tails ? 0.5 : 0);
    button.disabled = true;
    root.querySelector('#side').textContent = 'Call it in the air!';
    coin.style.transform = `rotateX(${turns * 360}deg)`;
    timer = setTimeout(() => {
      root.querySelector('#side').textContent = tails ? 'Tails!' : 'Heads!';
      button.disabled = false;
    }, calm() ? 0 : 1300);
  });
  return () => clearTimeout(timer);
}
