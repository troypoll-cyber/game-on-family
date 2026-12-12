// Splits whoever is playing into fair random teams.
import { findGame } from '../data.js';
import { drawWhoIsPlaying, playingNow } from '../players.js';
import { getBoard, makeTeams, newBoard } from '../scores.js';
import { esc } from '../util.js';
import { toolHeader } from './list.js';

function shuffle(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function renderTeams(root, { query, go }) {
  const game = findGame(query.get('game'));
  let count = 2;
  let teams = null;

  root.innerHTML = `
    ${toolHeader('teams', game?.name)}
    <div class="page tool-page">
      <div id="result" aria-live="polite"></div>
      <section id="who"></section>
      <section>
        <h2>How many teams?</h2>
        <div class="chips">${[2, 3, 4].map((n) => `<button type="button" class="chip" data-teams="${n}">${n}</button>`).join('')}</div>
      </section>
    </div>
    <div class="action-bar">
      <button type="button" class="pick-button half" id="split"></button>
      <button type="button" class="second-button half" id="use" hidden>Use these teams</button>
    </div>`;

  const split = root.querySelector('#split');
  const draw = () => {
    root.querySelectorAll('[data-teams]').forEach((chip) => chip.setAttribute('aria-pressed', String(Number(chip.dataset.teams) === count)));
    const ready = playingNow().length >= count;
    split.disabled = !ready;
    split.textContent = !ready ? `Add at least ${count} players` : teams ? 'Mix again' : 'Split us up';
    root.querySelector('#use').hidden = !teams;
    root.querySelector('#result').innerHTML = teams ? `<ul class="team-list">${teams.map((team) => `
      <li style="--side:${esc(team.color)}"><h2>${esc(team.name)}</h2><p>${esc(team.members.join(', '))}</p></li>`).join('')}</ul>` : '';
  };

  // If anyone joins or leaves, the old teams no longer apply.
  drawWhoIsPlaying(root.querySelector('#who'), () => { teams = null; draw(); });

  root.querySelector('.tool-page').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-teams]');
    if (!chip) return;
    count = Number(chip.dataset.teams);
    teams = null;
    draw();
  });
  split.addEventListener('click', () => {
    teams = makeTeams(count);
    // Mixing the teams too means the extra player isn't always on the first.
    const order = shuffle(teams);
    shuffle(playingNow()).forEach((player, i) => order[i % count].members.push(player.name));
    draw();
    window.scrollTo({ top: 0 });
  });
  root.querySelector('#use').addEventListener('click', () => {
    const key = game?.id ?? 'general';
    if (getBoard(key)?.log.length && !confirm('Using these teams clears the current scores. Go ahead?')) return;
    newBoard(key, teams);
    const next = game?.play === 'turns' ? `#/deck/${game.id}` : `#/tool/score${game ? `?game=${game.id}` : ''}`;
    go(next, { replace: true });
  });
}
