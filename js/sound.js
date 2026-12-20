// Beeps made by the phone itself, so there are no sound files to download.
import { randomItem } from './util.js';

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

// A made-up dance beat. Each number is a step up from the lowest note, and
// null is a rest. Returns a function that stops the music at once.
const TUNES = [
  [0, null, 0, 12, null, 0, 10, null, 0, null, 3, null, 5, null, 7, 10],
  [0, null, 7, null, 0, 12, null, 7, 5, null, 5, 12, null, 5, 3, null],
  [0, 0, null, 12, 0, null, 10, 7, 8, 8, null, 12, 10, null, 7, 3],
  [0, null, 4, null, 7, null, 9, null, 10, null, 9, null, 7, null, 4, null],
];
export function playBeat() {
  if (!audio) return () => {};
  const out = audio.createGain();
  out.gain.value = 0.8;
  out.connect(audio.destination);
  const tune = randomItem(TUNES);
  const lowest = randomItem([98, 110, 123.5]);
  const step = 15 / (112 + Math.random() * 22);

  const note = (type, from, to, start, length, volume) => {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(gain).connect(out);
    tone.start(start);
    tone.stop(start + length);
  };

  let at = audio.currentTime + 0.05;
  let place = 0;
  // Always stays a little ahead, so a busy phone doesn't skip a beat.
  const fill = () => {
    if (at < audio.currentTime) at = audio.currentTime + 0.05;
    while (at < audio.currentTime + 0.5) {
      if (place % 4 === 0) note('sine', 160, 45, at, 0.18, 0.9);
      if (place % 8 === 4) note('square', 320, 120, at, 0.09, 0.18);
      if (place % 4 === 2) note('square', 7000, 6000, at, 0.03, 0.07);
      const up = tune[place % tune.length];
      if (up !== null) {
        const pitch = lowest * 2 ** (up / 12);
        note('sawtooth', pitch, pitch, at, step * 1.6, 0.22);
        if (place % 32 >= 16) note('triangle', pitch * 4, pitch * 4, at, step * 1.4, 0.25);
      }
      at += step;
      place += 1;
    }
  };
  fill();
  const filling = setInterval(fill, 100);
  return () => {
    clearInterval(filling);
    out.disconnect();
  };
}

export const cheer = () => [523, 659, 784, 1047].forEach((pitch, i) => beep(pitch, i * 0.13, i === 3 ? 0.6 : 0.2, 0.6));

export function alarm() {
  [0, 0.3, 0.6].forEach((delay) => beep(784, delay, 0.22, 0.8));
  beep(1047, 0.9, 0.7, 0.8);
  navigator.vibrate?.([300, 120, 300, 120, 600]);
}

// Plays a tune like "E4:1 G4:0.5 R:1": a note and how many beats it lasts,
// with R for a rest. Plays only the first `count` notes, and calls onNote(i)
// as each one starts. Returns a function that stops the music at once.
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function pitchOf(name) {
  const [, letter, mark, octave] = name.match(/^([A-G])([#b]?)(\d)$/);
  const midi = 12 * (Number(octave) + 1) + STEPS[letter] + (mark === '#' ? 1 : mark === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

export function playMelody({ notes, bpm }, count = Infinity, onNote = () => {}) {
  if (audio?.state !== 'running') return () => {};
  const out = audio.createGain();
  out.gain.value = 0.9;
  out.connect(audio.destination);
  const beat = 60 / bpm;
  const timers = [];
  let at = audio.currentTime + 0.08;
  let played = 0;

  for (const token of notes.trim().split(/\s+/)) {
    if (played >= count) break;
    const [name, beats] = token.split(':');
    const length = Number(beats) * beat;
    if (name !== 'R') {
      const pitch = pitchOf(name);
      // A music-box sound: a clear note with a softer one an octave up.
      [[1, 0.55], [2, 0.12]].forEach(([times, volume]) => {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.type = times === 1 ? 'triangle' : 'sine';
        tone.frequency.value = pitch * times;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(volume * 0.5, at + Math.min(0.25, length * 0.6));
        gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.12, length * 0.95));
        tone.connect(gain).connect(out);
        tone.start(at);
        tone.stop(at + length + 0.05);
      });
      const which = played;
      timers.push(setTimeout(() => onNote(which), (at - audio.currentTime) * 1000));
      played += 1;
    }
    at += length;
  }
  const done = new Promise((resolve) => timers.push(setTimeout(resolve, (at - audio.currentTime) * 1000)));
  const stop = () => {
    timers.forEach(clearTimeout);
    out.gain.cancelScheduledValues(audio.currentTime);
    out.disconnect();
  };
  stop.done = done;
  return stop;
}

// The game-show sounds: a bright ding for a right answer, a buzzer for a strike.
export function ding() {
  beep(1319, 0, 0.5, 0.6);
  beep(1760, 0.08, 0.7, 0.45);
}
export function strike() {
  beep(140, 0, 0.7, 0.9);
  beep(147, 0, 0.7, 0.9);
  navigator.vibrate?.(500);
}
