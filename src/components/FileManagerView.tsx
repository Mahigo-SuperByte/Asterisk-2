import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Eye,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { OsFileSourceApp, StoredOsFile } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import {
  buildStoredOsFile,
  filterAndSortOsFiles,
  formatFileBytes,
  type FileSortOrder,
  type FileSourceFilter,
} from '../utils/fileManagerStorage';
import { sanitizeDownloadFilename } from '../utils/photoRollExport';
import { soundEngine } from '../audio/soundEngine';

const SOURCE_TABS: Array<{ id: FileSourceFilter; label: string }> = [
  { id: 'all', label: 'All Files' },
  { id: 'asty-photo-booth', label: 'Asty Photo Booth' },
  { id: 'citrus-sketch', label: 'Citrus Sketch' },
  { id: 'asty-studio', label: 'Asty Studio' },
  { id: 'aster-app', label: 'Aster Apps' },
  { id: 'upload', label: 'Uploads' },
];

interface FileManagerViewProps {
  theme: ThemePalette;
  userId: string;
  files: StoredOsFile[];
  onSaveFile: (file: StoredOsFile) => void;
  onRenameFile: (fileId: string, nextName: string) => void;
  onDeleteFile: (fileId: string) => void;
  onClearAll: () => void;
  onOpenApp: (appId: 'photo-booth' | 'sketch' | 'esty-studio') => void;
  onClose: () => void;
}

export function FileManagerView({
  theme,
  userId,
  files,
  onSaveFile,
  onRenameFile,
  onDeleteFile,
  onClearAll,
  onOpenApp,
  onClose,
}: FileManagerViewProps) {
  const [sourceFilter, setSourceFilter] = useState<FileSourceFilter>('all');
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<FileSortOrder>('newest');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const isDark = theme.isDark;
  const glassCardClass = isDark ? 'liquid-glass-dark' : 'liquid-glass';
  const glassBtnClass = isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass';

  const visibleFiles = useMemo(
    () => filterAndSortOsFiles(files, { sourceFilter, query, sortOrder }),
    [files, query, sortOrder, sourceFilter],
  );

  const totalBytes = useMemo(
    () => files.reduce((sum, item) => sum + item.bytes, 0),
    [files],
  );
  const photoBoothCount = useMemo(
    () => files.filter((f) => f.sourceApp === 'asty-photo-booth').length,
    [files],
  );

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? null,
    [files, selectedFileId],
  );

  const handleUploadFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    Array.from(list).forEach((raw) => {
      if (!raw.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const created = buildStoredOsFile({
          userId,
          name: raw.name || 'uploaded-photo.png',
          sourceApp: 'upload',
          sourceTitle: 'Uploaded Photo',
          dataUrl: reader.result,
        });
        if (created) {
          soundEngine.playInstall();
          onSaveFile(created);
        }
      };
      reader.readAsDataURL(raw);
    });
  };

  const downloadStoredFile = (file: StoredOsFile) => {
    soundEngine.playSelect();
    const link = document.createElement('a');
    link.href = file.dataUrl;
    link.download = sanitizeDownloadFilename(file.name, 'png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const openPreview = (file: StoredOsFile) => {
    soundEngine.playPop();
    setSelectedFileId(file.id);
    setRenameDraft(file.name);
  };

  const sourceCount = (source: OsFileSourceApp | 'all') =>
    source === 'all' ? files.length : files.filter((f) => f.sourceApp === source).length;

  return (
    <div
      className="flex min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 animate-os-enter">
        <header className={`${glassCardClass} flex flex-wrap items-center justify-between gap-4 rounded-[28px] px-5 py-4 md:px-6`}>
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
                File Manager
              </h1>
              <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                Saved photos &amp; exports from Asty Photo Booth, Citrus Sketch, Asty Studio &amp; Aster Apps
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleUploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              Upload Photo
            </button>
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

        {/* Storage Metrics Row */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div
            className="rounded-2xl px-5 py-4"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
              Saved Files
            </div>
            <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
              {files.length}
            </div>
          </div>
          <div
            className="rounded-2xl px-5 py-4"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
              Photo Booth Captures
            </div>
            <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
              {photoBoothCount}
            </div>
          </div>
          <div
            className="rounded-2xl px-5 py-4"
            style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
          >
            <div className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
              Local Storage Used
            </div>
            <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
              {formatFileBytes(totalBytes)}
            </div>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <section
          className="flex flex-col gap-4 rounded-[26px] p-4 md:p-5"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter files by source app">
              {SOURCE_TABS.map((tab) => {
                const active = sourceFilter === tab.id;
                const count = sourceCount(tab.id);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      soundEngine.playPop();
                      setSourceFilter(tab.id);
                    }}
                    className="rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? theme.activeChipBg : theme.bg,
                      color: active ? theme.activeChipInk : theme.inkMuted,
                    }}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: theme.inkMuted }}
                />
                <input
                  type="search"
                  aria-label="Search saved files"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search filename or app..."
                  className="w-44 sm:w-48 rounded-xl py-2 pl-9 pr-3 text-xs font-semibold outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    border: `1px solid ${theme.surfaceBorder}`,
                    color: theme.ink,
                  }}
                />
              </div>

              <select
                aria-label="Sort files"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as FileSortOrder)}
                className="rounded-xl px-3 py-2 text-xs font-bold outline-none"
                style={{
                  backgroundColor: theme.bg,
                  border: `1px solid ${theme.surfaceBorder}`,
                  color: theme.ink,
                }}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name (A–Z)</option>
              </select>

              {files.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playBack();
                    onClearAll();
                  }}
                  className="rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: theme.bg,
                    color: isDark ? '#FF8A5B' : '#C94312',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Empty State vs File Gallery */}
          {visibleFiles.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center gap-4 rounded-2xl px-6 py-14 text-center"
              style={{ backgroundColor: theme.bg }}
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <ImageIcon className="h-6 w-6" style={{ color: theme.accent }} />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="font-display text-lg font-extrabold">
                  {files.length === 0 ? 'No saved photos yet' : 'No matching files found'}
                </h2>
                <p className="text-sm" style={{ color: theme.inkMuted }}>
                  {files.length === 0
                    ? 'Snap a portrait in Asty Photo Booth, export artwork from Citrus Sketch, or upload an image — everything saved from your apps collects right here.'
                    : 'Try clearing your search or switching source app tabs.'}
                </p>
              </div>
              {files.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect();
                      onOpenApp('photo-booth');
                    }}
                    className="btn-3d btn-3d-accent flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4" />
                    Open Asty Photo Booth
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className={`${glassBtnClass} flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap`}
                  >
                    <Upload className="h-4 w-4" />
                    Upload Photo
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleFiles.map((file) => {
                const broken = Boolean(brokenIds[file.id]);
                const timeStr = new Date(file.createdAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <article
                    key={file.id}
                    className="flex flex-col overflow-hidden rounded-2xl transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: theme.bg,
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => openPreview(file)}
                      aria-label={`Preview ${file.name}`}
                      className="relative aspect-[4/3] w-full overflow-hidden p-2.5 text-left"
                      style={{
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(20,22,25,0.04)',
                      }}
                    >
                      {broken ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-4 text-center">
                          <ImageIcon className="h-7 w-7" style={{ color: theme.inkMuted }} />
                          <span className="text-xs font-semibold" style={{ color: theme.inkMuted }}>
                            {file.name}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          referrerPolicy="no-referrer"
                          onError={() => setBrokenIds((prev) => ({ ...prev, [file.id]: true }))}
                          className="h-full w-full rounded-xl object-contain"
                        />
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <div className="truncate font-display text-sm font-extrabold">
                          {file.name}
                        </div>
                        <div
                          className="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums"
                          style={{ color: theme.inkMuted }}
                        >
                          <span>{file.sourceTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatFileBytes(file.bytes)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{timeStr}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPreview(file)}
                          aria-label={`Open ${file.name}`}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap"
                          style={{
                            backgroundColor: theme.surfaceElevated,
                            border: `1px solid ${theme.surfaceBorder}`,
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadStoredFile(file)}
                          aria-label={`Download ${file.name}`}
                          className="flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap"
                          style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playBack();
                            onDeleteFile(file.id);
                            if (selectedFileId === file.id) setSelectedFileId(null);
                          }}
                          aria-label={`Delete ${file.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: theme.surfaceElevated,
                            color: isDark ? '#FF8A5B' : '#C94312',
                            border: `1px solid ${theme.surfaceBorder}`,
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Lightbox Preview Dialog */}
      {selectedFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${selectedFile.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setSelectedFileId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-3xl flex-col overflow-hidden rounded-[30px] shadow-2xl animate-os-enter"
            style={{
              backgroundColor: theme.surfaceElevated,
              color: theme.ink,
              border: `1.5px solid ${theme.surfaceBorder}`,
            }}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4" style={{ borderBottom: `1px solid ${theme.surfaceBorder}` }}>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-extrabold">{selectedFile.name}</h2>
                <div className="text-xs tabular-nums" style={{ color: theme.inkMuted }}>
                  {selectedFile.sourceTitle} · {formatFileBytes(selectedFile.bytes)}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close file preview"
                onClick={() => setSelectedFileId(null)}
                className="rounded-xl p-2"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex max-h-[60vh] items-center justify-center overflow-auto p-6" style={{ backgroundColor: theme.bg }}>
              <img
                src={selectedFile.dataUrl}
                alt={selectedFile.name}
                referrerPolicy="no-referrer"
                className="max-h-[52vh] w-auto rounded-2xl object-contain shadow-lg"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4" style={{ borderTop: `1px solid ${theme.surfaceBorder}` }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!renameDraft.trim()) return;
                  soundEngine.playPop();
                  onRenameFile(selectedFile.id, renameDraft);
                }}
                className="flex flex-1 items-center gap-2 min-w-[220px]"
              >
                <input
                  type="text"
                  aria-label="File name"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                  style={{
                    backgroundColor: theme.bg,
                    border: `1px solid ${theme.surfaceBorder}`,
                    color: theme.ink,
                  }}
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </button>
              </form>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadStoredFile(selectedFile)}
                  className="btn-3d btn-3d-accent flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playBack();
                    onDeleteFile(selectedFile.id);
                    setSelectedFileId(null);
                  }}
                  className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: theme.bg,
                    color: isDark ? '#FF8A5B' : '#C94312',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
