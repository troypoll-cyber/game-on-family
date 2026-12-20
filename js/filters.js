// The filters, and "Pick a game for us".
import { games } from './data.js';
import { randomItem, store } from './util.js';

export const questions = [
  {
    key: 'age',
    label: 'Youngest player',
    options: [[4, '4+'], [8, '8+'], [12, '12+'], [18, 'Adults']],
  },
  {
    key: 'players',
    label: 'How many players?',
    options: [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8+']],
  },
  {
    key: 'minutes',
    label: 'How much time?',
    options: [[5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '60+ min']],
  },
  {
    key: 'place',
    label: 'Where are you?',
    options: [['home', 'Home'], ['car', 'Car'], ['outside', 'Outside'], ['out', 'Out and about']],
  },
  {
    key: 'supplies',
    label: 'What do you have with you?',
    options: [['none', 'Nothing'], ['paper', 'Paper and pencil'], ['cards', 'Deck of cards'], ['both', 'Paper and cards']],
  },
];

const supplySets = { none: [], paper: ['paper'], cards: ['cards'], both: ['paper', 'cards'] };

let chosen = store.get('filters', {});

export const getFilter = (key) => chosen[key] ?? null;

export function setFilter(key, value) {
  chosen = { ...chosen };
  if (value === null) delete chosen[key];
  else chosen[key] = value;
  store.set('filters', chosen);
}

export function clearFilters() {
  chosen = {};
  store.set('filters', chosen);
}

// Short words for what is chosen, such as "Ages 8+, 4 players, Car".
export function describeFilters() {
  return questions
    .filter(({ key }) => key in chosen)
    .map(({ key, options }) => {
      const label = options.find(([value]) => value === chosen[key])?.[1] ?? '';
      if (key === 'age') return label === 'Adults' ? label : `Ages ${label}`;
      if (key === 'players') return `${label} players`;
      if (key === 'supplies' && label === 'Nothing') return 'No supplies';
      return label;
    })
    .join(', ');
}

function fits(game) {
  const { age, players, minutes, place, supplies } = chosen;
  if (age && game.age > age) return false;
  // 8 means "8 or more", so a game needing 10 people still counts.
  if (players && players < 8 && game.players.min > players) return false;
  if (players && game.players.max !== null && game.players.max < players) return false;
  if (minutes && (game.minutes.min > minutes || game.minutes.max < minutes)) return false;
  if (place && !game.places.includes(place)) return false;
  if (supplies && !game.supplies.every((item) => supplySets[supplies].includes(item))) return false;
  return true;
}

export function matchingGames(modeId = 'all') {
  return games.filter((game) => (modeId === 'all' || game.modes.includes(modeId)) && fits(game));
}

// Christmas games are in season from November 15 to January 6.
export function inSeason(now = new Date()) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return (month === 11 && day >= 15) || month === 12 || (month === 1 && day <= 6);
}

// Games for adults only come up when someone asks for them, so a child who taps
// "Pick a game for us" never lands on a date night game.
export function pickable(modeId = 'all') {
  const matches = matchingGames(modeId);
  if (modeId !== 'all') return matches;
  const inTime = inSeason() ? matches : matches.filter((game) => !game.modes.includes('seasonal'));
  if (chosen.age) return inTime.length ? inTime : matches;
  const forEveryone = inTime.filter((game) => game.age < 18);
  return forEveryone.length ? forEveryone : inTime.length ? inTime : matches;
}

// Picks at random, giving every matching game a turn before any repeats.
export function pickGame(modeId = 'all') {
  const matches = pickable(modeId);
  if (matches.length === 0) return null;

  let { seen, last } = store.get('picks', { seen: [], last: null });
  let fresh = matches.filter((game) => !seen.includes(game.id));
  if (fresh.length === 0) {
    // Everyone had a turn. Start a new round, but not with the game just played.
    seen = seen.filter((id) => !matches.some((game) => game.id === id));
    fresh = matches.length > 1 ? matches.filter((game) => game.id !== last) : matches;
  }
  const pick = randomItem(fresh);
  store.set('picks', { seen: [...seen, pick.id], last: pick.id });
  return pick;
}
