// Alphabet Hunt. The phone remembers which letter everyone is on.
import { ask } from '../ask.js';
import { celebrate } from '../celebrate.js';
import { finishGame } from '../finish.js';
import { COLORS, drawWhoIsPlaying, playingNow } from '../players.js';
import { unlockSound } from '../sound.js';
import { esc, store } from '../util.js';
import { chipRow, playHeader, pressChips } from './shared.js';

const A_TO_Z = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const STANDARD = { who: 'team', mode: 'classic', where: 'signs', plates: 'no', inside: 'no', one: 'yes' };

export function renderAlphabet(root, { game, color }) {
  const load = () => store.get('alphabet', null);
  const save = (hunt) => store.set('alphabet', hunt);

  function setUp() {
    const rules = { ...STANDARD, ...store.get('alphabet-rules', {}) };
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <section><h2>Who's hunting?</h2>${chipRow('who', [['team', 'All together'], ['each', 'Each on our own']], 'Who is hunting')}</section>
        <section id="names"></section>
        <section><h2>Which way?</h2>
          ${chipRow('mode', [['classic', 'A to Z'], ['backwards', 'Z to A'], ['starts', 'Word must start with it']], 'Which way')}
          <p class="hint" id="mode-words"></p></section>
        <section><h2>Where can letters come from?</h2>
          ${chipRow('where', [['signs', 'Signs only'], ['more', 'Signs, trucks and businesses']], 'Where')}</section>
        <section><h2>License plates?</h2>${chipRow('plates', [['no', 'Don\'t count'], ['yes', 'Count']], 'License plates')}</section>
        <section><h2>Things inside our car?</h2>${chipRow('inside', [['no', 'Don\'t count'], ['yes', 'Count']], 'Inside the car')}</section>
        <section><h2>Letters from one sign?</h2>${chipRow('one', [['yes', 'One letter each sign'], ['no', 'As many as you see']], 'Letters from one sign')}</section>
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;

    const start = root.querySelector('#start');
    const draw = () => {
      pressChips(root, rules);
      root.querySelector('#names').hidden = rules.who === 'team';
      root.querySelector('#mode-words').textContent = {
        classic: 'Find each letter anywhere in a word.',
        backwards: 'Start at Z. Find each letter anywhere in a word.',
        starts: 'Find a word that starts with each letter. Q, X and Z can be anywhere in a word, so EXIT works for X.',
      }[rules.mode];
      const ready = rules.who === 'team' || playingNow().length >= 2;
      start.disabled = !ready;
      start.textContent = ready ? 'Start hunting' : 'Add at least 2 players';
    };
    drawWhoIsPlaying(root.querySelector('#names'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('.chip');
      if (!chip) return;
      Object.keys(STANDARD).forEach((name) => { if (chip.dataset[name]) rules[name] = chip.dataset[name]; });
      draw();
    });
    start.addEventListener('click', () => {
      store.set('alphabet-rules', rules);
      const sides = rules.who === 'team'
        ? [{ name: 'Our family', color: COLORS[1], found: 0 }]
        : playingNow().map((player) => ({ name: player.name, color: player.color, found: 0 }));
      save({ rules, sides, log: [] });
      play();
      window.scrollTo({ top: 0 });
    });
  }

  function ruleWords({ mode, where, plates, inside, one }) {
    return [
      mode === 'starts' ? 'Words must start with the letter, except Q, X and Z.' : 'The letter can be anywhere in a word.',
      where === 'signs' ? 'Signs only.' : 'Signs, trucks and businesses count.',
      plates === 'yes' ? 'License plates count.' : 'No license plates.',
      inside === 'yes' ? 'Things inside our car count.' : 'Nothing inside our car.',
      one === 'yes' ? 'One letter from each sign.' : 'Use as many letters from a sign as you see.',
    ];
  }

  function play() {
    const { rules } = load();
    const letters = rules.mode === 'backwards' ? [...A_TO_Z].reverse() : A_TO_Z;

    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <ul class="letter-list${load().sides.length === 1 ? ' alone' : ''}" id="sides"></ul>
        <details class="filters"><summary>Our rules</summary><ul class="our-rules">${ruleWords(rules).map((rule) => `<li>${rule}</li>`).join('')}</ul></details>
        <button type="button" class="quiet-button" id="change">Start over with new rules</button>
      </div>
      <div class="action-bar">
        <button type="button" class="second-button" id="undo">Undo</button>
        <button type="button" class="pick-button" id="finish">Finish game</button>
      </div>`;

    const draw = () => {
      const { sides, log } = load();
      root.querySelector('#undo').disabled = log.length === 0;
      root.querySelector('#sides').innerHTML = sides.map((side, i) => {
        const done = side.found >= 26;
        const letter = letters[side.found];
        return `
          <li><button type="button" class="letter-card" data-side="${i}" style="--side:${esc(side.color)}"${done ? ' disabled' : ''}>
            <span class="letter-name">${esc(side.name)}</span>
            <strong class="letter">${done ? '🎉' : letter}</strong>
            <span>${done ? 'Finished!' : `Tap when you find ${letter}`}</span>
            ${!done && rules.mode === 'starts' && 'QXZ'.includes(letter) ? '<span>Anywhere in a word is fine</span>' : ''}
            <span class="letter-track"><i style="width:${(side.found / 26) * 100}%"></i></span>
            <span>${side.found} of 26</span>
          </button></li>`;
      }).join('');
    };

    root.querySelector('#sides').addEventListener('click', (event) => {
      const card = event.target.closest('[data-side]');
      if (!card) return;
      unlockSound();
      const hunt = load();
      const index = Number(card.dataset.side);
      const side = hunt.sides[index];
      side.found += 1;
      hunt.log.push(index);
      save(hunt);
      draw();
      navigator.vibrate?.(40);
      if (side.found === 26) {
        celebrate(`${side.name} finished!`, rules.mode === 'backwards' ? 'All the way from Z to A.' : 'All the way from A to Z.');
      }
    });
    root.querySelector('#undo').addEventListener('click', () => {
      const hunt = load();
      const last = hunt.log.pop();
      if (last === undefined) return;
      hunt.sides[last].found -= 1;
      save(hunt);
      draw();
    });
    root.querySelector('#finish').addEventListener('click', async () => {
      const { sides, log } = load();
      const top = Math.max(...sides.map((side) => side.found));
      const leaders = sides.filter((side) => side.found === top);
      const title = log.length === 0 ? 'Good game!'
        : sides.length === 1 ? `You found ${top} ${top === 1 ? 'letter' : 'letters'}!`
          : leaders.length === 1 ? `${leaders[0].name} wins with ${top} letters!` : `It's a tie at ${top} letters!`;
      if (!await finishGame(game, null, { title })) return;
      save(null);
      if (root.querySelector('#sides')) setUp();
    });
    root.querySelector('#change').addEventListener('click', async () => {
      if (load().log.length > 0) {
        const answer = await ask({
          title: 'Start over?',
          text: 'Everyone goes back to the first letter.',
          choices: [{ id: 'yes', label: 'Start over' }, { id: 'no', label: 'Keep playing', quiet: true }],
        });
        if (answer !== 'yes') return;
      }
      save(null);
      setUp();
    });
    draw();
  }

  if (load()) play();
  else setUp();
}
