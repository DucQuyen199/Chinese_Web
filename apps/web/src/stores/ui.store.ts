import { create } from 'zustand';

export type Theme = 'light' | 'dark' | 'system';

interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
}

function storedTheme(): Theme {
  try {
    const value = localStorage.getItem('hanlearn-theme');
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
  } catch {
    return 'system';
  }
}

export const useUiStore = create<UiState>((set) => ({
  theme: storedTheme(),
  sidebarCollapsed: false,
  setTheme: (theme) => {
    try {
      localStorage.setItem('hanlearn-theme', theme);
    } catch {
      // Private browsing: the choice lasts until the tab closes.
    }
    set({ theme });
  },
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
}));
