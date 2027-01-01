import test from 'node:test';
import assert from 'node:assert/strict';
import { buildThemePatch, isDarkThemeId, toggleDarkModePatch } from './themeMode.ts';

test('toggleDarkModePatch switches between Citrus Daylight and Midnight Carbon by default', () => {
  const toDark = toggleDarkModePatch({ theme: 'citrus-daylight' });
  assert.equal(toDark.theme, 'midnight-carbon');
  assert.equal(toDark.lastLightTheme, 'citrus-daylight');
  assert.equal(toDark.lastDarkTheme, 'midnight-carbon');
  assert.equal(isDarkThemeId(toDark.theme!), true);

  const backToLight = toggleDarkModePatch({
    theme: toDark.theme!,
    lastLightTheme: toDark.lastLightTheme,
    lastDarkTheme: toDark.lastDarkTheme,
  });
  assert.equal(backToLight.theme, 'citrus-daylight');
  assert.equal(isDarkThemeId(backToLight.theme!), false);
});

test('toggleDarkModePatch remembers user chosen custom light & dark themes across toggles', () => {
  const selectedMandarin = buildThemePatch({ theme: 'mosambi-fresh' }, 'mandarin-dusk');
  assert.equal(selectedMandarin.theme, 'mandarin-dusk');
  assert.equal(selectedMandarin.lastLightTheme, 'mosambi-fresh');
  assert.equal(selectedMandarin.lastDarkTheme, 'mandarin-dusk');

  const toLight = toggleDarkModePatch({
    theme: selectedMandarin.theme!,
    lastLightTheme: selectedMandarin.lastLightTheme,
    lastDarkTheme: selectedMandarin.lastDarkTheme,
  });
  assert.equal(toLight.theme, 'mosambi-fresh');

  const backToDark = toggleDarkModePatch({
    theme: toLight.theme!,
    lastLightTheme: toLight.lastLightTheme,
    lastDarkTheme: toLight.lastDarkTheme,
  });
  assert.equal(backToDark.theme, 'mandarin-dusk');
});

test('toggleDarkModePatch respects explicit wantDark argument idempotently', () => {
  const stayDark = toggleDarkModePatch({ theme: 'mandarin-dusk' }, true);
  assert.equal(stayDark.theme, 'mandarin-dusk');

  const stayLight = toggleDarkModePatch({ theme: 'lemon-zest' }, false);
  assert.equal(stayLight.theme, 'lemon-zest');
});
