// One game's rules. Every game uses this same layout.
import { findGame, findMode } from './data.js';
import { pickGame, matchingGames } from './filters.js';
import { finishGame } from './finish.js';
import { findTool } from './tools/list.js';
import { backButton, esc } from './util.js';
import { ageWords, placeWords, playerWords, supplyWords, timeWords } from './words.js';

function toolButton(game, id) {
  if (id === 'deck') {
    return `<a class="tool-button main" href="#/deck/${esc(game.id)}"><span aria-hidden="true">🃏</span>${game.play ? 'Play' : 'Cards'}</a>`;
  }
  if (id === 'play') {
    return `<a class="tool-button main" href="#/play/${esc(game.id)}"><span aria-hidden="true">▶️</span>Play</a>`;
  }
  const tool = findTool(id);
  return tool
    ? `<a class="tool-button" href="#/tool/${tool.id}?game=${esc(game.id)}"><span aria-hidden="true">${tool.icon}</span>${esc(tool.short)}</a>`
    : '';
}

const items = (list) => list.map((text) => `<li>${esc(text)}</li>`).join('');

export function renderGame(root, { id, query, go }) {
  const game = findGame(id);
  if (!game) return false;

  const pickedFrom = query.get('pick');
  const canPickAgain = pickedFrom !== null && matchingGames(pickedFrom).length > 1;
  const toolButtons = game.tools.map((name) => toolButton(game, name)).join('');

  root.innerHTML = `
    <header class="bar-header" style="--accent:${esc(findMode(game.modes[0])?.color ?? '#FFC928')}">
      ${backButton}
      <h1><span aria-hidden="true">${esc(game.icon)}</span> ${esc(game.name)}</h1>
      <p class="win">${esc(game.win)}</p>
      ${canPickAgain ? '<button type="button" class="second-button again" id="again">Pick a different game</button>' : ''}
    </header>
    <article class="page rules">
      <dl class="facts">
        <div><dt>Ages</dt><dd>${ageWords(game)}</dd></div>
        <div><dt>Players</dt><dd>${playerWords(game)}</dd></div>
        <div><dt>Time</dt><dd>${timeWords(game)}</dd></div>
        <div><dt>You need</dt><dd>${supplyWords(game)}</dd></div>
        <div class="wide"><dt>Good for</dt><dd>${placeWords(game)}</dd></div>
      </dl>
      ${game.picture ? `<img class="game-picture" src="img/${esc(game.picture)}" alt="${esc(game.pictureWords)}">` : ''}
      <h2>Set up</h2>
      <ul>${items(game.setup)}</ul>
      <h2>How to play</h2>
      <ol class="steps">${items(game.steps)}</ol>
      ${game.tools.includes('deck') || game.tools.includes('play') ? '' : '<p class="look-up">Everyone know the rules? Put the phone down and play.</p>'}
      ${game.variations.length ? `<h2>Mix it up</h2><ul>${items(game.variations)}</ul>` : ''}
    </article>
    <nav class="action-bar tool-bar" aria-label="Tools for this game">
      ${toolButtons}
      <button type="button" class="tool-button" id="done"><span aria-hidden="true">🎉</span>We played</button>
    </nav>`;

  root.querySelector('#done').addEventListener('click', () => finishGame(game));

  root.querySelector('#again')?.addEventListener('click', () => {
    const next = pickGame(pickedFrom);
    if (next) go(`#/game/${next.id}?pick=${pickedFrom}`, { replace: true });
  });
  return true;
}
