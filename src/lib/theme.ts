/**
 * Light/dark theme.
 *
 * The app is dark-first: the default styles in index.css are the dark theme.
 * Light mode is applied by adding the `light` class to <html>, which activates
 * the palette overrides at the end of index.css (stone utilities are remapped
 * to light values, accent text is darkened for contrast).
 *
 * Preference is stored in localStorage as `forge.theme` ('light' | 'dark' |
 * 'system'). No stored value means 'system': the OS preference
 * (prefers-color-scheme) decides, so existing users on a dark system keep
 * exactly the dark look they had.
 */

export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_KEY = 'theme';

const THEME_COLORS = { light: '#fafaf9', dark: '#0c0a09' } as const;

export function getStoredTheme(): ThemePreference {
  try {
    const v = localStorage.getItem(`forge.${THEME_KEY}`);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref !== 'system') return pref;
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** Apply a preference immediately: toggles the `light` class and the PWA theme-color. */
export function applyTheme(pref: ThemePreference): void {
  const resolved = resolveTheme(pref);
  document.documentElement.classList.toggle('light', resolved === 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[resolved]);
}
