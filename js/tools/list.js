// Every tool: what it's called and how it looks.
import { backButton, esc } from '../util.js';

export const toolList = [
  { id: 'score', name: 'Scorekeeper', short: 'Scores', icon: '🏆', color: '#FFC928' },
  { id: 'timer', name: 'Timer', short: 'Timer', icon: '⏱️', color: '#FF9A4D' },
  { id: 'first', name: 'Who goes first?', short: 'Who\'s first', icon: '👆', color: '#45C9B9' },
  { id: 'teams', name: 'Team splitter', short: 'Teams', icon: '🤝', color: '#8AD0F5' },
  { id: 'dice', name: 'Dice', short: 'Dice', icon: '🎲', color: '#C9E265' },
  { id: 'coin', name: 'Coin flip', short: 'Coin', icon: '🪙', color: '#FFA9BC' },
];

export const findTool = (id) => toolList.find((tool) => tool.id === id);

export const toolHeader = (id, note = '') => {
  const tool = findTool(id) ?? { name: 'Family players', icon: '👪', color: '#CDB4F6' };
  return `
    <header class="bar-header" style="--accent:${tool.color}">
      ${backButton}
      <h1><span aria-hidden="true">${tool.icon}</span> ${esc(tool.name)}</h1>
      ${note ? `<p class="win">${esc(note)}</p>` : ''}
    </header>`;
};

export function renderTools(root) {
  root.innerHTML = `
    <header class="bar-header tab-header" style="--accent:#FFC928"><h1>Tools</h1></header>
    <div class="page">
      <nav class="mode-tiles" aria-label="Tools">
        ${toolList.map((tool) => `
          <a class="mode-tile tool-tile" href="#/tool/${tool.id}" style="--accent:${tool.color}">
            <span class="mode-icon" aria-hidden="true">${tool.icon}</span>
            <span class="mode-name">${esc(tool.name)}</span>
          </a>`).join('')}
      </nav>
      <a class="second-button players-link" href="#/tool/players">Family players</a>
    </div>`;
}
