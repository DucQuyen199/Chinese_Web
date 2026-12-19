import { type Lang } from '../dictionary/language';

export const sampleRate = 0.85;
export const slowRate = 0.65;

export function setNarrationSpeed(audio: HTMLAudioElement, rate = sampleRate) {
  audio.preservesPitch = true;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

let stopActive: (() => void) | undefined;
export function claimAudio(stop: () => void) {
  stopActive?.();
  stopActive = stop;
  return () => {
    if (stopActive === stop) stopActive = undefined;
  };
}

// Keep each request within one synthesis pass in apps/translate/server.py.
export function narrationParts(input: string, lang: Lang) {
  const limit = ['zh', 'ja', 'ko'].includes(lang) ? 42 : 110;
  const segments = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(lang, { granularity: 'word' }) : undefined;
  const parts: string[] = [];
  const text = input.normalize('NFC').trim();
  const tokens = segments ? Array.from(segments.segment(text), s => s.segment)
    : text.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]/gu) || [];
  let buffer = '';
  function flush() {
    if (/[\p{L}\p{N}]/u.test(buffer)) parts.push(buffer.trim());
    buffer = '';
  }
  for (const token of tokens) {
    if (buffer.length + token.length > limit) {
      const cut = Math.max(buffer.search(/[。！？.!?；;，,、：:][^。！？.!?；;，,、：:]*$/u),
        buffer.lastIndexOf('\n')) + 1;
      if (cut >= limit / 2) {
        const rest = buffer.slice(cut);
        buffer = buffer.slice(0, cut);
        flush();
        buffer = rest.trimStart();
      }
      if (buffer.length + token.length > limit) flush();
    }
    for (const char of token) {
      if (buffer.length + char.length > limit) flush();
      buffer += char;
    }
    if (token.includes('\n')) flush();
  }
  flush();
  return parts;
}

const clips = new Map<string, Blob>();
async function narration(text: string, lang: Lang, signal: AbortSignal) {
  const key = lang + ':' + text;
  const cached = clips.get(key);
  if (cached) return cached;
  // All Mandarin samples use the server's single zh speaker, including HSK and trial lessons.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) return;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timeout = window.setTimeout(cancel, 30000);
    try {
      const response = await fetch('/api/v1/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal: controller.signal,
      });
      if (response.ok) {
        const blob = await response.blob();
        if (blob.size && blob.type.startsWith('audio/')) {
          if (clips.size >= 64) clips.delete(clips.keys().next().value!);
          clips.set(key, blob);
          return blob;
        }
      } else if (response.status < 500 && response.status !== 429) return;
    } catch {
      if (signal.aborted) return;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
    }
    if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 1500 * (attempt + 1)));
  }
}

type State = 'idle' | 'waiting' | 'playing' | 'error';
export function playVoice(
  text: string,
  lang: Lang = 'zh',
  speed = sampleRate,
  notify: (state: State) => void = () => {},
) {
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new Audio();
  audio.lang = { zh: 'zh-CN', vi: 'vi-VN', ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' }[lang];
  const parts = narrationParts(text, lang);
  const release = claimAudio(() => finish());
  let index = 0;
  let pending: ReturnType<typeof narration> | undefined;
  function finish(status: 'idle' | 'error' = 'idle') {
    if (signal.aborted) return;
    controller.abort();
    audio.onended = audio.onerror = null;
    audio.pause();
    if (audio.src) URL.revokeObjectURL(audio.src);
    release();
    notify(status);
  }
  async function next() {
    if (signal.aborted) return;
    if (index === parts.length) return finish();
    try {
      const blob = await (pending ?? narration(parts[index], lang, signal));
      if (signal.aborted) return;
      if (!blob) return finish('error');
      if (audio.src) URL.revokeObjectURL(audio.src);
      audio.src = URL.createObjectURL(blob);
      setNarrationSpeed(audio, speed);
      index++;
      await audio.play();
      if (signal.aborted) return;
      if (index === 1) notify('playing');
      // One clip ahead keeps memory and server concurrency bounded.
      pending = index < parts.length ? narration(parts[index], lang, signal) : undefined;
    } catch {
      finish('error');
    }
  }
  audio.onended = next;
  audio.onerror = () => finish('error');
  notify('waiting');
  void Promise.resolve().then(next);
  return () => finish();
}
export function speak(text: string, _pinyin?: string) {
  playVoice(text, 'zh');
}
