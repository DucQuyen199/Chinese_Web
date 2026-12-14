import { useQuery } from '@tanstack/react-query';
import apiClient from './api/client';
import { makeDeck } from './courseData';
import { useAuthStore } from './stores/auth.store';
import type words from './hsk.json';
import type units from './units.json';
import type scenes from './scenes.json';

export type Example = { z: string; p: string; v: string };
type Catalog = {
  examples: Example[][];
  titles: string[];
  words: typeof words;
  units: typeof units;
  notes: string[];
  scenes: typeof scenes;
};
export type Materials = Omit<Catalog, 'words'> & { deck: ReturnType<typeof makeDeck> };

export async function getMaterial<T>(url: string, responseType: 'json' | 'blob' = 'json') {
  if (!/^\/(trial|members)\/(audio\/)?[a-z0-9]+\.(json|mp3)$/.test(url)) throw Error('Invalid material');
  return (await apiClient.get<T>(url, { baseURL: '/', responseType })).data;
}

export function useMaterials(enabled = true) {
  const { user, isBootstrapping } = useAuthStore();
  return useQuery({
    queryKey: ['course-materials', user?.id ?? 'guest'],
    enabled: enabled && !isBootstrapping,
    gcTime: 0,
    queryFn: async (): Promise<Materials> => {
      const { words, ...rest } = await getMaterial<Catalog>(
        user ? '/members/course.json' : '/trial/course.json',
      );
      return { ...rest, deck: makeDeck(words, !!user) };
    },
  });
}
