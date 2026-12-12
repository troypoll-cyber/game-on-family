// Loads games, modes and decks from the data folder.
async function loadJson(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}

export let games = [];
export let modes = [];

export async function loadData() {
  [games, modes] = await Promise.all([loadJson('data/games.json'), loadJson('data/modes.json')]);
}

// Loads a list that only one game needs, such as the 50 states.
export const loadList = (name) => loadJson(`data/${name}.json`);

export const findGame = (id) => games.find((game) => game.id === id);
export const findMode = (id) => modes.find((mode) => mode.id === id);

// Every deck comes back with groups, even if its file is one plain list.
const decks = new Map();
export async function loadDeck(id) {
  if (!decks.has(id)) {
    const deck = await loadJson(`data/decks/${id}.json`);
    deck.groups ??= [{ name: 'All', cards: deck.cards }];
    decks.set(id, deck);
  }
  return decks.get(id);
}
