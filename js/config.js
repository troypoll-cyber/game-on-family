// The app name and tagline live in ONE place: app.webmanifest.
// "name" is the app name and "description" is the tagline. Phones read the
// same file when installing, so the app and its home screen icon always match.
// Someone can also change them for just their own phone in Settings.
import { store } from './util.js';

let standard = { name: 'Family games', tagline: '' };
export async function loadConfig() {
  try {
    const response = await fetch('app.webmanifest');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    standard = { name: manifest.name, tagline: manifest.description };
  } catch (error) {
    console.error('Could not read app.webmanifest', error);
  }
  return { ...standard, ...store.get('config', {}) };
}

// Saves this phone's own choices. An empty box goes back to the standard words.
export function saveConfig(config, name, tagline) {
  const own = {};
  if (name.trim() && name.trim() !== standard.name) own.name = name.trim();
  if (tagline.trim() && tagline.trim() !== standard.tagline) own.tagline = tagline.trim();
  store.set('config', own);
  Object.assign(config, standard, own);
}
