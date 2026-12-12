// Small helpers shared by every screen.

// Makes text from the data files safe to place inside HTML.
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// Saves and loads small things on this phone.
const PREFIX = 'game-on:';
export const store = {
  get(key, fallback) {
    try {
      const saved = localStorage.getItem(PREFIX + key);
      return saved === null ? fallback : JSON.parse(saved);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (error) {
      console.warn('Could not save', key, error);
    }
  },
  keys: () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length)),
  all() {
    return Object.fromEntries(this.keys().map((key) => [key, this.get(key, null)]));
  },
  clear() {
    this.keys().forEach((key) => localStorage.removeItem(PREFIX + key));
  },
};

export const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

export function shuffle(list) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

// Makes a word as big as its card allows, without splitting it.
export function fitText(word) {
  const card = word.parentElement;
  const { paddingTop, paddingBottom } = getComputedStyle(card);
  const tallest = card.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
  let size = 220;
  do {
    size *= 0.94;
    word.style.fontSize = `${size}px`;
  } while (size > 22 && (word.scrollWidth > word.clientWidth || word.offsetHeight > tallest));
}

// Shrinks a card's big words just enough that a long one isn't split in two.
export function keepWhole(card) {
  const word = card.querySelector('.card-word');
  if (!word) return;
  let size = parseFloat(getComputedStyle(word).fontSize);
  while (size > 22 && word.scrollWidth > word.clientWidth) {
    size *= 0.95;
    word.style.fontSize = `${size}px`;
  }
}

export const backButton = '<button type="button" class="back" data-back>Back</button>';
