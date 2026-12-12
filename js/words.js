// Turns a game's numbers into plain words.
const places = { home: 'Home', car: 'Car', outside: 'Outside', out: 'Out and about' };
const supplies = { paper: 'Paper and pencil', cards: 'Deck of cards' };

export const ageWords = ({ age }) => (age >= 18 ? 'Adults' : `${age}+`);

export function playerWords({ players: { min, max } }) {
  if (max === null) return `${min} or more`;
  return min === max ? String(min) : `${min} to ${max}`;
}

export function timeWords({ minutes: { min, max } }) {
  const end = max >= 60 ? '60+' : max;
  return min === max ? `${end} min` : `${min} to ${end} min`;
}

export const placeWords = (game) => game.places.map((place) => places[place]).join(', ');
export const supplyWords = (game) => game.supplies.map((item) => supplies[item]).join(', ') || 'Nothing';
