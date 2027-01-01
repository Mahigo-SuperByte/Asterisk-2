import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Info,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { AsterArchive, AstyAvatar } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import {
  buildSandboxedSrcDoc,
  inspectArchiveSecurity,
  serializeAsterArchive,
} from '../utils/asterFormat';
import { isSafeDownloadDataUrl, sanitizeDownloadFilename } from '../utils/photoRollExport';
import { soundEngine } from '../audio/soundEngine';

interface SandboxedAsterAppProps {
  archive: AsterArchive;
  theme: ThemePalette;
  asty?: AstyAvatar;
  customCursor?: boolean;
  onNotify?: (message: string) => void;
  onSaveFile?: (payload: { name: string; dataUrl: string }) => void;
  onClose: () => void;
}

type LoadingPhase = 'parsing' | 'verifying' | 'ready';
type FrameMode = 'full' | 'desktop' | 'handheld';

export function SandboxedAsterApp({
  archive,
  theme,
  asty,
  customCursor = false,
  onNotify,
  onSaveFile,
  onClose,
}: SandboxedAsterAppProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [showMeta, setShowMeta] = useState(false);
  const [frameMode, setFrameMode] = useState<FrameMode>('full');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [phase, setPhase] = useState<LoadingPhase>('parsing');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [astySent, setAstySent] = useState(false);
  const [sdkNotice, setSdkNotice] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(archive.data, archive.metadata.modules),
    [archive.data, archive.metadata.modules],
  );
  const security = useMemo(() => inspectArchiveSecurity(archive), [archive]);

  // Smooth staged sandbox boot sequence whenever archive changes or user restarts
  useEffect(() => {
    setPhase('parsing');
    setIframeLoaded(false);
    setAstySent(false);

    const t1 = window.setTimeout(() => {
      setPhase('verifying');
    }, 260);
    const t2 = window.setTimeout(() => {
      setPhase('ready');
    }, 680);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [archive, reloadKey]);

  // Track native fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Keep native cursor hidden inside the sandboxed frame when the OS custom cursor is active
  useEffect(() => {
    if (!iframeLoaded) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'ASTERISK_CURSOR_CONFIG', enabled: Boolean(customCursor) }, '*');
  }, [customCursor, iframeLoaded]);

  // Bridge AsterSDK memory persistence and app notifications strictly from the active sandboxed iframe
  useEffect(() => {
    const storageKey = `asterisk:aster-mem:${archive.metadata.id}`;

    const handleSdkMessage = (event: MessageEvent) => {
      const iframe = iframeRef.current;
      if (!iframe || event.source !== iframe.contentWindow) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;

      if (data.type === 'ASTERISK_APP_NOTIFY' && typeof data.message === 'string') {
        const msg = data.message.trim().slice(0, 140);
        if (!msg) return;
        if (onNotify) {
          onNotify(`${archive.metadata.title}: ${msg}`);
        } else {
          setSdkNotice(msg);
          window.setTimeout(() => setSdkNotice((cur) => (cur === msg ? null : cur)), 2800);
        }
        return;
      }

      if (data.type === 'ASTERISK_SAVE_FILE') {
        if (!isSafeDownloadDataUrl(data.dataUrl)) return;
        const filename = sanitizeDownloadFilename(data.filename, 'png');
        onSaveFile?.({ name: filename, dataUrl: data.dataUrl });
        return;
      }

      if (data.type === 'ASTERISK_APP_DOWNLOAD') {
        if (!isSafeDownloadDataUrl(data.dataUrl)) return;
        const filename = sanitizeDownloadFilename(data.filename, 'png');
        const link = document.createElement('a');
        link.href = data.dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        soundEngine.playSelect();
        if (archive.metadata.id !== 'asty-photo-booth' || filename.includes('roll')) {
          onSaveFile?.({ name: filename, dataUrl: data.dataUrl });
        }
        return;
      }

      try {
        if (data.type === 'ASTERISK_MEMORY_SET' && typeof data.key === 'string') {
          const raw = window.localStorage.getItem(storageKey);
          const entries = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          entries[data.key] = data.value;
          const serialized = JSON.stringify(entries);
          if (serialized.length <= 1_572_864) {
            window.localStorage.setItem(storageKey, serialized);
          }
        } else if (data.type === 'ASTERISK_MEMORY_REMOVE' && typeof data.key === 'string') {
          const raw = window.localStorage.getItem(storageKey);
          if (raw) {
            const entries = JSON.parse(raw) as Record<string, unknown>;
            delete entries[data.key];
            window.localStorage.setItem(storageKey, JSON.stringify(entries));
          }
        } else if (data.type === 'ASTERISK_MEMORY_CLEAR') {
          window.localStorage.removeItem(storageKey);
        }
      } catch {
        // Ignore storage quota / restricted storage errors cleanly
      }
    };

    window.addEventListener('message', handleSdkMessage);
    return () => window.removeEventListener('message', handleSdkMessage);
  }, [archive.metadata.id, archive.metadata.title, onNotify, onSaveFile]);

  // Translate sandboxed iframe pointer coordinates into parent viewport coordinates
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

  const showLoader = phase !== 'ready' || !iframeLoaded;
  const loaderLabel =
    phase === 'parsing'
      ? 'Parsing .ast archive'
      : phase === 'verifying'
        ? 'Reading .amd metadata'
        : 'Verifying checksum & CSP sandbox';

  const handleDownload = () => {
    soundEngine.playSelect();
    const blob = new Blob([serializeAsterArchive(archive)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archive.metadata.id}.ast`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendAsty = () => {
    if (!asty || !iframeRef.current?.contentWindow) return;
    soundEngine.playInstall();
    // Safe read-only handoff: iframe remains strictly sandbox="allow-scripts" (no same-origin access)
    iframeRef.current.contentWindow.postMessage(
      {
        type: 'ASTERISK_ASTY_IMPORT',
        asty: { ...asty },
      },
      '*',
    );
    setAstySent(true);
    window.setTimeout(() => setAstySent(false), 2200);
  };

  const handleToggleFullscreen = async () => {
    soundEngine.playPop();
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside nested preview iframes; fail gracefully
      setIsFullscreen((prev) => !prev);
    }
  };

  const frameWidthStyle =
    frameMode === 'desktop'
      ? 'max-w-[1024px] w-full my-4 rounded-2xl shadow-2xl border'
      : frameMode === 'handheld'
        ? 'max-w-[420px] w-full my-4 rounded-[28px] shadow-2xl border'
        : 'w-full h-full';

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <header
        className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-6`}
        style={{ borderBottom: `1px solid ${theme.surfaceBorder}` }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: archive.metadata.accent, color: '#fff' }}
          >
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-base font-bold">{archive.metadata.title}</div>
            <div className="truncate text-[11px]" style={{ color: theme.inkMuted }}>
              Sandboxed .ast · v{archive.metadata.version} · {archive.metadata.author} · {security.payloadSizeLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Viewport frame switcher */}
          <div
            className="hidden md:flex items-center gap-0.5 rounded-xl p-0.5"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            role="group"
            aria-label="Sandbox frame viewport"
          >
            {(
              [
                { id: 'full', label: 'Full', icon: Square },
                { id: 'desktop', label: 'Desktop 1024px', icon: Monitor },
                { id: 'handheld', label: 'Handheld 420px', icon: Smartphone },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = frameMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setFrameMode(mode.id);
                  }}
                  aria-label={`Set frame to ${mode.label}`}
                  aria-pressed={active}
                  className="flex items-center justify-center rounded-lg px-2 py-1.5 transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? theme.activeChipBg : 'transparent',
                    color: active ? theme.activeChipInk : theme.inkMuted,
                  }}
                  title={mode.label}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          {asty && (
            <button
              type="button"
              onClick={handleSendAsty}
              aria-label="Send Asty avatar to sandboxed app"
              className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0`}
            >
              {astySent ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{astySent ? 'Asty Sent' : 'Send Asty'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setShowMeta((s) => !s);
            }}
            aria-label="Inspect .amd metadata"
            aria-expanded={showMeta}
            className={`${showMeta ? 'btn-3d btn-3d-dark' : theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0`}
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.amd Info</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download .ast archive"
            className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0`}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.ast</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} hidden sm:flex rounded-xl p-2 shrink-0`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setReloadKey((k) => k + 1);
            }}
            aria-label="Restart sandboxed app"
            className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} rounded-xl p-2 shrink-0`}
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playBack();
              onClose();
            }}
            className="btn-3d btn-3d-accent flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>
      </header>

      <div
        className="relative flex flex-1 items-stretch justify-center overflow-hidden"
        style={{ backgroundColor: frameMode === 'full' ? theme.bg : 'rgba(20, 22, 25, 0.08)' }}
      >
        <div
          className={`relative flex overflow-hidden transition-all duration-300 ${frameWidthStyle}`}
          style={{
            borderColor: frameMode === 'full' ? 'transparent' : theme.surfaceBorder,
            backgroundColor: '#FFFFFF',
          }}
        >
          <iframe
            ref={iframeRef}
            key={reloadKey}
            title={archive.metadata.title}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            srcDoc={srcDoc}
            onLoad={() => {
              setIframeLoaded(true);
              const win = iframeRef.current?.contentWindow;
              if (win) {
                win.postMessage({ type: 'ASTERISK_APP_META', metadata: archive.metadata }, '*');
                try {
                  const raw = window.localStorage.getItem(`asterisk:aster-mem:${archive.metadata.id}`);
                  if (raw) {
                    const entries = JSON.parse(raw) as Record<string, unknown>;
                    if (entries && typeof entries === 'object') {
                      win.postMessage({ type: 'ASTERISK_MEMORY_INIT', entries }, '*');
                    }
                  }
                } catch {
                  // ignore storage errors
                }
                if (asty) {
                  win.postMessage({ type: 'ASTERISK_ASTY_IMPORT', asty: { ...asty } }, '*');
                }
                win.postMessage(
                  {
                    type: 'ASTERISK_THEME_SYNC',
                    theme: {
                      bg: theme.bg,
                      surfaceElevated: theme.surfaceElevated,
                      ink: theme.ink,
                      inkMuted: theme.inkMuted,
                      accent: theme.accent,
                      secondary: theme.secondary,
                    },
                  },
                  '*',
                );
              }
            }}
            className={`h-full w-full border-0 transition-opacity duration-500 ${
              showLoader ? 'opacity-0' : 'opacity-100'
            }`}
            style={{ backgroundColor: theme.bg }}
          />

          {/* Smooth staged loading overlay */}
          <div
            aria-hidden={!showLoader}
            className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 px-6 text-center transition-opacity duration-500 ${
              showLoader ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
            style={{ backgroundColor: theme.surfaceElevated, color: theme.ink }}
          >
            <div
              className="flex h-20 w-20 items-center justify-center rounded-[26px] shadow-md"
              style={{ backgroundColor: archive.metadata.accent, color: '#FFFFFF' }}
            >
              <svg
                viewBox="0 0 64 64"
                className="h-11 w-11 animate-os-spin-slow"
                fill="none"
                aria-hidden="true"
              >
                <g stroke="currentColor" strokeWidth="7" strokeLinecap="round">
                  <line x1="32" y1="10" x2="32" y2="54" />
                  <line x1="13" y1="21" x2="51" y2="43" />
                  <line x1="13" y1="43" x2="51" y2="21" />
                </g>
              </svg>
            </div>

            <div className="space-y-1">
              <div className="font-display text-xl font-extrabold tracking-tight">
                {archive.metadata.title}
              </div>
              <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
                {loaderLabel} · v{archive.metadata.version}
              </div>
            </div>

            <div
              className="h-2 w-60 max-w-full overflow-hidden rounded-full"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <div
                className="h-full rounded-full animate-os-progress"
                style={{ backgroundColor: archive.metadata.accent }}
              />
            </div>

            <div className="text-[11px] font-medium" style={{ color: theme.inkMuted }}>
              Isolated frame · {security.isolationFlags} · Outbound network blocked
            </div>
          </div>
        </div>

        {showMeta && (
          <aside
            aria-label="AsterMetadata and Security Inspector"
            className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} absolute right-0 top-0 bottom-0 z-20 w-full max-w-sm overflow-auto p-5 animate-os-enter`}
            style={{
              borderLeft: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-lg font-bold">AsterMetadata (.amd)</div>
                <div className="text-xs" style={{ color: theme.inkMuted }}>
                  Security &amp; archive inspector
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMeta(false)}
                aria-label="Close inspector"
                className="rounded-lg p-1.5"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Structured metadata summary */}
            <dl
              className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl p-3.5 text-xs"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  ID
                </dt>
                <dd className="font-mono-code truncate font-semibold">{archive.metadata.id}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  Category
                </dt>
                <dd className="capitalize font-semibold">{archive.metadata.category}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  Version
                </dt>
                <dd className="font-semibold">v{archive.metadata.version}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  Payload Size
                </dt>
                <dd className="font-semibold tabular-nums">{security.payloadSizeLabel}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  Author
                </dt>
                <dd className="font-semibold">{archive.metadata.author}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: theme.inkMuted }}>
                  Checksum Integrity
                </dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-mono-code font-semibold">
                  {security.checksumValid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#4F8A10]" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#C94312]" />
                  )}
                  <span className="truncate">{archive.checksum}</span>
                  <span className="font-sans text-[11px]" style={{ color: theme.inkMuted }}>
                    {security.checksumValid ? 'Valid' : 'Mismatch'}
                  </span>
                </dd>
              </div>
            </dl>

            {/* Sandbox & CSP Report */}
            <div
              className="mt-3 space-y-2 rounded-2xl p-3.5 text-xs"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <div className="font-semibold">
                Sandbox Policy · <span className="font-mono-code">{security.isolationFlags}</span>
              </div>
              {security.hasExternalUrls && (
                <div className="flex items-start gap-1.5 rounded-xl p-2 text-[11px] font-medium" style={{ backgroundColor: 'rgba(244,208,63,0.22)' }}>
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {security.externalUrlCount} external URL{security.externalUrlCount === 1 ? '' : 's'} detected and blocked by CSP.
                  </span>
                </div>
              )}
              <div className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                Blocked by isolation frame:
              </div>
              <ul className="space-y-1 text-[11px]" style={{ color: theme.inkMuted }}>
                {security.cspBlockedFeatures.map((feat) => (
                  <li key={feat} className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3 w-3 shrink-0" style={{ color: theme.accent }} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-xs font-semibold" style={{ color: theme.inkMuted }}>
                Raw AsterMetadata (.amd)
              </div>
              <pre
                className="font-mono-code overflow-auto rounded-2xl p-3.5 text-xs leading-relaxed"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
              >
                {archive.amdRaw}
              </pre>
            </div>
          </aside>
        )}
      {sdkNotice && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-2xl px-4 py-2 text-xs font-bold shadow-xl animate-os-enter"
          style={{
            backgroundColor: theme.consoleBg,
            color: theme.consoleInk,
            border: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          {sdkNotice}
        </div>
      )}
      </div>
    </div>
  );
}
