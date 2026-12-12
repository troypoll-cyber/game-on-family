// The app name and tagline live in ONE place: app.webmanifest.
// "name" is the app name and "description" is the tagline. Phones read the
// same file when installing, so the app and its home screen icon always match.
export async function loadConfig() {
  try {
    const response = await fetch('app.webmanifest');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    return { name: manifest.name, tagline: manifest.description };
  } catch (error) {
    console.error('Could not read app.webmanifest', error);
    return { name: 'Family games', tagline: '' };
  }
}
