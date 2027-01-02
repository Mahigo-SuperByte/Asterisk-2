import { useEffect, useRef, useState } from 'react';
import { Box, Check, Download, Play, Plus, X } from 'lucide-react';
import type { AsterArchive, AstyAvatar } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import { soundEngine } from '../audio/soundEngine';
import { translateIframeCursorCoords } from '../utils/gamePackagerBridge';

interface GamePackagerViewProps {
  theme: ThemePalette;
  asty: AstyAvatar;
  customCursor?: boolean;
  onInstallArchive: (archive: AsterArchive) => void;
  onLaunchArchive: (archive: AsterArchive) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function GamePackagerView({
  theme,
  asty,
  customCursor = false,
  onInstallArchive,
  onLaunchArchive,
  onNotify,
  onClose,
}: GamePackagerViewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [lastPackaged, setLastPackaged] = useState<AsterArchive | null>(null);
  const [installedId, setInstalledId] = useState<string | null>(null);

  const isDark = theme.isDark;
  const glassCardClass = isDark ? 'liquid-glass-dark' : 'liquid-glass';
  const glassBtnClass = isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass';

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;

      if (data.type === 'ASTERISK_IFRAME_READY') {
        const win = iframeRef.current?.contentWindow;
        if (win) {
          win.postMessage({ type: 'ASTERISK_SET_ACTIVE_ASTY', asty }, '*');
          win.postMessage({ type: 'ASTERISK_CURSOR_CONFIG', enabled: Boolean(customCursor) }, '*');
        }
      } else if (data.type === 'ASTERISK_GAME_PACKAGED' && data.archive) {
        const archive = data.archive as AsterArchive;
        setLastPackaged(archive);
        soundEngine.playInstall();
        onNotify(`Built "${archive.metadata.title}" (.ast)! You can install it to your Home Menu.`);
      } else if (data.type === 'ASTERISK_INSTALL_APP' && data.archive) {
        const archive = data.archive as AsterArchive;
        setLastPackaged(archive);
        setInstalledId(archive.metadata.id);
        soundEngine.playInstall();
        onInstallArchive(archive);
        onNotify(`Installed "${archive.metadata.title}" onto your Home Menu!`);
      } else if (data.type === 'ASTERISK_TEST_APP' && data.archive) {
        const archive = data.archive as AsterArchive;
        setLastPackaged(archive);
        soundEngine.playLaunch();
        onLaunchArchive(archive);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [asty, customCursor, onInstallArchive, onLaunchArchive, onNotify]);

  // Translate iframe pointer coordinates into parent viewport coordinates for CustomCursor
  useEffect(() => {
    const handleCursorMessage = (event: MessageEvent) => {
      const iframe = iframeRef.current;
      if (!iframe || event.source !== iframe.contentWindow) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;

      if (data.type === 'ASTERISK_CURSOR_MOVE') {
        if (typeof data.x !== 'number' || typeof data.y !== 'number') return;
        if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
        const rect = iframe.getBoundingClientRect();
        const x = rect.left + Math.max(0, Math.min(rect.width, data.x));
        const y = rect.top + Math.max(0, Math.min(rect.height, data.y));
        window.dispatchEvent(
          new CustomEvent('asterisk:cursor', {
            detail: { phase: 'move', x, y, interactive: Boolean(data.interactive) },
          }),
        );
      } else if (data.type === 'ASTERISK_CURSOR_DOWN') {
        const hasCoords =
          typeof data.x === 'number' &&
          typeof data.y === 'number' &&
          Number.isFinite(data.x) &&
          Number.isFinite(data.y);
        if (hasCoords) {
          const rect = iframe.getBoundingClientRect();
          const x = rect.left + Math.max(0, Math.min(rect.width, data.x as number));
          const y = rect.top + Math.max(0, Math.min(rect.height, data.y as number));
          window.dispatchEvent(
            new CustomEvent('asterisk:cursor', {
              detail: { phase: 'down', x, y },
            }),
          );
        } else {
          window.dispatchEvent(new CustomEvent('asterisk:cursor', { detail: { phase: 'down' } }));
        }
      } else if (data.type === 'ASTERISK_CURSOR_UP') {
        window.dispatchEvent(new CustomEvent('asterisk:cursor', { detail: { phase: 'up' } }));
      } else if (data.type === 'ASTERISK_CURSOR_LEAVE') {
        window.dispatchEvent(new CustomEvent('asterisk:cursor', { detail: { phase: 'leave' } }));
      }
    };

    window.addEventListener('message', handleCursorMessage);
    return () => window.removeEventListener('message', handleCursorMessage);
  }, []);

  const syncIframeState = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'ASTERISK_SET_ACTIVE_ASTY', asty }, '*');
    win.postMessage({ type: 'ASTERISK_CURSOR_CONFIG', enabled: Boolean(customCursor) }, '*');
  };

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'ASTERISK_CURSOR_CONFIG', enabled: Boolean(customCursor) },
      '*',
    );
  }, [customCursor]);

  const handleManualInstall = () => {
    if (!lastPackaged) return;
    soundEngine.playInstall();
    setInstalledId(lastPackaged.metadata.id);
    onInstallArchive(lastPackaged);
    onNotify(`Installed "${lastPackaged.metadata.title}" to Home Menu!`);
  };

  const handleManualTest = () => {
    if (!lastPackaged) return;
    soundEngine.playLaunch();
    onLaunchArchive(lastPackaged);
  };

  return (
    <div
      className="flex min-h-screen w-full flex-col p-3 md:p-6"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 animate-os-enter">
        {/* Liquid Glass OS App Header */}
        <header
          className={`${glassCardClass} flex flex-wrap items-center justify-between gap-4 rounded-[28px] px-5 py-4 md:px-6`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              <Box className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                  System Utility
                </span>
                <span className="text-[11px]" style={{ color: theme.inkMuted }}>·</span>
                <span className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                  AsterMetadata (.amd) v1 · AsterSDK v1.0.0 “Star”
                </span>
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
                Game Packager
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastPackaged && (
              <>
                <button
                  type="button"
                  onClick={handleManualInstall}
                  className="btn-3d btn-3d-accent flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  {installedId === lastPackaged.metadata.id ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {installedId === lastPackaged.metadata.id ? 'Installed' : 'Install to Home'}
                </button>
                <button
                  type="button"
                  onClick={handleManualTest}
                  className="btn-3d btn-3d-dark flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  Test Sandbox
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playBack();
                onClose();
              }}
              className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap`}
            >
              <X className="h-4 w-4" />
              Home Menu
            </button>
          </div>
        </header>

        {/* Embedded Game Packager Workspace */}
        <main className="relative flex flex-1 flex-col overflow-hidden rounded-[26px] shadow-2xl" style={{ border: `1px solid ${theme.surfaceBorder}` }}>
          <iframe
            ref={iframeRef}
            src="/assets/aistudio/asterisk_2_game_packager__1__f67be9d7.html"
            title="Asterisk 2 Game Packager"
            className="h-full min-h-[780px] w-full flex-1 border-0"
            onLoad={syncIframeState}
          />
        </main>
      </div>
    </div>
  );
}
