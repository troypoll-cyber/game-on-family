import { setUpInstall } from './install.js';

const ticks = Array.from({ length: 12 }, (_, i) =>
  `<line x1="256" y1="150" x2="256" y2="${i % 3 === 0 ? 178 : 166}" transform="rotate(${i * 30} 256 286)"/>`
).join('');

const stopwatch = `
  <svg class="watch" viewBox="60 20 392 448" aria-hidden="true">
    <g class="watch-case">
      <rect x="216" y="32" width="80" height="40" rx="16"/>
      <rect x="238" y="60" width="36" height="50"/>
      <rect x="356" y="134" width="64" height="40" rx="14" transform="rotate(45 388 154)"/>
    </g>
    <circle cx="256" cy="286" r="170" fill="#FF7A1A" class="watch-rim" stroke-width="12"/>
    <circle cx="256" cy="286" r="144" fill="#FFFFFF"/>
    <path d="M256 286 V158 A128 128 0 0 1 346.5 195.5 Z" fill="#12A597"/>
    <g stroke="#07363B" stroke-width="10" stroke-linecap="round">${ticks}</g>
    <g class="watch-hand">
      <line x1="256" y1="316" x2="256" y2="176" stroke="#07363B" stroke-width="16" stroke-linecap="round"/>
    </g>
    <circle cx="256" cy="286" r="20" fill="#07363B"/>
  </svg>`;

export function renderHome(root, config) {
  root.innerHTML = `
    <header class="hero">
      <div class="hero-inner">
        <h1 class="app-name"></h1>
        <p class="tagline"></p>
        ${stopwatch}
      </div>
    </header>
    <div class="below">
      <p class="lead">Games arrive in the next update. First, let's get this on everyone's phone.</p>
      <section class="install" id="install" hidden></section>
      <p class="offline" id="offline-status" role="status">Getting ready for offline use. Keep this open.</p>
    </div>`;

  root.querySelector('.app-name').textContent = config.name;
  root.querySelector('.tagline').textContent = config.tagline;
  setUpInstall(root.querySelector('#install'));
}
