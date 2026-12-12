// Reads words out loud with the phone's own voice.
const speech = window.speechSynthesis;
let speaking = null;     // Kept here so the phone doesn't drop it mid-sentence.

const englishVoices = () => (speech?.getVoices() ?? []).filter((voice) => /^en/i.test(voice.lang));
speech?.getVoices();     // Some phones only load their voices after being asked.

export const hasVoice = () => englishVoices().length > 0;

// Finishes when the phone stops talking, or after a fair wait if it never says so.
export function speak(text) {
  return new Promise((resolve) => {
    if (!speech) {
      resolve();
      return;
    }
    speech.cancel();
    speaking = new SpeechSynthesisUtterance(text);
    const voices = englishVoices();
    // A voice kept on the phone works without a signal.
    const voice = voices.find((v) => v.localService && v.default) ?? voices.find((v) => v.localService) ?? voices[0];
    if (voice) speaking.voice = voice;
    speaking.lang = voice?.lang ?? 'en-US';
    speaking.rate = 0.9;
    const giveUp = setTimeout(resolve, 2500 + text.length * 110);
    speaking.onend = speaking.onerror = () => {
      clearTimeout(giveUp);
      resolve();
    };
    speech.speak(speaking);
  });
}

export const stopSpeaking = () => speech?.cancel();
