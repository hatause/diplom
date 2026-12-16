import { create } from 'zustand';
import { storage } from './storage';

type Theme = 'light' | 'dark';
interface ThemeState {
  theme: Theme;
  toggle: () => void;
  setTheme: (theme: Theme) => void;
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content', theme === 'dark' ? '#10131b' : '#f8f9fc',
  );
}

const initial = storage.getItem('aitutor-theme') === 'dark' ? 'dark' : 'light';
applyTheme(initial);

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initial,
  toggle: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
  setTheme(theme) {
    storage.setItem('aitutor-theme', theme);
    applyTheme(theme);
    set({ theme });
  },
}));
