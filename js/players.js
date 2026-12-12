// The family's saved names, and who is playing right now.
import { esc, store } from './util.js';

export const COLORS = ['#FF9A4D', '#45C9B9', '#FFC928', '#FFA9BC', '#8AD0F5', '#C9E265', '#CDB4F6', '#F2B49B'];

export const getPlayers = () => store.get('players', []);

function savePlayers(players) {
  store.set('players', players);
}

const isOut = (id) => store.get('sitting-out', []).includes(id);
export const playingNow = () => getPlayers().filter((player) => !isOut(player.id));

function setPlaying(id, playing) {
  const out = store.get('sitting-out', []).filter((other) => other !== id);
  store.set('sitting-out', playing ? out : [...out, id]);
}

export function addPlayer(rawName) {
  const name = rawName.trim().slice(0, 20);
  if (!name) return;
  const players = getPlayers();
  const same = players.find((player) => player.name.toLowerCase() === name.toLowerCase());
  if (same) {
    setPlaying(same.id, true);
    return;
  }
  const used = players.map((player) => player.color);
  const color = COLORS.find((c) => !used.includes(c)) ?? COLORS[players.length % COLORS.length];
  const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
  savePlayers([...players, { id, name, color }]);
}

export function renamePlayer(id, rawName) {
  const name = rawName.trim().slice(0, 20);
  if (!name) return false;
  savePlayers(getPlayers().map((player) => (player.id === id ? { ...player, name } : player)));
  return true;
}

export function removePlayer(id) {
  savePlayers(getPlayers().filter((player) => player.id !== id));
  setPlaying(id, true);
}

// Draws "Who's playing?" with a button for each name and a box to add more.
export function drawWhoIsPlaying(box, onChange) {
  box.innerHTML = `
    <h2>Who's playing?</h2>
    <div class="chips" data-names></div>
    <form class="add-name">
      <label for="new-name">Add a name</label>
      <div class="add-row">
        <input id="new-name" maxlength="20" autocomplete="off" autocapitalize="words" enterkeyhint="done">
        <button type="submit" class="second-button">Add</button>
      </div>
    </form>
    <a class="quiet-button" href="#/tool/players" data-edit>Change or remove names</a>`;

  const names = box.querySelector('[data-names]');
  const draw = () => {
    const players = getPlayers();
    names.innerHTML = players.map((player) => `
      <button type="button" class="chip" data-player="${esc(player.id)}" aria-pressed="${!isOut(player.id)}">${esc(player.name)}</button>`).join('');
    names.hidden = players.length === 0;
    box.querySelector('[data-edit]').hidden = players.length === 0;
    onChange();
  };

  names.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-player]');
    if (!chip) return;
    setPlaying(chip.dataset.player, isOut(chip.dataset.player));
    draw();
  });

  box.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = box.querySelector('input');
    addPlayer(input.value);
    input.value = '';
    input.focus();
    draw();
  });
  draw();
}
