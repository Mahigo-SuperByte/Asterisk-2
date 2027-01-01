import { Moon, MousePointer2, Music2, Palette, Sun, Volume2, X } from 'lucide-react';
import type { CursorStyleId, OsPreferences, ThemeId } from '../types/os';
import { THEME_PALETTES, type ThemePalette } from '../data/defaults';
import { buildThemePatch, toggleDarkModePatch } from '../utils/themeMode';
import { MUSIC_TRACKS, soundEngine } from '../audio/soundEngine';

interface ThemesSoundViewProps {
  theme: ThemePalette;
  preferences: OsPreferences;
  onChange: (patch: Partial<OsPreferences>) => void;
  onClose: () => void;
}

const CURSOR_STYLES: { id: CursorStyleId; label: string; desc: string }[] = [
  { id: 'citrus-reticle', label: 'Citrus Reticle', desc: 'Sleek crosshair ring with lemon core' },
  { id: 'wii-pointer', label: 'Wii Pointer', desc: 'Angled console arrow with citrus glint' },
  { id: 'asterisk-orbit', label: 'Asterisk Orbit', desc: 'Rotating asterisk emblem inside dashed orbit' },
];

export function ThemesSoundView({ theme, preferences, onChange, onClose }: ThemesSoundViewProps) {
  return (
    <div
      className="flex min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 animate-os-enter">
        <header className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              Personalization
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              Themes, Audio &amp; Custom Cursor
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playBack();
              onClose();
            }}
            className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <X className="h-4 w-4" />
            Home Menu
          </button>
        </header>

        {/* Themes */}
        <section
          className="rounded-[30px] p-6 md:p-8"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-xl font-bold">
              <Palette className="h-5 w-5" style={{ color: theme.accent }} />
              Citrus OS Themes
            </div>

            <div
              role="group"
              aria-label="Appearance Mode"
              className="flex items-center gap-1 rounded-xl p-1"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <button
                type="button"
                aria-pressed={!theme.isDark}
                onClick={() => {
                  soundEngine.playPop();
                  onChange(toggleDarkModePatch(preferences, false));
                }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: !theme.isDark ? theme.activeChipBg : 'transparent',
                  color: !theme.isDark ? theme.activeChipInk : theme.inkMuted,
                }}
              >
                <Sun className="h-3.5 w-3.5" />
                Light Mode
              </button>
              <button
                type="button"
                aria-pressed={theme.isDark}
                onClick={() => {
                  soundEngine.playPop();
                  onChange(toggleDarkModePatch(preferences, true));
                }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: theme.isDark ? theme.activeChipBg : 'transparent',
                  color: theme.isDark ? theme.activeChipInk : theme.inkMuted,
                }}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark Mode
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(THEME_PALETTES) as ThemeId[]).map((id) => {
              const p = THEME_PALETTES[id];
              const active = preferences.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    soundEngine.playSelect();
                    onChange(buildThemePatch(preferences, id));
                  }}
                  className="flex flex-col gap-3 rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: p.bg,
                    color: p.ink,
                    border: active ? `3px solid ${p.accent}` : `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold">{p.name}</span>
                    <span className="text-xs font-bold" style={{ color: active ? p.accent : p.inkMuted }}>
                      {active ? 'Active' : p.isDark ? 'Dark' : 'Light'}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {p.swatch.map((hex) => (
                      <span
                        key={hex}
                        className="h-6 flex-1 rounded-lg"
                        style={{
                          backgroundColor: hex,
                          border: `1px solid ${p.surfaceBorder}`,
                        }}
                      />
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: p.inkMuted }}>
                    {p.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Audio & Cursor grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section
            className="space-y-5 rounded-[30px] p-6 md:p-8"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <div className="flex items-center gap-2 font-display text-xl font-bold">
              <Music2 className="h-5 w-5" style={{ color: theme.accent }} />
              Background Music &amp; SFX
            </div>

            <div className="flex items-center justify-between">
              <label htmlFor="toggle-bgm" className="text-sm font-semibold">
                Home Menu Background Music
              </label>
              <input
                id="toggle-bgm"
                type="checkbox"
                checked={preferences.musicEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  soundEngine.unlock();
                  onChange({ musicEnabled: enabled });
                  if (enabled) soundEngine.startBgm();
                  else soundEngine.stopBgm();
                }}
                className="h-5 w-5 accent-[#FF6B1A]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <label htmlFor="bgm-vol">Music Volume</label>
                <span className="tabular-nums">{Math.round(preferences.musicVolume * 100)}%</span>
              </div>
              <input
                id="bgm-vol"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={preferences.musicVolume}
                onChange={(e) => onChange({ musicVolume: Number(e.target.value) })}
                className="w-full accent-[#FF6B1A]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MUSIC_TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playPop();
                    onChange({ musicTrack: track.id, musicEnabled: true });
                    soundEngine.startBgm();
                  }}
                  className="rounded-xl p-3 text-left"
                  style={{
                    backgroundColor: preferences.musicTrack === track.id ? theme.activeChipBg : theme.bg,
                    color: preferences.musicTrack === track.id ? theme.activeChipInk : theme.ink,
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <div className="text-xs font-bold">{track.title}</div>
                  <div className="text-[11px] opacity-75">{track.mood}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-t pt-4" style={{ borderColor: theme.surfaceBorder }}>
              <label htmlFor="toggle-sfx" className="text-sm font-semibold">
                Console Sound Effects
              </label>
              <input
                id="toggle-sfx"
                type="checkbox"
                checked={preferences.sfxEnabled}
                onChange={(e) => onChange({ sfxEnabled: e.target.checked })}
                className="h-5 w-5 accent-[#FF6B1A]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => soundEngine.playSelect()}
                className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.bg }}
              >
                <Volume2 className="h-3.5 w-3.5" />
                Select Chime
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playPurchase()}
                className="rounded-xl px-3 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.bg }}
              >
                eShop Ding
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playInstall()}
                className="rounded-xl px-3 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.bg }}
              >
                Install Chord
              </button>
            </div>
          </section>

          <section
            className="space-y-5 rounded-[30px] p-6 md:p-8"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <div className="flex items-center gap-2 font-display text-xl font-bold">
              <MousePointer2 className="h-5 w-5" style={{ color: theme.accent }} />
              Custom Cursor
            </div>

            <div className="flex items-center justify-between">
              <label htmlFor="toggle-cursor" className="text-sm font-semibold">
                Hide system cursor &amp; use animated cursor
              </label>
              <input
                id="toggle-cursor"
                type="checkbox"
                checked={preferences.customCursor}
                onChange={(e) => onChange({ customCursor: e.target.checked })}
                className="h-5 w-5 accent-[#FF6B1A]"
              />
            </div>

            <div className="space-y-2.5">
              {CURSOR_STYLES.map((cs) => (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onChange({ cursorStyle: cs.id });
                  }}
                  className="flex w-full items-center justify-between rounded-2xl p-3.5 text-left"
                  style={{
                    backgroundColor: preferences.cursorStyle === cs.id ? theme.activeChipBg : theme.bg,
                    color: preferences.cursorStyle === cs.id ? theme.activeChipInk : theme.ink,
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <div>
                    <div className="text-sm font-bold">{cs.label}</div>
                    <div className="text-xs opacity-75">{cs.desc}</div>
                  </div>
                  {preferences.cursorStyle === cs.id && (
                    <span className="text-xs font-bold">Selected</span>
                  )}
                </button>
              ))}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <label htmlFor="cursor-scale">Cursor Size</label>
                <span className="tabular-nums">{preferences.cursorScale.toFixed(1)}x</span>
              </div>
              <input
                id="cursor-scale"
                type="range"
                min="0.8"
                max="1.4"
                step="0.1"
                value={preferences.cursorScale}
                onChange={(e) => onChange({ cursorScale: Number(e.target.value) })}
                className="w-full accent-[#FF6B1A]"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
