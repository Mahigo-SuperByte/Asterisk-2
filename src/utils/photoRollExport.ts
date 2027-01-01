export interface PhotoRollTileLayout {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoRollLayout {
  columns: number;
  rows: number;
  width: number;
  height: number;
  headerHeight: number;
  footerHeight: number;
  tiles: PhotoRollTileLayout[];
}

const SAFE_DATA_URL_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
  'data:image/svg+xml;',
  'data:text/plain;',
];

export function isSafeDownloadDataUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 8_000_000) return false;
  const lower = trimmed.slice(0, 48).toLowerCase();
  return SAFE_DATA_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function sanitizeDownloadFilename(rawName: unknown, fallbackExt = 'png'): string {
  const safeExt = fallbackExt.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  const input = typeof rawName === 'string' ? rawName.trim() : '';
  const withoutDirs = input.split(/[/\\]/).pop() || '';
  const dotIdx = withoutDirs.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? withoutDirs.slice(0, dotIdx) : withoutDirs;
  const rawExt = dotIdx > 0 ? withoutDirs.slice(dotIdx + 1) : safeExt;

  const base =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'asty-photo';

  const ext = rawExt.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8) || safeExt;
  return `${base}.${ext}`;
}

export function computePhotoRollLayout(
  shotCount: number,
  tileWidth = 420,
  tileHeight = 320,
): PhotoRollLayout {
  const safeCount = Math.max(0, Math.floor(shotCount));
  const columns = safeCount <= 1 ? 1 : 2;
  const rows = safeCount === 0 ? 0 : Math.ceil(safeCount / columns);
  const pad = 28;
  const gap = 20;
  const captionBand = 34;
  const headerHeight = 76;
  const footerHeight = 40;

  const cellHeight = tileHeight + captionBand;
  const width = pad * 2 + columns * tileWidth + (columns - 1) * gap;
  const contentHeight = rows === 0 ? 0 : rows * cellHeight + (rows - 1) * gap;
  const height = headerHeight + pad + contentHeight + footerHeight;

  const tiles: PhotoRollTileLayout[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const col = i % columns;
    const row = Math.floor(i / columns);
    tiles.push({
      index: i,
      x: pad + col * (tileWidth + gap),
      y: headerHeight + row * (cellHeight + gap),
      width: tileWidth,
      height: tileHeight,
    });
  }

  return {
    columns,
    rows,
    width,
    height,
    headerHeight,
    footerHeight,
    tiles,
  };
}
