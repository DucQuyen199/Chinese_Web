import { getMaterial } from './materials';
import { getAccessToken } from './api/client';
import { chunks, request, type Lang } from './language';

let library: Promise<Record<string, string>> | undefined;
let stopActive: (() => void) | undefined;
export function claimAudio(stop: () => void) {
  stopActive?.();
  stopActive = stop;
  return () => {
    if (stopActive === stop) stopActive = undefined;
  };
}

async function recording(text: string, pinyin?: string) {
  if (!getAccessToken()) return;
  try {
    library ??= getMaterial<Record<string, string>>('/members/voice.json');
    const index = await library;
    const name = pinyin ? index[text + '|' + pinyin.replaceAll(' ', '').toLowerCase()] : index[text];
    if (name && getAccessToken()) return await getMaterial<Blob>('/members/audio/' + name + '.mp3', 'blob');
  } catch {
    library = undefined;
  }
}

// Replay and slow playback reuse the same server narration. Keep this cache in memory only.
const clips = new Map<string, Blob>();
async function narration(text: string, lang: Lang, signal: AbortSignal) {
  const key = lang + ':' + text;
  const clip = clips.get(key);
  if (clip) return clip;
  const blob = await (await request('speak', text, lang, signal)).blob();
  if (!signal.aborted && blob.size && blob.type.startsWith('audio/')) {
    if (clips.size >= 64) clips.delete(clips.keys().next().value!);
    clips.set(key, blob);
  }
  return blob;
}

type State = 'idle' | 'waiting' | 'playing' | 'error';
export function playVoice(
  text: string,
  lang: Lang = 'zh',
  speed = 1,
  notify: (state: State) => void = () => {},
  pinyin?: string,
) {
  const controller = new AbortController();
  const audio = new Audio();
  audio.lang = { zh: 'zh-CN', vi: 'vi-VN', ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' }[lang];
  const queue = chunks(text, lang);
  let timeout: number | undefined;
  function finish(status: 'idle' | 'error' = 'idle') {
    if (controller.signal.aborted) return;
    controller.abort();
    clearTimeout(timeout);
    audio.pause();
    if (audio.src) URL.revokeObjectURL(audio.src);
    release();
    notify(status);
  }
  const release = claimAudio(() => finish());
  async function next() {
    if (controller.signal.aborted) return;
    const part = queue.shift();
    if (!part) {
      finish();
      return;
    }
    notify('waiting');
    timeout = window.setTimeout(() => finish('error'), 30000);
    try {
      const saved =
        lang === 'zh' && part.text === text.trim() ? await recording(part.text, pinyin) : undefined;
      if (controller.signal.aborted) return;
      const blob = saved ?? (await narration(part.text, lang, controller.signal));
      if (controller.signal.aborted) return;
      if (audio.src) URL.revokeObjectURL(audio.src);
      audio.src = URL.createObjectURL(blob);
      audio.playbackRate = speed;
      await audio.play();
      clearTimeout(timeout);
      if (!controller.signal.aborted) notify('playing');
    } catch {
      finish('error');
    }
  }
  audio.onended = next;
  audio.onerror = () => finish('error');
  void next();
  return () => finish();
}
export function speak(text: string, pinyin?: string) {
  playVoice(text, 'zh', 1, undefined, pinyin);
}
