import * as Speech from 'expo-speech';

export function speak(text, opts = {}) {
  if (!text) return;
  Speech.stop();
  Speech.speak(text, {
    language: opts.language || 'en-US',
    rate: opts.rate || 0.92,
    pitch: opts.pitch || 1.0,
  });
}

export function stopSpeaking() {
  Speech.stop();
}
