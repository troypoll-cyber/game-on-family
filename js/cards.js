// Shuffles a deck and remembers which cards this phone has already shown.
import { esc, randomItem, store } from './util.js';

export function openDeck(id, deck) {
  const key = `deck:${id}`;
  const sizes = deck.groups.map((group) => group.cards.length);
  const saved = store.get(key, null);
  // If cards were added or removed, start a fresh shuffle.
  const state = saved && String(saved.sizes) === String(sizes)
    ? saved
    : { sizes, group: 0, seen: deck.groups.map(() => []) };

  return {
    get group() { return state.group; },
    setGroup(group) {
      state.group = group;
      store.set(key, state);
    },
    next() {
      const { cards } = deck.groups[state.group];
      let seen = state.seen[state.group];
      if (seen.length >= cards.length) seen = cards.length > 1 ? seen.slice(-1) : [];
      const index = randomItem(cards.map((_, i) => i).filter((i) => !seen.includes(i)));
      state.seen[state.group] = [...seen, index];
      store.set(key, state);
      return cards[index];
    },
  };
}

export const levelChips = (deck) => (deck.groups.length < 2 ? '' : `
  <div class="chips" role="group" aria-label="Level">
    ${deck.groups.map((group, i) => `<button type="button" class="chip" data-group="${i}">${esc(group.name)}</button>`).join('')}
  </div>`);

// A "forbidden" card is one line: the word, a colon, then what you can't say.
export const cardName = (deck, card) => (deck.type === 'forbidden' ? card.split(':')[0] : card);

export function cardHtml(deck, card) {
  if (deck.type === 'question') return `<p class="choice">${esc(card)}</p>`;
  if (deck.type === 'forbidden') {
    const [word, not] = card.split(':');
    return `
      <p class="card-word">${esc(word)}</p>
      <div class="not-words"><p>Don't say</p>${not.split(',').map((one) => `<p>${esc(one.trim())}</p>`).join('')}</div>`;
  }
  if (deck.type === 'choice') {
    return `
      <p class="choice-intro">Would you rather</p>
      <p class="choice choice-a">${esc(card.a)}</p>
      <p class="choice-or">or</p>
      <p class="choice choice-b">${esc(card.b)}?</p>`;
  }
  return `<p class="card-word${card.length > 16 ? ' long' : ''}">${esc(card)}</p>`;
}
