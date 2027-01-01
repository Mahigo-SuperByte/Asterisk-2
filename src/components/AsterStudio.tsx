import { useRef, useState } from 'react';
import { Download, Play, Plus, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import type { AsterArchive, AsterCategory } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import { SAMPLE_ASTER_TEMPLATE } from '../data/eshopCatalog';
import {
  createAsterArchive,
  parseAmd,
  parseAsterArchive,
  serializeAmd,
  serializeAsterArchive,
} from '../utils/asterFormat';
import { soundEngine } from '../audio/soundEngine';

interface AsterStudioProps {
  theme: ThemePalette;
  installedAsters: AsterArchive[];
  onInstallAster: (archive: AsterArchive) => void;
  onUninstallAster: (asterId: string) => void;
  onLaunchAster: (archive: AsterArchive) => void;
  onClose: () => void;
}

export function AsterStudio({
  theme,
  installedAsters,
  onInstallAster,
  onUninstallAster,
  onLaunchAster,
  onClose,
}: AsterStudioProps) {
  const [tab, setTab] = useState<'import' | 'builder' | 'installed'>('import');
  const [activePreview, setActivePreview] = useState<AsterArchive>(SAMPLE_ASTER_TEMPLATE);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // Builder state
  const [amdText, setAmdText] = useState(SAMPLE_ASTER_TEMPLATE.amdRaw);
  const [htmlText, setHtmlText] = useState(SAMPLE_ASTER_TEMPLATE.data);

  const astInputRef = useRef<HTMLInputElement>(null);

  const downloadAst = (archive: AsterArchive) => {
    soundEngine.playSelect();
    const content = serializeAsterArchive(archive);
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archive.metadata.id}.ast`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Downloaded ${archive.metadata.id}.ast`);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.html') || file.name.toLowerCase().endsWith('.htm')) {
        const baseName = file.name.replace(/\.(html|htm)$/i, '');
        const archive = createAsterArchive({
          metadata: {
            id: baseName,
            title: baseName.slice(0, 32),
            version: '1.0.0',
            author: 'Imported HTML',
            category: 'app' as AsterCategory,
            accent: '#FF6B1A',
            icon: 'package',
            permissions: ['sandbox-scripts'],
            description: `Imported directly from ${file.name}.`,
          },
          html: text,
          source: 'import',
        });
        setActivePreview(archive);
        setAmdText(archive.amdRaw);
        setHtmlText(archive.data);
        setWarnings(['Wrapped standalone HTML into ASTER-AST/1.0 with generated .amd metadata.']);
        soundEngine.playInstall();
        setStatusMsg(`Loaded ${file.name} as an Aster preview.`);
      } else {
        const result = parseAsterArchive(text);
        if (result.error || !result.archive) {
          soundEngine.playError();
          setErrorMsg(result.error || 'Could not parse .ast file.');
          return;
        }
        setActivePreview(result.archive);
        setAmdText(result.archive.amdRaw);
        setHtmlText(result.archive.data);
        setWarnings(result.warnings);
        soundEngine.playInstall();
        setStatusMsg(`Parsed "${result.archive.metadata.title}" (${result.archive.checksum}).`);
      }
    } catch {
      soundEngine.playError();
      setErrorMsg('Failed to read file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleBuildArchive = (): AsterArchive => {
    const parsedAmd = parseAmd(amdText);
    setWarnings(parsedAmd.warnings);
    const built = createAsterArchive({
      metadata: parsedAmd.metadata,
      html: htmlText,
      source: 'studio',
    });
    setActivePreview(built);
    return built;
  };

  return (
    <div
      className="flex min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 animate-os-enter">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              Aster Archive Format · ASTER-AST/1.0
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              Aster Studio &amp; Sandbox Importer
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playBack();
              onClose();
            }}
            className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <X className="h-4 w-4" />
            Home Menu
          </button>
        </header>

        <div className="flex gap-1.5 rounded-2xl p-1" style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}>
          {(
            [
              { id: 'import', label: 'Import .ast / .html' },
              { id: 'builder', label: 'Package Builder (.amd + .html)' },
              { id: 'installed', label: `Installed Asters (${installedAsters.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setTab(t.id);
              }}
              className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: tab === t.id ? theme.ink : 'transparent',
                color: tab === t.id ? theme.secondary : theme.inkMuted,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: 'rgba(159,211,60,0.2)', color: theme.ink }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: 'rgba(232,74,27,0.14)', color: '#B42A00' }}>
            {errorMsg}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="rounded-2xl px-4 py-2.5 text-xs font-medium" style={{ backgroundColor: 'rgba(244,208,63,0.22)', color: theme.ink }}>
            {warnings.join(' · ')}
          </div>
        )}

        {tab === 'import' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div
              className="flex flex-col items-center justify-center gap-4 rounded-[30px] p-8 text-center lg:col-span-5"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <ShieldCheck className="h-12 w-12" style={{ color: theme.accent }} />
              <h2 className="font-display text-xl font-bold">Load an Aster Archive</h2>
              <p className="text-sm leading-relaxed" style={{ color: theme.inkMuted }}>
                Import a <span className="font-mono-code font-semibold">.ast</span> archive containing <span className="font-mono-code font-semibold">.amd</span> AsterMetadata and custom HTML data. Apps run inside a strict sandboxed iframe.
              </p>
              <button
                type="button"
                onClick={() => astInputRef.current?.click()}
                className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                <Upload className="h-4 w-4" />
                Choose .ast or .html File
              </button>
              <input
                ref={astInputRef}
                type="file"
                accept=".ast,.json,.html,.htm"
                onChange={handleFileImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setActivePreview(SAMPLE_ASTER_TEMPLATE);
                  setAmdText(SAMPLE_ASTER_TEMPLATE.amdRaw);
                  setHtmlText(SAMPLE_ASTER_TEMPLATE.data);
                  setStatusMsg('Loaded sample Citrus Greeting template.');
                }}
                className="text-xs font-semibold underline"
                style={{ color: theme.inkMuted }}
              >
                Load sample Aster template
              </button>
            </div>

            <div
              className="flex flex-col justify-between gap-5 rounded-[30px] p-8 lg:col-span-7"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
                      {activePreview.metadata.category} · v{activePreview.metadata.version} · {activePreview.checksum}
                    </div>
                    <h3 className="font-display text-2xl font-extrabold">{activePreview.metadata.title}</h3>
                  </div>
                  <div className="h-10 w-10 rounded-xl" style={{ backgroundColor: activePreview.metadata.accent }} />
                </div>
                <p className="mt-2 text-sm" style={{ color: theme.inkMuted }}>
                  {activePreview.metadata.description}
                </p>

                <div className="mt-4">
                  <div className="mb-1.5 text-xs font-semibold" style={{ color: theme.inkMuted }}>
                    Parsed AsterMetadata (.amd)
                  </div>
                  <pre
                    className="font-mono-code max-h-44 overflow-auto rounded-2xl p-4 text-xs leading-relaxed"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  >
                    {activePreview.amdRaw}
                  </pre>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playLaunch();
                    onLaunchAster(activePreview);
                  }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap"
                  style={{ backgroundColor: theme.ink, color: theme.secondary }}
                >
                  <Play className="h-4 w-4" />
                  Launch in Sandbox
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playInstall();
                    onInstallAster(activePreview);
                    setStatusMsg(`Installed "${activePreview.metadata.title}" onto your Home Menu!`);
                  }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap"
                  style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                >
                  <Plus className="h-4 w-4" />
                  Install to Home Menu
                </button>
                <button
                  type="button"
                  onClick={() => downloadAst(activePreview)}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
                  style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                >
                  <Download className="h-4 w-4" />
                  Download .ast
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'builder' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="amd-editor" className="text-xs font-semibold">
                AsterMetadata (.amd)
              </label>
              <textarea
                id="amd-editor"
                value={amdText}
                onChange={(e) => setAmdText(e.target.value)}
                rows={14}
                className="font-mono-code w-full rounded-2xl p-4 text-xs leading-relaxed outline-none"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="html-editor" className="text-xs font-semibold">
                App Payload (index.html)
              </label>
              <textarea
                id="html-editor"
                value={htmlText}
                onChange={(e) => setHtmlText(e.target.value)}
                rows={14}
                className="font-mono-code w-full rounded-2xl p-4 text-xs leading-relaxed outline-none"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              />
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-2">
              <button
                type="button"
                onClick={() => {
                  const built = handleBuildArchive();
                  soundEngine.playLaunch();
                  onLaunchAster(built);
                }}
                className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
                style={{ backgroundColor: theme.ink, color: theme.secondary }}
              >
                <Play className="h-4 w-4" />
                Test in Sandbox
              </button>
              <button
                type="button"
                onClick={() => {
                  const built = handleBuildArchive();
                  soundEngine.playInstall();
                  onInstallAster(built);
                  setAmdText(serializeAmd(built.metadata));
                  setStatusMsg(`Packaged & installed "${built.metadata.title}" to Home Menu!`);
                }}
                className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                <Plus className="h-4 w-4" />
                Package &amp; Install
              </button>
              <button
                type="button"
                onClick={() => {
                  const built = handleBuildArchive();
                  downloadAst(built);
                }}
                className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold whitespace-nowrap"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <Download className="h-4 w-4" />
                Download .ast Archive
              </button>
            </div>
          </div>
        )}

        {tab === 'installed' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {installedAsters.length === 0 ? (
              <div
                className="col-span-full rounded-[28px] p-12 text-center"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <div className="font-display text-lg font-bold">No custom Asters installed yet</div>
                <p className="mt-1.5 text-sm" style={{ color: theme.inkMuted }}>
                  Import a .ast file above, package one in the Builder, or grab free apps from Asterisk-eShop.
                </p>
              </div>
            ) : (
              installedAsters.map((ast) => (
                <div
                  key={ast.metadata.id}
                  className="flex flex-col justify-between gap-4 rounded-[26px] p-5"
                  style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-9 w-9 rounded-xl" style={{ backgroundColor: ast.metadata.accent }} />
                      <span className="font-mono-code text-[11px]" style={{ color: theme.inkMuted }}>
                        v{ast.metadata.version}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-lg font-bold">{ast.metadata.title}</h3>
                    <div className="text-xs" style={{ color: theme.inkMuted }}>
                      {ast.metadata.category} · {ast.metadata.author}
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed" style={{ color: theme.inkMuted }}>
                      {ast.metadata.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playLaunch();
                        onLaunchAster(ast);
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap"
                      style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Open
                    </button>
                    <button
                      type="button"
                      aria-label={`Download ${ast.metadata.title} as .ast`}
                      onClick={() => downloadAst(ast)}
                      className="rounded-xl p-2"
                      style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Uninstall ${ast.metadata.title}`}
                      onClick={() => {
                        soundEngine.playBack();
                        onUninstallAster(ast.metadata.id);
                      }}
                      className="rounded-xl p-2"
                      style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
