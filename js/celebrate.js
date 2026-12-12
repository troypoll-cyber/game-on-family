// A full-screen cheer with falling paper. Tap anywhere to close it.
import { COLORS } from './players.js';
import { cheer } from './sound.js';
import { esc } from './util.js';

export function celebrate(title, text = '') {
  document.getElementById('cheer')?.remove();
  const box = document.createElement('button');
  box.id = 'cheer';
  box.type = 'button';
  box.className = 'cheer';
  box.innerHTML = `
    <span class="paper" aria-hidden="true">${Array.from({ length: 36 }, (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};animation-delay:${Math.random() * 1.2}s;animation-duration:${2 + Math.random() * 1.6}s"></i>`).join('')}</span>
    <strong>${esc(title)}</strong>
    ${text ? `<span>${esc(text)}</span>` : ''}
    <span class="cheer-close">Tap to close</span>`;
  document.body.append(box);
  box.focus();
  cheer();
  return new Promise((resolve) => {
    const close = () => {
      box.remove();
      window.removeEventListener('hashchange', close);
      resolve();
    };
    box.addEventListener('click', close);
    window.addEventListener('hashchange', close);
  });
}
