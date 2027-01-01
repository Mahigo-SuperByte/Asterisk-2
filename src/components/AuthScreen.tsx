import { useState } from 'react';
import { ArrowRight, LogIn, Moon, Sparkles, Sun, UserPlus } from 'lucide-react';
import type { UserRecord } from '../types/os';
import { DEFAULT_ASTY, IMAGE_ASSETS, type ThemePalette } from '../data/defaults';
import { OS_RELEASE, formatOsVersionLabel } from '../data/osRelease';
import { AstyAvatarSvg } from './AstyAvatar';
import { AsteriskLogo } from './AsteriskLogo';
import { soundEngine } from '../audio/soundEngine';
import type { ServerAccountSummary } from '../utils/api';

interface AuthScreenProps {
  theme: ThemePalette;
  savedAccounts: ServerAccountSummary[];
  indexedAccounts: UserRecord[];
  onRegister: (username: string, displayName: string, password: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onResumeOffline: (user: UserRecord) => void;
  onEnterGuest: () => void;
  onToggleDarkMode?: () => void;
}

export function AuthScreen({
  theme,
  savedAccounts,
  indexedAccounts,
  onRegister,
  onLogin,
  onResumeOffline,
  onEnterGuest,
  onToggleDarkMode,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(
    savedAccounts.length > 0 || indexedAccounts.length > 0 ? 'login' : 'register',
  );
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    soundEngine.unlock();
    try {
      if (mode === 'register') {
        await onRegister(username, displayName, password);
      } else {
        await onLogin(username, password);
      }
      soundEngine.playLaunch();
    } catch (err) {
      soundEngine.playError();
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <img
        src={IMAGE_ASSETS.wallpaper}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.wallpaperOverlay }}
      />

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-stretch gap-8 lg:grid-cols-12 animate-os-enter">
        {/* Left brand showcase */}
        <div className="flex flex-col justify-between gap-6 rounded-[32px] p-8 md:p-10 lg:col-span-6"
          style={{
            backgroundColor: theme.surface,
            border: `1px solid ${theme.surfaceBorder}`,
            boxShadow: '0 24px 60px rgba(17, 19, 21, 0.08)',
          }}
        >
          <div>
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <AsteriskLogo size="sm" badgeColor={theme.accent} textColor={theme.ink} />
                <span className="font-display text-sm font-semibold tracking-wide" style={{ color: theme.accent }}>
                  · {OS_RELEASE.codename} · {formatOsVersionLabel(OS_RELEASE.version)}
                </span>
              </div>
              {onToggleDarkMode && (
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  aria-label={theme.isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-pressed={theme.isDark}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    border: `1px solid ${theme.surfaceBorder}`,
                    color: theme.ink,
                  }}
                >
                  {theme.isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {theme.isDark ? 'Light' : 'Dark'}
                </button>
              )}
            </div>
            <h1 className="font-display mt-3 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
              Your console home, freshly squeezed.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: theme.inkMuted }}>
              Create your personal Asty avatar, organize tactile channels, install sandboxed Aster (.ast) apps from Asterisk-eShop, and jump into Citrus Run.
            </p>
          </div>

          <div className="flex flex-col items-center gap-4 rounded-3xl p-6 text-center sm:flex-row sm:text-left" style={{ backgroundColor: theme.bg }}>
            <AstyAvatarSvg asty={DEFAULT_ASTY} size={136} animated />
            <div className="space-y-1.5 text-sm" style={{ color: theme.inkMuted }}>
              <div className="font-display text-lg font-bold" style={{ color: theme.ink }}>
                Synced to Server &amp; IndexedDB
              </div>
              <div>Profiles, Asty gear, installed Asters, and coins stay ready whenever you return.</div>
            </div>
          </div>

          {(indexedAccounts.length > 0 || savedAccounts.length > 0) && (
            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
                Saved Console Profiles
              </div>
              <div className="flex flex-wrap gap-2.5">
                {indexedAccounts.slice(0, 3).map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect();
                      onResumeOffline(acc);
                    }}
                    className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  >
                    <AstyAvatarSvg asty={acc.asty} size={32} showBackground={false} />
                    <div>
                      <div className="text-xs font-bold">{acc.displayName}</div>
                      <div className="text-[11px]" style={{ color: theme.inkMuted }}>
                        Resume @{acc.username}
                      </div>
                    </div>
                  </button>
                ))}
                {savedAccounts
                  .filter((sa) => !indexedAccounts.some((ia) => ia.username === sa.username))
                  .slice(0, 3)
                  .map((sa) => (
                    <button
                      key={sa.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setMode('login');
                        setUsername(sa.username);
                      }}
                      className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: theme.surfaceElevated,
                        border: `1px solid ${theme.surfaceBorder}`,
                      }}
                    >
                      <AstyAvatarSvg asty={sa.asty} size={32} showBackground={false} />
                      <div>
                        <div className="text-xs font-bold">{sa.displayName}</div>
                        <div className="text-[11px]" style={{ color: theme.inkMuted }}>
                          @{sa.username}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Right auth card */}
        <div
          className="flex flex-col justify-center rounded-[32px] p-8 md:p-10 lg:col-span-6"
          style={{
            backgroundColor: theme.surfaceElevated,
            border: `1px solid ${theme.surfaceBorder}`,
            boxShadow: '0 24px 60px rgba(17, 19, 21, 0.09)',
          }}
        >
          <div className="mb-6 flex gap-1.5 rounded-2xl p-1" style={{ backgroundColor: theme.bg }}>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setMode('register');
                setError(null);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: mode === 'register' ? theme.activeChipBg : 'transparent',
                color: mode === 'register' ? theme.activeChipInk : theme.inkMuted,
              }}
            >
              <UserPlus className="h-4 w-4" />
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setMode('login');
                setError(null);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: mode === 'login' ? theme.activeChipBg : 'transparent',
                color: mode === 'login' ? theme.activeChipInk : theme.inkMuted,
              }}
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          </div>

          <h2 className="font-display text-2xl font-bold tracking-tight">
            {mode === 'register' ? 'Claim your Asterisk ID' : 'Welcome back to Star'}
          </h2>
          <p className="mt-1.5 text-sm" style={{ color: theme.inkMuted }}>
            {mode === 'register'
              ? 'Next up: design your own Asty avatar and get 1,500 Citrus Coins.'
              : 'Sign in to restore your Asty, channels, and eShop library.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-display" className="mb-1.5 block text-xs font-semibold">
                  Display Name
                </label>
                <input
                  id="auth-display"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Aarav"
                  className="w-full rounded-2xl px-4 py-3 text-sm font-medium outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    border: `1.5px solid ${theme.surfaceBorder}`,
                    color: theme.ink,
                  }}
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-username" className="mb-1.5 block text-xs font-semibold">
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="citrus_player"
                className="w-full rounded-2xl px-4 py-3 text-sm font-medium outline-none"
                style={{
                  backgroundColor: theme.bg,
                  border: `1.5px solid ${theme.surfaceBorder}`,
                  color: theme.ink,
                }}
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-2xl px-4 py-3 text-sm font-medium outline-none"
                style={{
                  backgroundColor: theme.bg,
                  border: `1.5px solid ${theme.surfaceBorder}`,
                  color: theme.ink,
                }}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-2xl px-4 py-3 text-sm font-medium"
                style={{
                  backgroundColor: theme.isDark ? 'rgba(232, 74, 27, 0.22)' : 'rgba(232, 74, 27, 0.12)',
                  color: theme.isDark ? '#FFB49A' : '#B42A00',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 whitespace-nowrap"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentContrast,
              }}
            >
              {busy
                ? 'Connecting...'
                : mode === 'register'
                  ? 'Create Account & Build Asty'
                  : 'Sign In to Asterisk 2'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1" style={{ backgroundColor: theme.surfaceBorder }} />
            <span className="text-xs" style={{ color: theme.inkMuted }}>
              or
            </span>
            <div className="h-px flex-1" style={{ backgroundColor: theme.surfaceBorder }} />
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSelect();
              onEnterGuest();
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap"
            style={{
              backgroundColor: theme.bg,
              color: theme.ink,
              border: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            <Sparkles className="h-4 w-4" />
            Explore Guest Console
          </button>
        </div>
      </div>
    </div>
  );
}
