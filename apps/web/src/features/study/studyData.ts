import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { apiGet } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';
import type { Code } from './courseScope';
import type { Materials } from './materials';
import type world from '../../../catalog/world.json';

export type Card = typeof world[number]['cards'][number];
export type WorldLesson = {
  title: string; cards: Card[]; tip: string;
  exchange: { lines: string[]; vi: string[] };
};
export type ChineseLesson = {
  unit: Materials['units'][number]; words: Materials['deck']; note: string;
  examples: Materials['examples'][number]; exchange: Materials['exchanges'][number]; alternatives: string[];
};
type Options = Record<string, string | number | undefined>;
export type Results<T> = { count: number; items: { id: number; rank: number; body: T }[] };
export const normalizeTerm = (q: string) => q.normalize('NFKC').toLowerCase().normalize('NFD')
  .replace(/[\p{M}\s]/gu, '').replaceAll('đ','d').replace(/[.!?。！？]$/, '').slice(0,256);

export async function studyGet<T>(path: string, params?: Options, signal?: AbortSignal) {
  return apiGet<T>('/study/' + path, params, signal);
}
export function useStudy<T>(lang: Code, resource: string, enabled = true, params?: Options) {
  const id = useAuthStore(s => s.user?.id);
  return useQuery({
    queryKey: ['study', id, lang, resource, params],
    enabled: !!id && enabled,
    queryFn: ({signal}) => studyGet<T>(lang + '/' + resource, params, signal),
    staleTime: 300_000, gcTime: 600_000, retry: 1,
  });
}
export function useTerms<T>(lang: Code, query: string, params: Options = {}, enabled = true) {
  const text = normalizeTerm(query);
  const [ready, set] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => set(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return useStudy<Results<T>>(lang, 'terms', enabled && text === ready, { ...params, q:text });
}

export type AlphabetData = {
  letters: {id:number; letter:string; sound:string; example:string; vi:string}[];
  notes:string; suggestions:string[];
};
export function usePreview<T>(name: string, enabled = true) {
  return useQuery({
    queryKey: ['study-preview',name],
    enabled,
    queryFn: ({signal}) => apiGet<T>('/study-preview/' + name, undefined, signal),
    staleTime: 300_000, retry: 1,
  });
}
export const useGreetings = () => usePreview<Record<Code,string[]>>('greetings');
