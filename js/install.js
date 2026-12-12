// Shows how to put the app on the home screen. Hidden once it is installed.
const steps = {
  iphone: [
    'Open this page in Safari.',
    'Tap the Share button (a square with an arrow pointing up). If you don\'t see it, tap the three dots first.',
    'Scroll down and tap Add to Home Screen. You may need to tap View More first.',
    'If you see Open as Web App, leave it on. Then tap Add.',
  ],
  android: [
    'Open this page in Chrome.',
    'Tap the three dots at the top right.',
    'Tap Add to Home screen, then Install.',
  ],
};

// Android may offer its install prompt before the home screen is drawn.
let savedPrompt = null;
let showPromptButton = () => {};
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  savedPrompt = event;
  showPromptButton();
});

const isInstalled = () =>
  navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

export function setUpInstall(section) {
  if (isInstalled()) return;

  section.innerHTML = `
    <h2>Add it to your home screen</h2>
    <div class="phone-choice" role="group" aria-label="Your phone">
      <button type="button" data-phone="iphone">iPhone</button>
      <button type="button" data-phone="android">Android</button>
    </div>
    <button type="button" class="big-button" hidden>Install the app</button>
    <ol></ol>`;
  section.hidden = false;

  const list = section.querySelector('ol');
  const installButton = section.querySelector('.big-button');
  let phone = /android/i.test(navigator.userAgent) ? 'android' : 'iphone';

  function draw() {
    section.querySelectorAll('[data-phone]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.phone === phone));
    });
    const canPrompt = phone === 'android' && savedPrompt !== null;
    installButton.hidden = !canPrompt;
    list.hidden = canPrompt;
    list.replaceChildren(...steps[phone].map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  section.querySelectorAll('[data-phone]').forEach((button) => {
    button.addEventListener('click', () => { phone = button.dataset.phone; draw(); });
  });

  installButton.addEventListener('click', async () => {
    const prompt = savedPrompt;
    savedPrompt = null; // The phone lets each prompt be used only once.
    await prompt.prompt();
    draw();
  });

  window.addEventListener('appinstalled', () => { section.hidden = true; });
  showPromptButton = draw;
  draw();
}
