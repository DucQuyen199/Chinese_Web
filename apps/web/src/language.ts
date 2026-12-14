export type Lang = 'zh' | 'vi' | 'ja' | 'ko' | 'en';
export const labels = {
  zh: 'Tiếng Trung',
  vi: 'Tiếng Việt',
  ja: 'Tiếng Nhật',
  en: 'Tiếng Anh',
  ko: 'Tiếng Hàn',
};

const words =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh', { granularity: 'word' })
    : {
        segment(value: string) {
          return (value.match(/\p{Script=Han}|[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+/gu) ?? []).map(
            (segment) => ({ segment, isWordLike: /[\p{L}\p{N}]/u.test(segment) }),
          );
        },
      };

export function wordCount(value: string) {
  let count = 0;
  for (const part of words.segment(value)) if (part.isWordLike) count++;
  return count;
}
export function chunks(value: string, lang: Lang) {
  const max = lang === 'zh' || lang === 'ja' ? 82 : 180;
  const parts: { text: string; separator: string }[] = [];
  const sentences =
    typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(lang, { granularity: 'sentence' })
      : { segment: (segment: string) => [{ segment }] };
  for (const line of value.normalize('NFC').split(/\r?\n/)) {
    let buffer = '';
    let separator = parts.length ? '\n' : '';
    function flush() {
      const text = buffer.trim();
      if (/[\p{L}\p{N}]/u.test(text)) {
        parts.push({ text, separator });
        separator = ' ';
      }
      buffer = '';
    }
    for (const { segment } of sentences.segment(line)) {
      if (buffer.length + segment.length > max || (buffer && buffer.includes(segment.trim()))) flush();
      for (const { segment: token } of words.segment(segment)) {
        if (buffer.length + token.length > max) flush();
        for (const c of token) {
          if (buffer.length + c.length > max) flush();
          buffer += c;
        }
      }
    }
    flush();
  }
  return parts;
}

export async function request(path: string, text: string, lang: Lang, signal: AbortSignal, target?: Lang) {
  const response = await fetch('/api/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang, target }),
    signal,
  });
  if (!response.ok)
    throw Error(
      response.status === 429 || response.status === 503
        ? 'Hệ thống đang bận. Vui lòng thử lại sau vài giây.'
        : 'Không xử lý được nội dung này. Hãy thử câu ngắn hơn.',
    );
  return response;
}
