import type { OsFileSourceApp, StoredOsFile } from '../types/os';
import { isSafeDownloadDataUrl, sanitizeDownloadFilename } from './photoRollExport';

export type FileSortOrder = 'newest' | 'oldest' | 'name';
export type FileSourceFilter = 'all' | OsFileSourceApp;

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const header = dataUrl.slice(0, commaIdx).toLowerCase();
  const body = dataUrl.slice(commaIdx + 1);
  if (header.includes(';base64')) {
    const padding = body.endsWith('==') ? 2 : body.endsWith('=') ? 1 : 0;
    return Math.max(0, Math.floor((body.length * 3) / 4) - padding);
  }
  return body.length;
}

export function formatFileBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function inferMimeTypeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;,]+)/i);
  return match?.[1]?.toLowerCase() || 'image/png';
}

export function buildStoredOsFile(input: {
  id?: string;
  userId: string;
  name: string;
  sourceApp: OsFileSourceApp;
  sourceTitle: string;
  dataUrl: string;
  createdAt?: string;
}): StoredOsFile | null {
  if (!isSafeDownloadDataUrl(input.dataUrl)) return null;
  const mimeType = inferMimeTypeFromDataUrl(input.dataUrl);
  const defaultExt = mimeType.includes('jpeg')
    ? 'jpg'
    : mimeType.includes('webp')
      ? 'webp'
      : mimeType.includes('svg')
        ? 'svg'
        : 'png';
  const safeName = sanitizeDownloadFilename(input.name, defaultExt);
  return {
    id: input.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: input.userId || 'guest-local',
    name: safeName,
    sourceApp: input.sourceApp,
    sourceTitle: input.sourceTitle.trim().slice(0, 48) || 'Star OS App',
    mimeType,
    dataUrl: input.dataUrl,
    bytes: estimateDataUrlBytes(input.dataUrl),
    createdAt: input.createdAt || new Date().toISOString(),
  };
}

export function filterAndSortOsFiles(
  files: StoredOsFile[],
  options: {
    sourceFilter: FileSourceFilter;
    query: string;
    sortOrder: FileSortOrder;
  },
): StoredOsFile[] {
  const q = options.query.trim().toLowerCase();
  const filtered = files.filter((file) => {
    if (options.sourceFilter !== 'all' && file.sourceApp !== options.sourceFilter) {
      return false;
    }
    if (!q) return true;
    return (
      file.name.toLowerCase().includes(q) ||
      file.sourceTitle.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (options.sortOrder === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (options.sortOrder === 'oldest') {
      return a.createdAt.localeCompare(b.createdAt);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}
