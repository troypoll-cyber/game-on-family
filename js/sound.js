// Beeps made by the phone itself, so there are no sound files to download.
let audio = null;

// Phones only allow sound after a tap, so call this from a button press.
export function unlockSound() {
  try {
    // On newer iPhones this lets the timer be heard with the silent switch on.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch (error) {
    console.warn('Sound is not available', error);
  }
}

function beep(pitch, delay, length, volume = 0.5) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.type = 'triangle';
  tone.frequency.value = pitch;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  tone.connect(gain).connect(audio.destination);
  tone.start(start);
  tone.stop(start + length + 0.05);
}

export const tick = () => beep(880, 0, 0.08, 0.25);

export function good() {
  beep(784, 0, 0.12, 0.6);
  beep(1175, 0.11, 0.25, 0.6);
}
export const pass = () => beep(262, 0, 0.25, 0.6);

export function buzz() {
  [0, 0.16, 0.32, 0.48].forEach((delay) => beep(165, delay, 0.15, 0.9));
  beep(110, 0.64, 0.8, 0.9);
  navigator.vibrate?.([700, 100, 700]);
}

export const cheer = () => [523, 659, 784, 1047].forEach((pitch, i) => beep(pitch, i * 0.13, i === 3 ? 0.6 : 0.2, 0.6));

export function alarm() {
  [0, 0.3, 0.6].forEach((delay) => beep(784, delay, 0.22, 0.8));
  beep(1047, 0.9, 0.7, 0.8);
  navigator.vibrate?.([300, 120, 300, 120, 600]);
}
