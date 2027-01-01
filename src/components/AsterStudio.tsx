import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AsterArchive, AsterCategory } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import { SAMPLE_ASTER_TEMPLATE } from '../data/eshopCatalog';
import {
  ASTER_TEMPLATES,
  TEMPLATE_FAMILY_META,
  type AsterTemplate,
  type TemplateFamily,
} from '../data/asterTemplates';
import {
  ASTER_MODULES,
  ASTER_SDK_DOCS,
  ASTER_SDK_DTS,
  buildSdkStarterHtml,
  type AsterModuleId,
} from '../utils/asterModules';
import {
  createAsterArchive,
  inspectArchiveSecurity,
  parseAmd,
  parseAsterArchive,
  serializeAmd,
  serializeAsterArchive,
} from '../utils/asterFormat';
import { isExternalFileDrag } from '../utils/fileDrop';
import { soundEngine } from '../audio/soundEngine';

interface AsterStudioProps {
  theme: ThemePalette;
  installedAsters: AsterArchive[];
  onInstallAster: (archive: AsterArchive) => void;
  onUninstallAster: (asterId: string) => void;
  onLaunchAster: (archive: AsterArchive) => void;
  onClose: () => void;
}

const TEMPLATES_PER_PAGE = 24;

export function AsterStudio({
  theme,
  installedAsters,
  onInstallAster,
  onUninstallAster,
  onLaunchAster,
  onClose,
}: AsterStudioProps) {
  const [tab, setTab] = useState<'templates' | 'sdk' | 'builder' | 'import' | 'installed'>('templates');
  const [activePreview, setActivePreview] = useState<AsterArchive>(SAMPLE_ASTER_TEMPLATE);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Templates (500) filter & pagination state
  const [tplQuery, setTplQuery] = useState('');
  const [tplFamily, setTplFamily] = useState<TemplateFamily | 'all'>('all');
  const [tplModule, setTplModule] = useState<AsterModuleId | 'all'>('all');
  const [tplPage, setTplPage] = useState(0);

  // Builder state
  const [amdText, setAmdText] = useState(SAMPLE_ASTER_TEMPLATE.amdRaw);
  const [htmlText, setHtmlText] = useState(SAMPLE_ASTER_TEMPLATE.data);
  const [enabledModules, setEnabledModules] = useState<AsterModuleId[]>(['asty-render', 'audio-synth']);

  const astInputRef = useRef<HTMLInputElement>(null);
  const previewSecurity = useMemo(() => inspectArchiveSecurity(activePreview), [activePreview]);

  const isDark = theme.isDark;
  const glassCardClass = isDark ? 'liquid-glass-dark' : 'liquid-glass';
  const glassBtnClass = isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass';

  const filteredTemplates = useMemo(() => {
    const q = tplQuery.trim().toLowerCase();
    return ASTER_TEMPLATES.filter((t) => {
      if (tplFamily !== 'all' && t.family !== tplFamily) return false;
      if (tplModule !== 'all' && !t.modules.includes(tplModule)) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q)) ||
        t.modules.some((m) => m.includes(q))
      );
    });
  }, [tplQuery, tplFamily, tplModule]);

  const totalTplPages = Math.max(1, Math.ceil(filteredTemplates.length / TEMPLATES_PER_PAGE));
  const safeTplPage = Math.min(tplPage, totalTplPages - 1);
  const visibleTemplates = useMemo(() => {
    const start = safeTplPage * TEMPLATES_PER_PAGE;
    return filteredTemplates.slice(start, start + TEMPLATES_PER_PAGE);
  }, [filteredTemplates, safeTplPage]);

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

  const openTemplateInBuilder = (tpl: AsterTemplate) => {
    soundEngine.playSelect();
    const archive = tpl.buildArchive();
    setActivePreview(archive);
    setAmdText(archive.amdRaw);
    setHtmlText(archive.data);
    setEnabledModules([...tpl.modules]);
    setWarnings([]);
    setTab('builder');
    setStatusMsg(`Loaded template "${tpl.title}" into Package Builder.`);
  };

  const toggleModuleInBuilder = (modId: AsterModuleId) => {
    soundEngine.playPop();
    const next = enabledModules.includes(modId)
      ? enabledModules.filter((m) => m !== modId)
      : [...enabledModules, modId];
    setEnabledModules(next);

    // Sync @modules line in .amd editor immediately
    const parsed = parseAmd(amdText);
    const updatedMeta = { ...parsed.metadata, modules: next };
    setAmdText(serializeAmd(updatedMeta));
  };

  const insertModuleSnippet = (modId: AsterModuleId) => {
    const mod = ASTER_MODULES.find((m) => m.id === modId);
    if (!mod) return;
    soundEngine.playSelect();
    if (!enabledModules.includes(modId)) {
      const next = [...enabledModules, modId];
      setEnabledModules(next);
      const parsed = parseAmd(amdText);
      setAmdText(serializeAmd({ ...parsed.metadata, modules: next }));
    }
    if (/<\/body>/i.test(htmlText)) {
      setHtmlText((prev) => prev.replace(/<\/body>/i, `${mod.snippet}\n</body>`));
    } else {
      setHtmlText((prev) => `${prev}\n${mod.snippet}\n`);
    }
    setStatusMsg(`Inserted "${mod.name}" module snippet into HTML payload.`);
  };

  const processImportedFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setWarnings([]);

    try {
      const amdFile = files.find((f) => f.name.toLowerCase().endsWith('.amd'));
      const htmlFile = files.find((f) => {
        const lower = f.name.toLowerCase();
        return lower.endsWith('.html') || lower.endsWith('.htm');
      });

      if (amdFile && htmlFile) {
        const [rawAmd, rawHtml] = await Promise.all([amdFile.text(), htmlFile.text()]);
        const parsedAmd = parseAmd(rawAmd);
        const archive = createAsterArchive({
          metadata: parsedAmd.metadata,
          html: rawHtml,
          source: 'import',
        });
        setActivePreview(archive);
        setAmdText(archive.amdRaw);
        setHtmlText(archive.data);
        setWarnings(parsedAmd.warnings);
        soundEngine.playInstall();
        setStatusMsg(`Paired ${amdFile.name} + ${htmlFile.name} as "${archive.metadata.title}".`);
        return;
      }

      const file = files[0];
      const lowerName = file.name.toLowerCase();
      const text = await file.text();

      if (lowerName.endsWith('.amd')) {
        const parsedAmd = parseAmd(text);
        const archive = createAsterArchive({
          metadata: parsedAmd.metadata,
          html: htmlText,
          source: 'import',
        });
        setActivePreview(archive);
        setAmdText(archive.amdRaw);
        setWarnings([
          ...parsedAmd.warnings,
          'Loaded .amd metadata only; drop an .html file to replace the app payload.',
        ]);
        soundEngine.playInstall();
        setStatusMsg(`Applied metadata from ${file.name}.`);
      } else if (lowerName.endsWith('.html') || lowerName.endsWith('.htm')) {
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
            modules: ['asty-render'],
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
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processImportedFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      setTab('import');
      await processImportedFiles(e.dataTransfer.files);
    }
  };

  const buildSdkStarterArchive = (): AsterArchive =>
    createAsterArchive({
      metadata: {
        id: 'aster-sdk-starter',
        title: 'Aster SDK Starter',
        version: '1.0.0',
        author: 'Asterisk Star Studio',
        category: 'app',
        accent: '#FF6B1A',
        icon: 'sparkles',
        permissions: ['sandbox-scripts'],
        modules: ['asty-render', 'audio-synth', 'local-memory', 'motion-fx', 'theme-sync'],
        description: 'Official AsterSDK v1.0.0 starter demonstrating persisted memory, notifications, Asty rendering, and audio synth.',
      },
      html: buildSdkStarterHtml(),
      source: 'studio',
    });

  const handleDownloadSdkTypes = () => {
    soundEngine.playSelect();
    const blob = new Blob([ASTER_SDK_DTS], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aster-sdk.d.ts';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Downloaded aster-sdk.d.ts TypeScript declarations.');
  };

  const handleBuildArchive = (): AsterArchive => {
    const parsedAmd = parseAmd(amdText);
    setWarnings(parsedAmd.warnings);
    const built = createAsterArchive({
      metadata: {
        ...parsedAmd.metadata,
        modules: enabledModules.length ? enabledModules : parsedAmd.metadata.modules,
      },
      html: htmlText,
      source: 'studio',
    });
    setActivePreview(built);
    return built;
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex min-h-screen w-full flex-col overflow-hidden p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      {/* Soft citrus ambient glow for Liquid Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-20 right-10 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: theme.accent }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 -left-20 h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: theme.secondary }}
      />

      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6 backdrop-blur-sm">
          <div
            className={`${glassCardClass} rounded-[32px] px-8 py-7 text-center shadow-2xl`}
            style={{ border: `2px dashed ${theme.accent}` }}
          >
            <Upload className="mx-auto mb-3 h-10 w-10" style={{ color: theme.accent }} />
            <div className="font-display text-2xl font-extrabold">Drop .ast, .amd, or .html into Aster Studio</div>
            <p className="mt-1 text-sm" style={{ color: theme.inkMuted }}>
              Release to parse and inspect inside Aster Studio
            </p>
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 animate-os-enter">
        <header className={`${glassCardClass} flex flex-wrap items-center justify-between gap-4 rounded-[28px] px-5 py-4 md:px-6`}>
          <div>
            <div className="text-xs font-bold" style={{ color: theme.accent }}>
              Aster Archive Format · ASTER-AST/1.0 · 500 Templates &amp; Modules
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              Aster Studio &amp; Sandbox Importer
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playBack();
              onClose();
            }}
            className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap shrink-0`}
          >
            <X className="h-4 w-4" />
            Home Menu
          </button>
        </header>

        <div className={`${glassCardClass} flex flex-wrap gap-1.5 rounded-2xl p-1.5 sm:flex-nowrap`}>
          {(
            [
              { id: 'templates', label: 'Templates (500)' },
              { id: 'sdk', label: 'Aster App SDK' },
              { id: 'builder', label: 'Builder & Modules' },
              { id: 'import', label: 'Import .ast / .html' },
              { id: 'installed', label: `Installed (${installedAsters.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setTab(t.id);
              }}
              className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap transition-all sm:text-sm ${
                tab === t.id ? 'btn-3d btn-3d-dark' : ''
              }`}
              style={{
                color: tab === t.id ? undefined : theme.inkMuted,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: 'rgba(159,211,60,0.22)', color: theme.ink }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: 'rgba(232,74,27,0.16)', color: '#B42A00' }}>
            {errorMsg}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="rounded-2xl px-4 py-2.5 text-xs font-medium" style={{ backgroundColor: 'rgba(244,208,63,0.24)', color: theme.ink }}>
            {warnings.join(' · ')}
          </div>
        )}

        {/* TAB 1: 500 RUNNABLE TEMPLATES */}
        {tab === 'templates' && (
          <div className="flex flex-col gap-5">
            <div className={`${glassCardClass} flex flex-col gap-3 rounded-[28px] p-4 md:p-5`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: theme.inkMuted }} />
                  <input
                    type="search"
                    aria-label="Search 500 Aster templates"
                    value={tplQuery}
                    onChange={(e) => {
                      setTplQuery(e.target.value);
                      setTplPage(0);
                    }}
                    placeholder="Search 500 templates (e.g. Asty, Synth, Timer, Dice, Citrus)..."
                    className="w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.78)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>
                <select
                  aria-label="Filter templates by module"
                  value={tplModule}
                  onChange={(e) => {
                    setTplModule(e.target.value as AsterModuleId | 'all');
                    setTplPage(0);
                  }}
                  className="rounded-2xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.78)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <option value="all">All Modules</option>
                  {ASTER_MODULES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_FAMILY_META.map((fam) => {
                    const active = tplFamily === fam.id;
                    return (
                      <button
                        key={fam.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          setTplFamily(fam.id);
                          setTplPage(0);
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                          active ? 'btn-3d btn-3d-accent' : glassBtnClass
                        }`}
                      >
                        {fam.label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs font-semibold tabular-nums" style={{ color: theme.inkMuted }}>
                  {filteredTemplates.length} templates · Page {safeTplPage + 1} of {totalTplPages}
                </div>
              </div>
            </div>

            {visibleTemplates.length === 0 ? (
              <div className={`${glassCardClass} rounded-[28px] p-12 text-center`}>
                <div className="font-display text-lg font-bold">No matching templates</div>
                <p className="mt-1 text-sm" style={{ color: theme.inkMuted }}>
                  Try clearing your search query or switching the module filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTemplates.map((tpl) => {
                  const hasAsty = tpl.modules.includes('asty-render');
                  return (
                    <article
                      key={tpl.id}
                      className={`${glassCardClass} flex flex-col justify-between gap-3 rounded-[26px] p-5`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                            style={{ backgroundColor: tpl.accent }}
                          >
                            {hasAsty ? <Sparkles className="h-4 w-4" /> : <Boxes className="h-4 w-4" />}
                          </div>
                          <span className="text-[11px] font-semibold" style={{ color: theme.inkMuted }}>
                            {tpl.family} · {tpl.modules.map((m) => ASTER_MODULES.find((x) => x.id === m)?.shortLabel || m).slice(0, 2).join(', ')}
                          </span>
                        </div>
                        <h3 className="font-display mt-3 text-base font-extrabold leading-snug">
                          {tpl.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: theme.inkMuted }}>
                          {tpl.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playLaunch();
                            onLaunchAster(tpl.buildArchive());
                          }}
                          className="btn-3d btn-3d-dark flex flex-1 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Run
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const arc = tpl.buildArchive();
                            soundEngine.playInstall();
                            onInstallAster(arc);
                            setStatusMsg(`Installed "${tpl.title}" onto Home Menu!`);
                          }}
                          className="btn-3d btn-3d-accent flex flex-1 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Install
                        </button>
                        <button
                          type="button"
                          onClick={() => openTemplateInBuilder(tpl)}
                          aria-label={`Customize ${tpl.title} in builder`}
                          className={`${glassBtnClass} rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadAst(tpl.buildArchive())}
                          aria-label={`Download ${tpl.title} as .ast`}
                          className={`${glassBtnClass} rounded-xl p-2`}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination bar */}
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                disabled={safeTplPage === 0}
                onClick={() => {
                  soundEngine.playPop();
                  setTplPage((p) => Math.max(0, p - 1));
                }}
                className={`${glassBtnClass} flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-35`}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-xs font-bold tabular-nums" style={{ color: theme.inkMuted }}>
                Page {safeTplPage + 1} / {totalTplPages}
              </span>
              <button
                type="button"
                disabled={safeTplPage >= totalTplPages - 1}
                onClick={() => {
                  soundEngine.playPop();
                  setTplPage((p) => Math.min(totalTplPages - 1, p + 1));
                }}
                className={`${glassBtnClass} flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-35`}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: ASTER APP SDK */}
        {tab === 'sdk' && (
          <div className="flex flex-col gap-5">
            <div className={`${glassCardClass} flex flex-col justify-between gap-4 rounded-[28px] p-6 md:flex-row md:items-center`}>
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                  <Code2 className="h-4 w-4" />
                  AsterSDK v1.0.0 · Codename: Star
                </div>
                <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tight">
                  Official Aster App SDK
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: theme.inkMuted }}>
                  Every sandboxed <span className="font-mono-code font-semibold">.ast</span> app receives{' '}
                  <span className="font-mono-code font-semibold">window.AsterSDK</span> (also aliased as{' '}
                  <span className="font-mono-code font-semibold">window.AsteriskModules</span>) with live Asty rendering,
                  host-persisted sandbox memory, OS toast notifications, theme sync, Web Audio synth, and Canvas 2D helpers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadSdkTypes}
                  className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold whitespace-nowrap`}
                >
                  <Download className="h-4 w-4" />
                  Download aster-sdk.d.ts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const starter = buildSdkStarterArchive();
                    soundEngine.playLaunch();
                    onLaunchAster(starter);
                  }}
                  className="btn-3d btn-3d-dark flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  Test SDK Starter in Sandbox
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const starter = buildSdkStarterArchive();
                    soundEngine.playSelect();
                    setActivePreview(starter);
                    setAmdText(starter.amdRaw);
                    setHtmlText(starter.data);
                    setEnabledModules(['asty-render', 'audio-synth', 'local-memory', 'motion-fx', 'theme-sync']);
                    setTab('builder');
                    setStatusMsg('Loaded AsterSDK v1.0.0 Starter into Builder.');
                  }}
                  className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  Open Starter in Builder
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ASTER_SDK_DOCS.map((doc) => (
                <article
                  key={doc.namespace}
                  className={`${glassCardClass} flex flex-col justify-between gap-3 rounded-[26px] p-5`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-bold" style={{ color: theme.accent }}>
                        {doc.namespace}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPop();
                          if (navigator.clipboard?.writeText) {
                            void navigator.clipboard.writeText(doc.example);
                            setStatusMsg(`Copied ${doc.namespace} example to clipboard.`);
                          }
                        }}
                        className={`${glassBtnClass} flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold`}
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                    </div>
                    <h3 className="font-display mt-1 text-lg font-extrabold">{doc.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.inkMuted }}>
                      {doc.summary}
                    </p>
                    <ul className="mt-3 space-y-1 text-xs font-medium">
                      {doc.methods.map((m) => (
                        <li key={m} className="font-mono-code truncate" style={{ color: theme.ink }}>
                          • {m}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <pre
                    className="font-mono-code overflow-x-auto rounded-2xl p-3.5 text-[11px] leading-relaxed"
                    style={{
                      backgroundColor: isDark ? 'rgba(0,0,0,0.34)' : 'rgba(255,255,255,0.78)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  >
                    {doc.example}
                  </pre>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: IMPORT .AST / .HTML */}
        {tab === 'import' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`${glassCardClass} flex flex-col items-center justify-center gap-4 rounded-[30px] p-8 text-center transition-all lg:col-span-5`}
              style={{
                border: isDragging
                  ? `2px dashed ${theme.accent}`
                  : `2px dashed ${theme.surfaceBorder}`,
              }}
            >
              <ShieldCheck className="h-12 w-12" style={{ color: theme.accent }} />
              <h2 className="font-display text-xl font-bold">
                {isDragging ? 'Drop archive files to parse' : 'Load or Drop an Aster Archive'}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: theme.inkMuted }}>
                Drag &amp; drop a <span className="font-mono-code font-semibold">.ast</span> archive, standalone <span className="font-mono-code font-semibold">.html</span>, or paired <span className="font-mono-code font-semibold">.amd + .html</span> files. Everything runs inside an isolated sandbox.
              </p>
              <button
                type="button"
                onClick={() => astInputRef.current?.click()}
                className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Choose .ast, .amd, or .html
              </button>
              <input
                ref={astInputRef}
                type="file"
                multiple
                accept=".ast,.json,.amd,.html,.htm"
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
                  setWarnings([]);
                  setStatusMsg('Loaded sample Citrus Greeting template.');
                }}
                className="text-xs font-semibold underline"
                style={{ color: theme.inkMuted }}
              >
                Load sample Aster template
              </button>
            </div>

            <div className={`${glassCardClass} flex flex-col justify-between gap-5 rounded-[30px] p-8 lg:col-span-7`}>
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

                <div
                  className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <span className="flex items-center gap-1.5 font-semibold">
                    {previewSecurity.checksumValid ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#4F8A10]" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#C94312]" />
                    )}
                    Checksum {previewSecurity.checksumValid ? 'valid' : 'mismatch'}
                  </span>
                  <span style={{ color: theme.inkMuted }}>Size {previewSecurity.payloadSizeLabel}</span>
                  <span style={{ color: theme.inkMuted }}>
                    Sandbox <span className="font-mono-code">{previewSecurity.isolationFlags}</span>
                  </span>
                  <span style={{ color: previewSecurity.hasExternalUrls ? '#B42A00' : theme.inkMuted }}>
                    {previewSecurity.hasExternalUrls
                      ? `${previewSecurity.externalUrlCount} external URL${previewSecurity.externalUrlCount === 1 ? '' : 's'} blocked`
                      : 'No external URLs'}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 text-xs font-semibold" style={{ color: theme.inkMuted }}>
                    Parsed AsterMetadata (.amd)
                  </div>
                  <pre
                    className="font-mono-code max-h-40 overflow-auto rounded-2xl p-4 text-xs leading-relaxed"
                    style={{
                      backgroundColor: isDark ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.72)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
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
                  className="btn-3d btn-3d-dark flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap"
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
                  className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Install to Home Menu
                </button>
                <button
                  type="button"
                  onClick={() => downloadAst(activePreview)}
                  className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap`}
                >
                  <Download className="h-4 w-4" />
                  Download .ast
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PACKAGE BUILDER + MODULES */}
        {tab === 'builder' && (
          <div className="flex flex-col gap-5">
            {/* Modules Selector */}
            <div className={`${glassCardClass} rounded-[28px] p-5`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold">Aster Modules SDK</h2>
                  <p className="text-xs" style={{ color: theme.inkMuted }}>
                    Toggle modules to declare in <span className="font-mono-code">.amd</span>, then insert ready-to-use snippets into your app HTML.
                  </p>
                </div>
                <span className="text-xs font-semibold" style={{ color: theme.accent }}>
                  {enabledModules.length} enabled
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ASTER_MODULES.map((mod) => {
                  const enabled = enabledModules.includes(mod.id);
                  return (
                    <div
                      key={mod.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl p-3.5"
                      style={{
                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)',
                        border: enabled ? `1.5px solid ${theme.accent}` : `1px solid ${theme.surfaceBorder}`,
                      }}
                    >
                      <div>
                        <label className="flex cursor-pointer items-center justify-between gap-2">
                          <span className="text-xs font-extrabold">{mod.name}</span>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => toggleModuleInBuilder(mod.id)}
                            className="accent-[#FF6B1A]"
                          />
                        </label>
                        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: theme.inkMuted }}>
                          {mod.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => insertModuleSnippet(mod.id)}
                        className={`${glassBtnClass} self-start rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap`}
                      >
                        + Insert Snippet
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label htmlFor="amd-editor" className="text-xs font-bold">
                  AsterMetadata (.amd)
                </label>
                <textarea
                  id="amd-editor"
                  value={amdText}
                  onChange={(e) => setAmdText(e.target.value)}
                  rows={13}
                  className="font-mono-code w-full rounded-2xl p-4 text-xs leading-relaxed outline-none"
                  style={{
                    backgroundColor: isDark ? 'rgba(0,0,0,0.34)' : 'rgba(255,255,255,0.82)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="html-editor" className="text-xs font-bold">
                  App Payload (index.html)
                </label>
                <textarea
                  id="html-editor"
                  value={htmlText}
                  onChange={(e) => setHtmlText(e.target.value)}
                  rows={13}
                  className="font-mono-code w-full rounded-2xl p-4 text-xs leading-relaxed outline-none"
                  style={{
                    backgroundColor: isDark ? 'rgba(0,0,0,0.34)' : 'rgba(255,255,255,0.82)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const built = handleBuildArchive();
                  soundEngine.playLaunch();
                  onLaunchAster(built);
                }}
                className="btn-3d btn-3d-dark flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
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
                className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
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
                className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap`}
              >
                <Download className="h-4 w-4" />
                Download .ast Archive
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: INSTALLED ASTERS */}
        {tab === 'installed' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {installedAsters.length === 0 ? (
              <div className={`${glassCardClass} col-span-full rounded-[28px] p-12 text-center`}>
                <div className="font-display text-lg font-bold">No custom Asters installed yet</div>
                <p className="mt-1.5 text-sm" style={{ color: theme.inkMuted }}>
                  Pick from 500 templates in the Templates tab, build one with Modules, or grab apps from Asterisk-eShop.
                </p>
              </div>
            ) : (
              installedAsters.map((ast) => (
                <div
                  key={ast.metadata.id}
                  className={`${glassCardClass} flex flex-col justify-between gap-4 rounded-[26px] p-5`}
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
                      className="btn-3d btn-3d-accent flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Open
                    </button>
                    <button
                      type="button"
                      aria-label={`Download ${ast.metadata.title} as .ast`}
                      onClick={() => downloadAst(ast)}
                      className={`${glassBtnClass} rounded-xl p-2`}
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
                      className={`${glassBtnClass} rounded-xl p-2`}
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
