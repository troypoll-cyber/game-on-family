// Hangman on the phone. Each wrong letter pops one of seven balloons.
import { celebrate } from '../celebrate.js';
import { finishGame } from '../finish.js';
import { pass, unlockSound } from '../sound.js';
import { esc, store } from '../util.js';
import { playHeader } from './shared.js';

const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const BALLOONS = 7;

// Capitals with accents taken off, so E finds the é in café.
const plain = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const isLetter = (letter) => /^[A-Z]$/.test(letter);

export function renderHangman(root, { game, color, isCurrent }) {
  let state = store.get('hangman', null);      // { word, hint, tried: [] }
  const save = () => store.set('hangman', state);

  function write() {
    root.innerHTML = `
      ${playHeader(game, color)}
      <form class="page tool-page" id="secret" autocomplete="off">
        <p class="hint">One person types a secret word while everyone else looks away.</p>
        <div class="bowl-name"><label for="word">Secret word or phrase</label>
          <input id="word" maxlength="30" required autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" enterkeyhint="next"></div>
        <div class="bowl-name"><label for="clue">Hint (optional)</label>
          <input id="clue" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="A kind of food"></div>
        <p class="problem" id="problem" role="alert"></p>
      </form>
      <div class="action-bar"><button type="submit" form="secret" class="pick-button">Hide it and play</button></div>`;
    root.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const word = plain(root.querySelector('#word').value.trim().replace(/\s+/g, ' '));
      if ([...word].filter(isLetter).length < 2) {
        root.querySelector('#problem').textContent = 'Use a word with at least 2 letters.';
        return;
      }
      state = { word, hint: root.querySelector('#clue').value.trim(), tried: [] };
      save();
      play();
      window.scrollTo(0, 0);
    });
  }

  function play() {
    const { word, hint, tried } = state;
    const needed = new Set([...word].filter(isLetter));
    const wrong = tried.filter((letter) => !needed.has(letter)).length;
    const won = [...needed].every((letter) => tried.includes(letter));
    const over = won || wrong >= BALLOONS;
    const words = word.split(' ');
    const longest = Math.max(...words.map((part) => part.length));

    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <p class="balloons" role="img" aria-label="${BALLOONS - wrong} of ${BALLOONS} balloons left">${'🎈'.repeat(BALLOONS - wrong)}${'💥'.repeat(wrong)}</p>
        ${hint ? `<p class="hint">Hint: ${esc(hint)}</p>` : ''}
        <p class="blanks" style="--longest:${longest}" aria-live="polite">
          ${words.map((part) => `<span>${[...part].map((letter) => (
            isLetter(letter) ? `<b class="${tried.includes(letter) ? '' : over ? 'missed' : 'blank'}">${over || tried.includes(letter) ? letter : '&nbsp;'}</b>` : `<i>${esc(letter)}</i>`)).join('')}</span>`).join(' ')}
        </p>
        ${over ? `<p class="turn-name">${won ? 'You got it!' : 'Out of balloons!'}</p><p>Pass the phone to the next person with a secret word.</p>` : `
        <div class="letter-keys">
          ${ALPHABET.map((letter) => `<button type="button" data-letter="${letter}" class="${tried.includes(letter) && needed.has(letter) ? 'right' : ''}"${tried.includes(letter) ? ' disabled' : ''}>${letter}</button>`).join('')}
        </div>
        <button type="button" class="quiet-button" data-do="solve">Someone guessed the whole thing</button>`}
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" data-do="finish">Finish</button>
        <button type="button" class="pick-button" data-do="new">New word</button>
      </div>`;
    return { won, over };
  }

  function guess(letter) {
    unlockSound();
    state.tried.push(letter);
    save();
    if (!state.word.includes(letter)) {
      pass();
      navigator.vibrate?.(60);
    }
    if (play().won) celebrate('You got it!', state.word);
  }

  const actions = {
    solve() {
      state.tried = [...new Set([...state.tried, ...[...state.word].filter(isLetter)])];
      save();
      play();
      celebrate('You got it!', state.word);
    },
    new() {
      state = null;
      save();
      write();
      window.scrollTo(0, 0);
    },
    async finish() {
      if (!await finishGame(game)) return;
      state = null;
      save();
      if (isCurrent()) write();
    },
  };

  const onClick = (event) => {
    const button = event.target.closest('[data-letter], [data-do]');
    if (!button) return;
    if (button.dataset.letter) guess(button.dataset.letter);
    else actions[button.dataset.do]();
  };
  root.addEventListener('click', onClick);
  if (state) play();
  else write();
  return () => root.removeEventListener('click', onClick);
}
