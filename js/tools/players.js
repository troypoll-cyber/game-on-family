// Add, rename and remove the family's saved names.
import { addPlayer, getPlayers, removePlayer, renamePlayer } from '../players.js';
import { esc } from '../util.js';
import { toolHeader } from './list.js';

export function renderPlayers(root) {
  root.innerHTML = `
    ${toolHeader('players')}
    <div class="page tool-page">
      <p class="hint">Names stay on this phone. They work in every tool.</p>
      <ul class="name-list" id="names"></ul>
      <form class="add-name">
        <label for="new-name">Add a name</label>
        <div class="add-row">
          <input id="new-name" maxlength="20" autocomplete="off" autocapitalize="words" enterkeyhint="done">
          <button type="submit" class="second-button">Add</button>
        </div>
      </form>
    </div>`;
  const list = root.querySelector('#names');

  const draw = () => {
    list.innerHTML = getPlayers().map((player) => `
      <li class="add-row" data-id="${esc(player.id)}" style="--side:${esc(player.color)}">
        <input class="saved-name" value="${esc(player.name)}" maxlength="20" autocomplete="off" aria-label="Name">
        <button type="button" class="second-button" aria-label="Remove ${esc(player.name)}">Remove</button>
      </li>`).join('');
  };

  list.addEventListener('change', (event) => {
    if (!renamePlayer(event.target.closest('li').dataset.id, event.target.value)) draw();
  });
  list.addEventListener('click', (event) => {
    if (!event.target.closest('button')) return;
    const row = event.target.closest('li');
    if (!confirm(`Remove ${row.querySelector('input').value} from saved players?`)) return;
    removePlayer(row.dataset.id);
    draw();
  });
  root.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = root.querySelector('#new-name');
    addPlayer(input.value);
    input.value = '';
    input.focus();
    draw();
  });
  draw();
}
