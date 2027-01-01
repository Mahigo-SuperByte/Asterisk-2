import { useState } from 'react';
import { Download, Info, RotateCw, ShieldCheck, X } from 'lucide-react';
import type { AsterArchive } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import { buildSandboxedSrcDoc, serializeAsterArchive } from '../utils/asterFormat';
import { soundEngine } from '../audio/soundEngine';

interface SandboxedAsterAppProps {
  archive: AsterArchive;
  theme: ThemePalette;
  onClose: () => void;
}

export function SandboxedAsterApp({ archive, theme, onClose }: SandboxedAsterAppProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [showMeta, setShowMeta] = useState(false);

  const srcDoc = buildSandboxedSrcDoc(archive.data);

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

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <header
        className="flex items-center justify-between gap-4 px-4 py-3 md:px-6"
        style={{ backgroundColor: theme.surfaceElevated, borderBottom: `1px solid ${theme.surfaceBorder}` }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: archive.metadata.accent, color: '#fff' }}>
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-base font-bold">{archive.metadata.title}</div>
            <div className="truncate text-[11px]" style={{ color: theme.inkMuted }}>
              Sandboxed .ast · v{archive.metadata.version} · {archive.metadata.author}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setShowMeta((s) => !s);
            }}
            aria-label="Inspect .amd metadata"
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
            style={{ backgroundColor: showMeta ? theme.ink : theme.bg, color: showMeta ? theme.secondary : theme.ink }}
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.amd Info</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download .ast archive"
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.ast</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setReloadKey((k) => k + 1);
            }}
            aria-label="Restart sandboxed app"
            className="rounded-xl p-2"
            style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playBack();
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
            style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>
      </header>

      <div className="relative flex flex-1 overflow-hidden">
        <iframe
          key={reloadKey}
          title={archive.metadata.title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          className="h-full w-full border-0 bg-white"
        />

        {showMeta && (
          <aside
            className="absolute right-0 top-0 bottom-0 w-full max-w-sm overflow-auto p-5 shadow-2xl"
            style={{
              backgroundColor: theme.surfaceElevated,
              borderLeft: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            <div className="font-display text-lg font-bold">AsterMetadata (.amd)</div>
            <div className="mt-1 text-xs" style={{ color: theme.inkMuted }}>
              Checksum: <span className="font-mono-code">{archive.checksum}</span>
            </div>
            <div className="mt-2 text-xs" style={{ color: theme.inkMuted }}>
              Sandbox flags: <span className="font-mono-code">allow-scripts</span> (network &amp; parent DOM isolated)
            </div>
            <pre
              className="font-mono-code mt-4 overflow-auto rounded-2xl p-3.5 text-xs leading-relaxed"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              {archive.amdRaw}
            </pre>
          </aside>
        )}
      </div>
    </div>
  );
}
