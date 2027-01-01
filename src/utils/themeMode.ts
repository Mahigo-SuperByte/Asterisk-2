import { THEME_PALETTES } from '../data/defaults';
import type { OsPreferences, ThemeId } from '../types/os';

export const DEFAULT_LIGHT_THEME: ThemeId = 'citrus-daylight';
export const DEFAULT_DARK_THEME: ThemeId = 'midnight-carbon';

export function isDarkThemeId(themeId: ThemeId): boolean {
  return Boolean(THEME_PALETTES[themeId]?.isDark);
}

export function buildThemePatch(
  preferences: Pick<OsPreferences, 'theme' | 'lastLightTheme' | 'lastDarkTheme'>,
  nextTheme: ThemeId,
): Partial<OsPreferences> {
  const target = THEME_PALETTES[nextTheme] ? nextTheme : DEFAULT_LIGHT_THEME;
  const current = THEME_PALETTES[preferences.theme] ? preferences.theme : DEFAULT_LIGHT_THEME;

  const lastLightTheme = !isDarkThemeId(target)
    ? target
    : !isDarkThemeId(current)
      ? current
      : preferences.lastLightTheme && !isDarkThemeId(preferences.lastLightTheme)
        ? preferences.lastLightTheme
        : DEFAULT_LIGHT_THEME;

  const lastDarkTheme = isDarkThemeId(target)
    ? target
    : isDarkThemeId(current)
      ? current
      : preferences.lastDarkTheme && isDarkThemeId(preferences.lastDarkTheme)
        ? preferences.lastDarkTheme
        : DEFAULT_DARK_THEME;

  return {
    theme: target,
    lastLightTheme,
    lastDarkTheme,
  };
}

export function toggleDarkModePatch(
  preferences: Pick<OsPreferences, 'theme' | 'lastLightTheme' | 'lastDarkTheme'>,
  wantDark?: boolean,
): Partial<OsPreferences> {
  const currentlyDark = isDarkThemeId(preferences.theme);
  const nextDark = typeof wantDark === 'boolean' ? wantDark : !currentlyDark;

  if (nextDark) {
    if (currentlyDark) return buildThemePatch(preferences, preferences.theme);
    const rememberedDark =
      preferences.lastDarkTheme && isDarkThemeId(preferences.lastDarkTheme)
        ? preferences.lastDarkTheme
        : DEFAULT_DARK_THEME;
    return buildThemePatch(preferences, rememberedDark);
  }

  if (!currentlyDark) return buildThemePatch(preferences, preferences.theme);
  const rememberedLight =
    preferences.lastLightTheme && !isDarkThemeId(preferences.lastLightTheme)
      ? preferences.lastLightTheme
      : DEFAULT_LIGHT_THEME;
  return buildThemePatch(preferences, rememberedLight);
}
