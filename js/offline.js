// Saves the app on the phone (through sw.js) and offers updates.
let latest = { text: 'Getting ready for offline use. Keep this open.', ready: false };

export function paintOfflineStatus() {
  const status = document.getElementById('offline-status');
  if (!status) return;
  status.textContent = latest.text;
  status.dataset.ready = String(latest.ready);
}

function showStatus(text, ready) {
  latest = { text, ready };
  paintOfflineStatus();
}

function offerUpdate(worker) {
  const bar = document.getElementById('update-bar');
  bar.hidden = false;
  document.getElementById('update-button').onclick = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    worker.postMessage('use-new-version');
  };
}

export async function setUpOffline() {
  if (!('serviceWorker' in navigator)) {
    showStatus('This browser can\'t save the app for offline use. Try Safari or Chrome.', false);
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });

    if (registration.waiting && registration.active) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      const isUpdate = registration.active !== null;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && isUpdate) offerUpdate(worker);
        if (worker.state === 'redundant' && !registration.active) {
          showStatus('Not saved for offline use yet. Check your signal, then reopen the app.', false);
        }
      });
    });

    await navigator.serviceWorker.ready;
    showStatus('Ready to use offline.', true);
  } catch (error) {
    console.error('Offline setup failed', error);
    // A saved copy may already be running even if checking for updates failed.
    if (navigator.serviceWorker.controller) showStatus('Ready to use offline.', true);
    else showStatus('Not saved for offline use yet. Check your signal, then reopen the app.', false);
  }
}
