import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useUiStore } from '../stores/ui.store';

const query = '(prefers-color-scheme: dark)';
/** Status bar colour on phones: brand red in light mode, the dark header colour in dark mode. */
const barColour = { light: '#e53935', dark: '#172a30' };

/** Whether the dark theme is in effect: chosen explicitly, or following the phone/computer setting. */
export function useIsDark() {
  const theme = useUiStore((state) => state.theme);
  const [system, setSystem] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setSystem(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return theme === 'dark' || (theme === 'system' && system);
}

/** Keeps <html class="dark">, native controls and the status bar in step with the theme. */
export function ThemeSync() {
  const dark = useIsDark();
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? barColour.dark : barColour.light);
  }, [dark]);
  return null;
}

export function ThemeToggle({ className = 'hn-theme' }: { className?: string }) {
  const dark = useIsDark();
  const setTheme = useUiStore((state) => state.setTheme);
  const label = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
  return (
    <button type="button" className={className} aria-label={label} title={label} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
