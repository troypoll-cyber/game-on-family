// Starts the app: loads the name and tagline, shows the home screen,
// and sets up offline use.
import { loadConfig } from './config.js';
import { renderHome } from './home.js';
import { setUpOffline } from './offline.js';

const SPLASH_MS = 1100;

function hideSplash() {
  const splash = document.getElementById('splash');
  splash.classList.add('leaving');
  setTimeout(() => splash.remove(), 350);
}

const config = await loadConfig();

document.title = config.name;
document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = config.name; });
document.querySelectorAll('[data-app-tagline]').forEach((el) => { el.textContent = config.tagline; });

renderHome(document.getElementById('app'), config);
setTimeout(hideSplash, SPLASH_MS);
setUpOffline();
