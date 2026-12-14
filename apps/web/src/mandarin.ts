import { getMaterial } from './materials';
import { getAccessToken } from './api/client';

let library: Promise<Record<string, string>> | undefined;
let current: HTMLAudioElement | undefined;
let request = 0;

function stop() {
  if (current) {
    current.pause();
    URL.revokeObjectURL(current.src);
    current = undefined;
  }
  window.speechSynthesis?.cancel();
}

function systemMandarin(text: string) {
  if (!window.speechSynthesis) return;
  const voice = speechSynthesis
    .getVoices()
    .find((v) => /^zh[-_]CN$|^zh[-_]Hans(?:[-_]CN)?$|^cmn[-_]CN$/i.test(v.lang));
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  if (voice) utterance.voice = voice;
  utterance.rate = 0.9;
  speechSynthesis.speak(utterance);
}

export async function speak(text: string, pinyin?: string) {
  const id = ++request;
  stop();
  if (!getAccessToken()) return;
  try {
    library ??= getMaterial<Record<string, string>>('/members/voice.json');
    const index = await library;
    const key = text + '|' + (pinyin || '').replaceAll(' ', '').toLowerCase();
    const name = index[key] || index[text];
    if (name) {
      const blob = await getMaterial<Blob>('/members/audio/' + name + '.mp3', 'blob');
      if (id !== request || !getAccessToken()) return;
      current = new Audio(URL.createObjectURL(blob));
      current.onended = () => {
        if (id === request) stop();
      };
      await current.play();
      return;
    }
  } catch {
    library = undefined;
    if (id === request) stop();
  }
  if (id === request && getAccessToken()) systemMandarin(text);
}
