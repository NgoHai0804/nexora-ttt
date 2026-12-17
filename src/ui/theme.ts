// The theme: system, light or dark, applied with Tailwind's `dark` class.
// public/theme-init.js applies the stored choice before first paint; this module keeps it current.
// The interface size is applied the same way: the root font size, which every rem-sized style follows.
import { clampFontSize } from '@src/store/settings';

export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'nexora.theme';
const FONT_KEY = 'nexora.font';
const media = () => matchMedia('(prefers-color-scheme: dark)');

export function storedTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(pref: ThemePreference): void {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    // The class below still applies for this page.
  }
  const dark = pref === 'dark' || (pref === 'system' && media().matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** Applies the root font size in px; a value outside the range is brought into it. */
export function applyFont(px: number): void {
  const size = clampFontSize(px);
  try {
    localStorage.setItem(FONT_KEY, String(size));
  } catch {
    // The size below still applies for this page.
  }
  document.documentElement.style.fontSize = `${size}px`;
}

/** Follows the system's scheme while the preference is "system". */
export function watchSystemTheme(): () => void {
  const listener = () => {
    if (storedTheme() === 'system') applyTheme('system');
  };
  media().addEventListener('change', listener);
  return () => media().removeEventListener('change', listener);
}
