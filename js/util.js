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

export const backButton = '<button type="button" class="back" data-back>Back</button>';
