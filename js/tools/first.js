// Who goes first? Pick from names, or have everyone put a finger on the screen.
import { COLORS, drawWhoIsPlaying, playingNow } from '../players.js';
import { esc, randomItem } from '../util.js';
import { toolHeader } from './list.js';

const HOLD_MS = 2200;

export function renderFirst(root) {
  let way = playingNow().length >= 2 ? 'names' : 'fingers';
  let stop = () => {};

  root.innerHTML = `
    ${toolHeader('first')}
    <div class="page tool-page first-page">
      <div class="chips" role="group" aria-label="How to choose">
        <button type="button" class="chip" data-way="names">Names</button>
        <button type="button" class="chip" data-way="fingers">Fingers</button>
      </div>
      <div id="way"></div>
    </div>`;
  const box = root.querySelector('#way');

  function names() {
    box.innerHTML = `
      <p class="result" id="result" aria-live="polite" hidden></p>
      <section id="who"></section>
      <button type="button" class="pick-button" id="choose"></button>`;
    const result = box.querySelector('#result');
    const button = box.querySelector('#choose');
    let spin = null;

    drawWhoIsPlaying(box.querySelector('#who'), () => {
      const ready = playingNow().length >= 2;
      button.disabled = !ready;
      button.textContent = ready ? 'Choose someone' : 'Add at least 2 players';
    });

    button.addEventListener('click', () => {
      const players = playingNow();
      const winner = randomItem(players);
      button.disabled = true;
      result.hidden = false;
      result.setAttribute('aria-live', 'off');
      let turn = 0;
      clearInterval(spin);
      spin = setInterval(() => {
        const done = ++turn > 12;
        const player = done ? winner : players[turn % players.length];
        if (done) {
          clearInterval(spin);
          button.disabled = false;
          button.textContent = 'Choose again';
          result.setAttribute('aria-live', 'polite');
        }
        result.style.setProperty('--side', player.color);
        result.innerHTML = done ? `<strong>${esc(player.name)}</strong> goes first` : `<strong>${esc(player.name)}</strong>&nbsp;`;
      }, 90);
      window.scrollTo({ top: 0 });
    });
    stop = () => clearInterval(spin);
  }

  function fingers() {
    box.innerHTML = `
      <div class="finger-pad" id="pad">
        <p id="pad-text">Everyone hold one finger here</p>
      </div>
      <p class="hint">Most iPhones can feel up to 5 fingers at once.</p>`;
    const pad = box.querySelector('#pad');
    const text = box.querySelector('#pad-text');
    const dots = new Map();
    let countdown = null;
    let chosen = false;

    const place = (dot, event) => {
      const edge = pad.getBoundingClientRect();
      dot.style.left = `${event.clientX - edge.left}px`;
      dot.style.top = `${event.clientY - edge.top}px`;
    };
    const restart = () => {
      clearTimeout(countdown);
      if (chosen) return;
      text.textContent = dots.size === 0 ? 'Everyone hold one finger here'
        : dots.size === 1 ? 'Who else is playing?' : 'Hold still...';
      if (dots.size >= 2) countdown = setTimeout(choose, HOLD_MS);
    };
    const choose = () => {
      chosen = true;
      const winner = randomItem([...dots.values()]);
      dots.forEach((dot) => dot.classList.add(dot === winner ? 'winner' : 'loser'));
      text.textContent = 'You go first!';
      navigator.vibrate?.(200);
    };

    pad.addEventListener('pointerdown', (event) => {
      if (chosen) {
        // The last round is over once every finger is up.
        if (dots.size > 0) return;
        chosen = false;
        pad.querySelectorAll('.finger').forEach((dot) => dot.remove());
      }
      const dot = document.createElement('span');
      dot.className = 'finger';
      const used = [...dots.values()].map((other) => other.dataset.color);
      dot.dataset.color = COLORS.find((color) => !used.includes(color)) ?? COLORS[0];
      dot.style.setProperty('--side', dot.dataset.color);
      place(dot, event);
      pad.append(dot);
      dots.set(event.pointerId, dot);
      restart();
    });
    pad.addEventListener('pointermove', (event) => {
      const dot = dots.get(event.pointerId);
      if (dot) place(dot, event);
    });
    const lift = (event) => {
      const dot = dots.get(event.pointerId);
      if (!dot) return;
      dots.delete(event.pointerId);
      // Leave the winner's spot showing after they let go.
      if (!chosen || !dot.classList.contains('winner')) dot.remove();
      restart();
    };
    pad.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    stop = () => {
      clearTimeout(countdown);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
    };
  }

  function draw() {
    stop();
    stop = () => {};
    root.querySelectorAll('[data-way]').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.way === way)));
    if (way === 'names') names();
    else fingers();
  }
  root.querySelectorAll('[data-way]').forEach((chip) => {
    chip.addEventListener('click', () => { way = chip.dataset.way; draw(); });
  });
  draw();
  return () => stop();
}
