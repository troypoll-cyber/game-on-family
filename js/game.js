// One game's rules. Every game uses this same layout.
import { findGame, findMode } from './data.js';
import { pickGame, matchingGames } from './filters.js';
import { backButton, esc } from './util.js';
import { ageWords, placeWords, playerWords, supplyWords, timeWords } from './words.js';

// The tools bar shows a game's tools that exist here. The scorekeeper, timer,
// first-player picker and team splitter join this list in build step 3.
const tools = {
  deck: (game) => `<a class="pick-button" href="#/deck/${esc(game.id)}">Open the cards</a>`,
};

const items = (list) => list.map((text) => `<li>${esc(text)}</li>`).join('');

export function renderGame(root, { id, query, go }) {
  const game = findGame(id);
  if (!game) return false;

  const pickedFrom = query.get('pick');
  const canPickAgain = pickedFrom !== null && matchingGames(pickedFrom).length > 1;
  const toolButtons = game.tools.filter((name) => name in tools).map((name) => tools[name](game)).join('');

  root.innerHTML = `
    <header class="bar-header" style="--accent:${esc(findMode(game.modes[0])?.color ?? '#FFC928')}">
      ${backButton}
      <h1><span aria-hidden="true">${esc(game.icon)}</span> ${esc(game.name)}</h1>
      <p class="win">${esc(game.win)}</p>
    </header>
    <article class="page rules">
      <dl class="facts">
        <div><dt>Ages</dt><dd>${ageWords(game)}</dd></div>
        <div><dt>Players</dt><dd>${playerWords(game)}</dd></div>
        <div><dt>Time</dt><dd>${timeWords(game)}</dd></div>
        <div><dt>You need</dt><dd>${supplyWords(game)}</dd></div>
        <div class="wide"><dt>Good for</dt><dd>${placeWords(game)}</dd></div>
      </dl>
      <h2>Set up</h2>
      <ul>${items(game.setup)}</ul>
      <h2>How to play</h2>
      <ol class="steps">${items(game.steps)}</ol>
      ${toolButtons ? '' : '<p class="look-up">Everyone know the rules? Put the phone down and play.</p>'}
      ${game.variations.length ? `<h2>Mix it up</h2><ul>${items(game.variations)}</ul>` : ''}
    </article>
    ${toolButtons || canPickAgain ? `
      <div class="action-bar">
        ${canPickAgain ? '<button type="button" class="second-button" id="again">Pick again</button>' : ''}
        ${toolButtons}
      </div>` : ''}`;

  root.querySelector('#again')?.addEventListener('click', () => {
    const next = pickGame(pickedFrom);
    if (next) go(`#/game/${next.id}?pick=${pickedFrom}`, { replace: true });
  });
  return true;
}
