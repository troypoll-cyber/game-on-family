// One countdown for the whole app. It keeps going while you look at other
// screens. It works from the clock, so a slow phone can't make it run long.
import { keepAwake } from './awake.js';
import { alarm, tick, unlockSound } from './sound.js';

const listeners = new Set();
let total = 60_000;
let left = total;
let endAt = null;
let onDone = null;     // Set when a game runs the timer itself.
let interval = null;
let letSleep = null;
let lastSecond = null;

export const isRunning = () => endAt !== null;
export const isGameTimer = () => onDone !== null;
export const timeLeft = () => (endAt === null ? left : Math.max(0, endAt - Date.now()));
export const totalTime = () => total;

export function clockText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Calls you back on every change. Returns a function that stops it.
export function watchTimer(listener) {
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}
const tellEveryone = () => listeners.forEach((listener) => listener());

function halt() {
  clearInterval(interval);
  endAt = null;
  letSleep?.();
  letSleep = null;
}

export function flash(text = '') {
  document.getElementById('flash')?.remove();
  const box = document.createElement('button');
  box.id = 'flash';
  box.type = 'button';
  box.className = text ? 'flash with-text' : 'flash';
  box.textContent = text;
  const close = () => box.remove();
  if (text) box.addEventListener('click', close);
  else setTimeout(close, 1500);
  document.body.append(box);
  if (text) box.focus();
}

function update() {
  const ms = timeLeft();
  const second = Math.ceil(ms / 1000);
  if (ms === 0) {
    const callback = onDone;
    halt();
    left = total;
    onDone = null;
    alarm();
    flash(callback ? '' : "Time's up!");
    callback?.();
  } else if (second !== lastSecond && second <= 3) {
    tick();
  }
  lastSecond = second;
  tellEveryone();
}

export function setTimer(seconds) {
  halt();
  onDone = null;
  total = left = seconds * 1000;
  tellEveryone();
}

export function startTimer(callback = null) {
  if (isRunning()) return;
  unlockSound();
  onDone = callback;
  endAt = Date.now() + left;
  lastSecond = Math.ceil(left / 1000);
  interval = setInterval(update, 100);
  letSleep = keepAwake();
  tellEveryone();
}

export function pauseTimer() {
  if (!isRunning()) return;
  left = timeLeft();
  halt();
  tellEveryone();
}

export const resetTimer = () => setTimer(total / 1000);
