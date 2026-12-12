// Pieces that the special game screens share.
import { backButton, esc } from '../util.js';

export const playHeader = (game, color) => `
  <header class="bar-header" style="--accent:${esc(color)}">
    ${backButton}
    <h1><span aria-hidden="true">${esc(game.icon)}</span> ${esc(game.name)}</h1>
  </header>`;

// A row of choices. Each button carries data-<name>="<value>".
export const chipRow = (name, options, label) => `
  <div class="chips" role="group" aria-label="${esc(label)}">
    ${options.map(([value, text]) => `<button type="button" class="chip" data-${name}="${esc(value)}">${esc(text)}</button>`).join('')}
  </div>`;

// Shows which choice is on: pressChips(root, { mode: 'classic' }).
export function pressChips(root, choices) {
  Object.entries(choices).forEach(([name, value]) => {
    root.querySelectorAll(`.chip[data-${name}]`).forEach((chip) => {
      chip.setAttribute('aria-pressed', String(chip.dataset[name] === String(value)));
    });
  });
}
