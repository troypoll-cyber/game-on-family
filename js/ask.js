// Questions that pop up over a screen, and short messages at the bottom.
import { esc } from './util.js';

// choices: [{ id, label, quiet }]. Gives back the chosen id, or null if closed.
export function ask({ title, text = '', choices }) {
  return new Promise((resolve) => {
    const box = document.createElement('dialog');
    box.className = 'ask';
    box.innerHTML = `
      <h2>${esc(title)}</h2>
      ${text ? `<p>${esc(text)}</p>` : ''}
      ${choices.map(({ id, label, quiet }) => `
        <button type="button" class="${quiet ? 'second-button' : 'pick-button'}" data-choice="${esc(id)}">${esc(label)}</button>`).join('')}`;
    let answer = null;
    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-choice]');
      if (button) answer = button.dataset.choice;
      if (button || event.target === box) box.close();
    });
    box.addEventListener('close', () => {
      box.remove();
      resolve(answer);
    });
    document.body.append(box);
    box.showModal();
  });
}

export const closeQuestions = () => document.querySelectorAll('dialog[open]').forEach((box) => box.close());

let hideTimer = null;
export function say(text) {
  const box = document.getElementById('message');
  box.textContent = text;
  box.classList.add('showing');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => box.classList.remove('showing'), 4500);
}
