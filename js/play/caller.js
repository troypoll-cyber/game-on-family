// Games where the phone is the caller, so everyone can play: Freeze Dance,
// Simon Says, and Red Light, Green Light. Put the phone down and look up!
import { keepAwake } from '../awake.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { playBeat, tick, unlockSound } from '../sound.js';
import { backButton, esc, keepWhole, shuffle } from '../util.js';
import { speak, stopSpeaking } from '../voice.js';

const READY = {
  freeze: ['Ready to dance?', 'Turn the volume up and put the phone down. Dance to the beat, and freeze when it stops.'],
  simon: ['Simon is ready', 'Turn the volume up and put the phone down. Only do it if Simon says! Can\'t hear a voice? Have someone read the screen out loud.'],
  lights: ['Line up!', 'Turn the volume up and leave the phone at the finish line. Can\'t hear a voice? Have someone there read it out loud.'],
};
const SLOWEST = 6500;     // Simon's first commands, in thousandths of a second.
const FASTEST = 3500;

export async function renderCaller(root, { game, color, isCurrent }) {
  const kind = game.play;
  const commands = kind === 'simon' ? await loadList('simon-says') : [];
  if (!isCurrent()) return undefined;

  let running = false;
  let next = null;
  let stopBeat = null;
  let letSleep = null;

  root.innerHTML = `
    <div class="deck-screen" style="--accent:${esc(color)}">
      <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
      <div class="card caller" id="card" aria-live="assertive"></div>
      <div class="deck-actions">
        <button type="button" class="second-button" id="finish">Finish</button>
        <button type="button" class="pick-button" id="start"></button>
      </div>
    </div>`;
  const card = root.querySelector('#card');
  const start = root.querySelector('#start');

  const show = (title, words, look) => {
    card.className = `card caller ${look}`;
    card.innerHTML = `<p class="card-word${title.length > 14 ? ' long' : ''}">${esc(title)}</p>${words ? `<p class="cover-text">${esc(words)}</p>` : ''}`;
    keepWhole(card);
  };
  // Runs the next call after a random wait, given in seconds.
  const later = (call, shortest, longest = shortest) => {
    next = setTimeout(call, (shortest + Math.random() * (longest - shortest)) * 1000);
  };

  function quiet() {
    stopBeat?.();
    stopBeat = null;
  }

  const calls = {
    freeze() {
      show('Dance!', '', 'go');
      stopBeat = playBeat();
      later(() => {
        quiet();
        show('Freeze!', 'Still moving? You\'re out!', 'stop');
        later(calls.freeze, 4, 7);
      }, 5, 20);
    },
    lights() {
      show('Green light', 'Go!', 'go');
      speak('Green light!');
      later(() => {
        show('Red light', 'Stop! Still moving? Back to the start.', 'stop');
        speak('Red light!');
        later(calls.lights, 3, 5);
      }, 2, 6);
    },
    simon: () => callSimon(shuffle(commands), SLOWEST, 0),
  };

  // Starts with two real ones, and never plays more than two tricks in a row.
  function callSimon(pile, gap, done, tricks = 0) {
    const [command, ...rest] = pile.length ? pile : shuffle(commands);
    const trick = done >= 2 && tricks < 2 && Math.random() < 0.35;
    const words = trick ? command : `Simon says ${command[0].toLowerCase()}${command.slice(1)}`;
    show(words, '', 'plain');
    speak(words);
    next = setTimeout(
      () => callSimon(rest, Math.max(FASTEST, gap - 150), done + 1, trick ? tricks + 1 : 0),
      gap,
    );
  }

  function stop() {
    running = false;
    clearTimeout(next);
    quiet();
    stopSpeaking();
    letSleep?.();
    letSleep = null;
  }

  function drawReady() {
    show(...READY[kind], 'covered');
    start.textContent = 'Start';
  }

  function getReady() {
    running = true;
    start.textContent = 'Stop';
    unlockSound();
    letSleep = keepAwake();
    // iPhones only let the app talk later if it first speaks right after a tap.
    if (kind !== 'freeze') speak('Get ready!');
    let count = 3;
    const step = () => {
      if (count === 0) {
        calls[kind]();
        return;
      }
      show(String(count), 'Get ready!', 'covered');
      tick();
      count -= 1;
      later(step, 1);
    };
    step();
  }

  start.addEventListener('click', () => {
    if (running) {
      stop();
      drawReady();
    } else {
      getReady();
    }
  });
  root.querySelector('#finish').addEventListener('click', () => {
    stop();
    drawReady();
    finishGame(game);
  });

  drawReady();
  return stop;
}
