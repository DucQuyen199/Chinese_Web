export type StudyLanguage = 'zh' | 'ja' | 'en' | 'ko';

export function answerText(value: string, lang: StudyLanguage, speech = false) {
  const text = value.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/[.,!?;:，。！？、…“”"「」『』（）()]/gu, '')
    .trim().replace(/\s+/gu, ' ');
  if (lang === 'zh' || lang === 'ja' || (lang === 'ko' && speech)) return text.replaceAll(' ', '');
  return speech ? text.replace(/['-]/g, '') : text;
}

export function matchesAnswer(input: string, expected: string, lang: StudyLanguage, speech = false) {
  const actual = answerText(input, lang, speech);
  return !!actual && actual === answerText(expected, lang, speech);
}
