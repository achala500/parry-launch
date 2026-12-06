import type { AccentPreset, Locale, ThemeMode } from './types';

export function resolveEffectiveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'dark' || mode === 'light') return mode;
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyAppearanceToDom(
  theme: ThemeMode,
  accent: AccentPreset,
  locale: Locale,
): 'dark' | 'light' {
  const effective = resolveEffectiveTheme(theme);
  document.documentElement.setAttribute('data-theme', effective);
  document.documentElement.setAttribute('data-accent', accent);
  document.documentElement.setAttribute('lang', locale);
  return effective;
}
