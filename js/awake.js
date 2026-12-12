// Keeps the screen from going dark mid-game, where the phone allows it.
// Returns a function that lets the screen sleep again.
export function keepAwake() {
  let lock = null;
  let done = false;

  const request = async () => {
    if (done || document.visibilityState !== 'visible') return;
    try {
      const next = await navigator.wakeLock?.request('screen');
      if (done) next?.release();
      else lock = next;
    } catch { /* Low battery mode can refuse. The game still works. */ }
  };

  // The phone drops the lock whenever the app is hidden, so ask again.
  document.addEventListener('visibilitychange', request);
  request();

  return () => {
    done = true;
    document.removeEventListener('visibilitychange', request);
    lock?.release();
  };
}
