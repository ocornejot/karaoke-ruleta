import { pickVoice } from './voice';
import { speakable } from './speakable';

function voices(): Promise<SpeechSynthesisVoice[]> {
  const list = speechSynthesis.getVoices();
  if (list.length > 0) return Promise.resolve(list);
  // Algunos navegadores cargan las voces después; esperamos un momento.
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1000);
  });
}

/** Grita el nombre con ganas. Si la computadora no tiene voz en español, no dice nada. */
export async function announce(rawName: string): Promise<void> {
  const name = speakable(rawName); // los emojis no se leen en voz alta
  if (typeof speechSynthesis === 'undefined' || !name) return;
  const voice = pickVoice(await voices());
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(`¡¡${name.toUpperCase()}!!`);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 1.15;
  u.pitch = 1.2;
  u.volume = 1;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
