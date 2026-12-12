// Werewolf. The phone deals secret roles and tells the story out loud, because
// everyone's eyes are closed. Or one person can read it and not play.
import { ask } from '../ask.js';
import { keepAwake } from '../awake.js';
import { celebrate } from '../celebrate.js';
import { loadList } from '../data.js';
import { finishGame } from '../finish.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { unlockSound } from '../sound.js';
import { backButton, esc, shuffle, store } from '../util.js';
import { hasVoice, speak, stopSpeaking } from '../voice.js';
import { chipRow, playHeader, pressChips } from './shared.js';

const FEWEST = 5;
const MOST = 16;
const usualWolves = (players) => (players < 8 ? 1 : players < 12 ? 2 : 3);
const mostWolves = (players) => Math.max(1, Math.min(3, Math.floor((players - 2) / 3)));

// "village", "werewolves", or null if the game isn't over.
export function whoWon(players) {
  const still = players.filter((player) => player.in);
  const wolves = still.filter((player) => player.role === 'werewolf').length;
  if (wolves === 0) return 'village';
  return wolves >= still.length - wolves ? 'werewolves' : null;
}

export async function renderWerewolf(root, { game, color, isCurrent }) {
  const { roles, story } = await loadList('werewolf');
  if (!isCurrent()) return undefined;

  // Saved between scenes. A night that gets interrupted starts over.
  let state = store.get('werewolf', null);
  let letSleep = null;
  const save = () => store.set('werewolf', state);
  const stillIn = () => state.players.filter((player) => player.in);
  const withRole = (role) => stillIn().filter((player) => player.role === role);
  const on = (selector, action) => root.querySelector(selector)?.addEventListener('click', action);
  const a = (role) => `a ${roles[role].name.toLowerCase()}`;

  const frame = (inside, night = false) => {
    root.innerHTML = `
      <div class="deck-screen${night ? ' night' : ''}" style="--accent:${night ? '' : esc(color)}">
        <header class="deck-top">${backButton}<h1>${esc(game.name)}</h1></header>
        ${inside}
      </div>`;
    window.scrollTo(0, 0);
  };

  function setUp() {
    let teller = store.get('werewolf-teller', 'phone');
    let wolves = null;       // null means the usual number.
    root.innerHTML = `
      ${playHeader(game, color)}
      <div class="page tool-page">
        <section id="who"></section>
        <section><h2>Who tells the story?</h2>
          ${chipRow('teller', [['phone', 'The phone'], ['person', 'One of us']], 'Who tells the story')}
          <p class="hint" id="teller-words"></p>
          <button type="button" class="second-button" id="test">Test the voice</button></section>
        <section><h2>How many werewolves?</h2>${chipRow('wolves', [['1', '1'], ['2', '2'], ['3', '3']], 'Werewolves')}
          <p class="hint">There is also one seer and one healer. Everyone else is a villager.</p></section>
      </div>
      <div class="action-bar"><button type="button" class="pick-button" id="start"></button></div>`;
    const start = root.querySelector('#start');
    const draw = () => {
      const players = playingNow().length;
      const most = mostWolves(players);
      const number = Math.min(wolves ?? usualWolves(players), most);
      pressChips(root, { teller, wolves: number });
      root.querySelectorAll('[data-wolves]').forEach((chip) => { chip.disabled = Number(chip.dataset.wolves) > most; });
      root.querySelector('#test').hidden = teller !== 'phone';
      root.querySelector('#teller-words').textContent = teller === 'person'
        ? 'The storyteller holds the phone, reads the words and doesn\'t play. Leave their name out above.'
        : hasVoice() ? 'Turn the volume up and put the phone where everyone can reach it.'
          : 'This phone may not have a voice. Test it, or let one of you tell the story.';
      start.disabled = players < FEWEST || players > MOST;
      start.textContent = players < FEWEST ? `Add at least ${FEWEST} players` : players > MOST ? `${MOST} players at most` : 'Deal the roles';
      return number;
    };
    drawWhoIsPlaying(root.querySelector('#who'), draw);
    root.querySelector('.tool-page').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-teller], [data-wolves]');
      if (!chip) return;
      if (chip.dataset.wolves) wolves = Number(chip.dataset.wolves);
      if (chip.dataset.teller) {
        teller = chip.dataset.teller;
        store.set('werewolf-teller', teller);
      }
      draw();
    });
    on('#test', () => speak(story.test));
    start.addEventListener('click', () => {
      const players = playingNow();
      const hand = shuffle([
        ...Array(draw()).fill('werewolf'), 'seer', 'healer', ...Array(players.length).fill('villager'),
      ].slice(0, players.length));
      state = {
        stage: 'deal', teller, place: 0, night: 1, safe: null, news: null,
        players: players.map(({ name, color: own }, i) => ({ name, color: own, role: hand[i], in: true })),
      };
      save();
      drawDeal();
    });
  }

  function drawDeal() {
    const player = state.players[state.place];
    frame(`
      <div class="card covered">
        <p class="cover-text">Pass the phone to</p>
        <p class="turn-name">${esc(player.name)}</p>
        <p class="turn-members">Everyone else, no peeking!</p>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="show">I'm ${esc(player.name)}. Show my role</button></div>`);
    on('#show', () => {
      const role = roles[player.role];
      const pack = state.players.filter((other) => other.role === 'werewolf' && other !== player).map((other) => other.name);
      frame(`
        <div class="card">
          <p class="role-icon" aria-hidden="true">${role.icon}</p>
          <p class="turn-name">You are ${player.role === 'seer' || player.role === 'healer' ? 'the' : 'a'} ${esc(role.name.toLowerCase())}</p>
          <p class="role-text">${esc(role.text)}</p>
          ${player.role === 'werewolf' && pack.length ? `<p class="turn-members">In your pack: ${esc(pack.join(' and '))}</p>` : ''}
        </div>
        <div class="deck-actions"><button type="button" class="pick-button" id="hide">Hide and pass on</button></div>`);
      on('#hide', () => {
        state.place += 1;
        if (state.place === state.players.length) state.stage = 'dusk';
        save();
        draws[state.stage]();
      });
    });
  }

  function drawDusk() {
    frame(`
      <div class="card covered">
        <p class="role-icon" aria-hidden="true">🌙</p>
        <p class="turn-name">Night ${state.night}</p>
        <p class="cover-text">${state.teller === 'phone'
          ? 'Put the phone in the middle, face up and volume on. Open your eyes only when it calls you.'
          : 'Storyteller, keep the phone. Read each part out loud, slowly.'}</p>
        ${state.night > 1 ? '<p class="turn-members">If you\'re out, you can watch. Don\'t give anything away!</p>' : ''}
      </div>
      <div class="deck-actions">
        <button type="button" class="second-button" id="quit">Quit</button>
        <button type="button" class="pick-button" id="night">Begin the night</button>
      </div>`, true);
    on('#night', playNight);
    on('#quit', quit);
  }

  // ---- The night ----

  // Stops the story for good if someone leaves this screen.
  const unlessGone = async (step) => {
    const result = await step;
    return isCurrent() ? result : new Promise(() => {});
  };
  const wait = (ms) => unlessGone(new Promise((resolve) => setTimeout(resolve, ms)));
  const tapped = (selector) => new Promise((resolve) => { on(selector, resolve); });

  async function tell(text, rest = 1500) {
    const reading = state.teller === 'person';
    frame(`
      <div class="card covered">
        ${reading ? '<p class="turn-members">Read this out loud</p>' : ''}
        <p class="cover-text">${esc(text)}</p>
      </div>
      ${reading ? '<div class="deck-actions"><button type="button" class="pick-button" id="next">Next</button></div>' : ''}`, true);
    if (reading) {
      await tapped('#next');
    } else {
      await unlessGone(speak(text));
      await wait(rest);
    }
  }

  async function choose(text, people, awake) {
    const reading = state.teller === 'person';
    let chosen = null;
    frame(`
      <div class="card covered">
        ${reading ? '<p class="turn-members">Read this out loud</p>' : ''}
        <p class="cover-text">${esc(text)}</p>
        ${reading ? `<p class="turn-members">Awake: ${esc(awake.map((player) => player.name).join(' and '))}. Tap who they point to.</p>` : ''}
        ${peopleGrid(people)}
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="choose" disabled>Tap a name</button></div>`, true);
    const button = root.querySelector('#choose');
    root.querySelector('.who-grid').addEventListener('click', (event) => {
      const tappedName = event.target.closest('[data-player]');
      if (!tappedName) return;
      chosen = state.players[Number(tappedName.dataset.player)];
      root.querySelectorAll('[data-player]').forEach((other) => other.setAttribute('aria-pressed', String(other === tappedName)));
      button.disabled = false;
      button.textContent = `Choose ${chosen.name}`;
    });
    if (!reading) speak(text);
    await tapped('#choose');
    return chosen;
  }

  const peopleGrid = (people) => `
    <div class="who-grid">
      ${people.map((player) => `<button type="button" data-player="${state.players.indexOf(player)}" aria-pressed="false" style="--side:${esc(player.color)}">${esc(player.name)}</button>`).join('')}
    </div>`;

  // The seer and healer are still called after they're out. Otherwise the
  // silence would tell everyone who they were.
  async function pretend(text) {
    if (state.teller === 'person') {
      await tell(`${text} (They're out of the game. Read it anyway and wait a moment.)`);
      return;
    }
    await tell(text, 5000 + Math.random() * 5000);
  }

  async function playNight() {
    unlockSound();
    letSleep ??= keepAwake();
    await tell(story.night, 3000);

    const wolves = withRole('werewolf');
    const target = await choose(story.werewolfWake, stillIn().filter((player) => player.role !== 'werewolf'), wolves);
    await tell(story.werewolfSleep, 3000);

    const [seer] = withRole('seer');
    if (seer) {
      const asked = await choose(story.seerWake, stillIn().filter((player) => player !== seer), [seer]);
      const isWolf = asked.role === 'werewolf';
      frame(`
        <div class="card covered">
          <p class="role-icon" aria-hidden="true">${isWolf ? roles.werewolf.icon : '👍'}</p>
          <p class="turn-name">${esc(asked.name)} ${isWolf ? 'is' : 'is not'} a werewolf</p>
          ${state.teller === 'person' ? `<p class="turn-members">Silently ${isWolf ? 'nod yes' : 'shake your head no'} to the seer.</p>` : ''}
        </div>
        <div class="deck-actions"><button type="button" class="pick-button" id="seen">Hide it</button></div>`, true);
      await tapped('#seen');
    } else {
      await pretend(story.seerWake);
    }
    await tell(story.seerSleep, 3000);

    const [healer] = withRole('healer');
    let safe = null;
    if (healer) {
      safe = await choose(story.healerWake, stillIn().filter((player) => state.players.indexOf(player) !== state.safe), [healer]);
    } else {
      await pretend(story.healerWake);
    }
    await tell(story.healerSleep, 2500);

    state.safe = safe ? state.players.indexOf(safe) : null;
    state.news = target === safe ? null : state.players.indexOf(target);
    if (state.news !== null) target.in = false;
    state.stage = 'morning';
    save();
    if (state.teller === 'phone') speak(story.morning);
    drawMorning();
  }

  // ---- The day ----

  const wasOut = (index) => {
    const player = state.players[index];
    return `<p class="role-icon" aria-hidden="true">${roles[player.role].icon}</p>
      <p class="turn-name">${esc(player.name)} is out</p>
      <p class="cover-text">They were ${player.role === 'seer' || player.role === 'healer' ? `the ${esc(roles[player.role].name.toLowerCase())}` : a(player.role)}.</p>`;
  };

  function drawMorning() {
    frame(`
      <div class="card covered">
        <p class="turn-members">${esc(story.morning)}</p>
        ${state.news === null
          ? '<p class="role-icon" aria-hidden="true">☀️</p><p class="turn-name">Everyone is safe!</p><p class="cover-text">Nobody was chased out last night.</p>'
          : wasOut(state.news)}
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="next">${whoWon(state.players) ? 'See who won' : 'Talk it over'}</button></div>`);
    on('#next', () => goTo('vote'));
  }

  function drawVote() {
    frame(`
      <div class="card covered">
        <p class="turn-name">Who's a werewolf?</p>
        <p class="cover-text">Look at each other and talk. Then count to three and all point. Tap who got the most votes.</p>
        ${peopleGrid(stillIn())}
      </div>
      <div class="deck-actions">
        <button type="button" class="second-button" id="quit">Quit</button>
        <button type="button" class="second-button wide" id="nobody">It's a tie. Nobody goes</button>
      </div>`);
    root.querySelector('.who-grid').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-player]');
      if (!button) return;
      const index = Number(button.dataset.player);
      const answer = await ask({
        title: `Vote out ${state.players[index].name}?`,
        choices: [{ id: 'yes', label: 'Yes, they\'re out' }, { id: 'no', label: 'Cancel', quiet: true }],
      });
      if (answer !== 'yes') return;
      state.players[index].in = false;
      state.news = index;
      state.stage = 'voted';
      save();
      drawVoted();
    });
    on('#nobody', nextNight);
    on('#quit', quit);
  }

  function drawVoted() {
    frame(`
      <div class="card covered">${wasOut(state.news)}</div>
      <div class="deck-actions"><button type="button" class="pick-button" id="next">${whoWon(state.players) ? 'See who won' : 'Next night'}</button></div>`);
    on('#next', nextNight);
  }

  function nextNight() {
    if (!whoWon(state.players)) state.night += 1;
    goTo('dusk');
  }

  function goTo(stage) {
    const won = whoWon(state.players);
    state.stage = won ? 'over' : stage;
    save();
    draws[state.stage]();
    if (won) celebrate(title(), won === 'village' ? 'Every werewolf is out.' : 'They outnumbered the village.').then(end);
  }

  const title = () => (whoWon(state.players) === 'village' ? 'The village wins!' : 'The werewolves win!');

  function drawOver() {
    frame(`
      <div class="card covered">
        <p class="turn-name">${title()}</p>
        <ul class="role-list">
          ${state.players.map((player) => `<li>${roles[player.role].icon} ${esc(player.name)}, ${esc(roles[player.role].name.toLowerCase())}</li>`).join('')}
        </ul>
      </div>
      <div class="deck-actions"><button type="button" class="pick-button" id="end">Finish game</button></div>`);
    on('#end', end);
  }

  async function end() {
    if (isCurrent() && await finishGame(game, null, { title: title() })) clear();
  }

  async function quit() {
    const answer = await ask({
      title: 'Quit this game?',
      text: 'Everyone\'s roles will be cleared.',
      choices: [{ id: 'yes', label: 'Quit' }, { id: 'no', label: 'Keep playing', quiet: true }],
    });
    if (answer === 'yes') clear();
  }

  function clear() {
    state = null;
    save();
    letSleep?.();
    letSleep = null;
    if (isCurrent()) setUp();
  }

  const draws = { deal: drawDeal, dusk: drawDusk, morning: drawMorning, vote: drawVote, voted: drawVoted, over: drawOver };
  if (state) draws[state.stage]();
  else setUp();
  return () => {
    stopSpeaking();
    letSleep?.();
  };
}
