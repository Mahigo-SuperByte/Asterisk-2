import type { AsterArchive, AsterCategory, AsterMetadata } from '../types/os';
import { buildModulesRuntimeScript, VALID_MODULE_IDS } from './asterModules';

const VALID_CATEGORIES = new Set<AsterCategory>(['game', 'app', 'utility']);
const VALID_PERMISSIONS = new Set<string>(['sandbox-scripts', 'local-memory', 'audio-synth']);

export function computeAsterChecksum(html: string): string {
  // Deterministic FNV-1a 64-bit style dual-lane hex digest (pure JS, works in Node & Browser)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < html.length; i += 1) {
    const c = html.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `ast-${p1}${p2}`;
}

export function sanitizeHexColor(input: string | undefined, fallback = '#FF6B1A'): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function sanitizeAsterId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'custom-aster';
}

export function serializeAmd(meta: AsterMetadata): string {
  const lines = [
    '# AsterMetadata (.amd) v1',
    `@id: ${sanitizeAsterId(meta.id)}`,
    `@title: ${meta.title.replace(/[\r\n]+/g, ' ').trim() || 'Untitled Aster'}`,
    `@version: ${meta.version.replace(/[\r\n]+/g, ' ').trim() || '1.0.0'}`,
    `@author: ${meta.author.replace(/[\r\n]+/g, ' ').trim() || 'Citrus Creator'}`,
    `@category: ${VALID_CATEGORIES.has(meta.category) ? meta.category : 'app'}`,
    `@accent: ${sanitizeHexColor(meta.accent)}`,
    `@icon: ${(meta.icon || 'box').replace(/[\r\n]+/g, ' ').trim()}`,
    `@permissions: ${(meta.permissions.length ? meta.permissions : ['sandbox-scripts']).join(', ')}`,
    ...(meta.modules && meta.modules.length
      ? [`@modules: ${meta.modules.join(', ')}`]
      : []),
    `@description: ${meta.description.replace(/[\r\n]+/g, ' ').trim() || 'Custom sandboxed Aster app.'}`,
  ];
  if (typeof meta.price === 'number' && Number.isFinite(meta.price) && meta.price >= 0) {
    lines.push(`@price: ${Math.round(meta.price)}`);
  }
  if (meta.createdAt) {
    lines.push(`@createdAt: ${meta.createdAt.replace(/[\r\n]+/g, ' ').trim()}`);
  }
  return lines.join('\n');
}

export function parseAmd(amdRaw: string): { metadata: AsterMetadata; warnings: string[] } {
  const warnings: string[] = [];
  const fields: Record<string, string> = {};

  for (const rawLine of amdRaw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const match = line.match(/^@([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) {
      warnings.push(`Ignored unrecognized .amd line: "${line.slice(0, 48)}"`);
      continue;
    }
    const key = match[1].toLowerCase();
    fields[key] = match[2].trim();
  }

  const rawCategory = (fields.category || 'app').toLowerCase() as AsterCategory;
  const category: AsterCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'app';
  if (!VALID_CATEGORIES.has(rawCategory) && fields.category) {
    warnings.push(`Unknown category "${fields.category}", defaulted to "app".`);
  }

  const rawPermissions = (fields.permissions || 'sandbox-scripts')
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const permissions = rawPermissions.filter((p) => VALID_PERMISSIONS.has(p));
  if (permissions.length === 0) permissions.push('sandbox-scripts');

  const title = fields.title || 'Untitled Aster';
  const id = sanitizeAsterId(fields.id || title);
  const parsedPrice = fields.price !== undefined ? Number(fields.price) : undefined;

  const rawModules = (fields.modules || '')
    .split(',')
    .map((m) => m.trim().toLowerCase())
    .filter((m) => VALID_MODULE_IDS.has(m));

  const metadata: AsterMetadata = {
    id,
    title: title.slice(0, 64),
    version: (fields.version || '1.0.0').slice(0, 20),
    author: (fields.author || 'Anonymous').slice(0, 48),
    category,
    accent: sanitizeHexColor(fields.accent, '#FF6B1A'),
    icon: (fields.icon || 'box').slice(0, 32),
    permissions,
    ...(rawModules.length > 0 ? { modules: rawModules } : {}),
    description: (fields.description || 'Sandboxed HTML application packaged as an Aster archive.').slice(0, 280),
    ...(parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
      ? { price: Math.round(parsedPrice) }
      : {}),
    ...(fields.createdat ? { createdAt: fields.createdat } : {}),
  };

  return { metadata, warnings };
}

export function createAsterArchive(input: {
  metadata: AsterMetadata;
  html: string;
  source?: 'eshop' | 'import' | 'studio';
}): AsterArchive {
  const safeMeta: AsterMetadata = {
    ...input.metadata,
    id: sanitizeAsterId(input.metadata.id || input.metadata.title),
    accent: sanitizeHexColor(input.metadata.accent),
    createdAt: input.metadata.createdAt || new Date().toISOString(),
  };
  const amdRaw = serializeAmd(safeMeta);
  const data = input.html || '<!doctype html><html><body><h1>Empty Aster</h1></body></html>';
  return {
    format: 'ASTER-AST/1.0',
    metadata: safeMeta,
    amdRaw,
    entry: 'index.html',
    data,
    checksum: computeAsterChecksum(data),
    installedAt: new Date().toISOString(),
    source: input.source || 'studio',
  };
}

export function serializeAsterArchive(archive: AsterArchive): string {
  return JSON.stringify(archive, null, 2);
}

export function parseAsterArchive(rawText: string): {
  archive: AsterArchive | null;
  error: string | null;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!rawText || !rawText.trim()) {
    return { archive: null, error: 'Archive file is empty.', warnings };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      archive: null,
      error: 'Invalid .ast file format. Expected a valid Aster JSON archive.',
      warnings,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { archive: null, error: 'Invalid .ast structure.', warnings };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'ASTER-AST/1.0') {
    return {
      archive: null,
      error: `Unsupported Aster format "${String(obj.format ?? 'unknown')}". Expected ASTER-AST/1.0.`,
      warnings,
    };
  }

  if (typeof obj.data !== 'string' || obj.data.trim().length === 0) {
    return { archive: null, error: 'Archive is missing its index.html data payload.', warnings };
  }

  let metadata: AsterMetadata;
  let amdRaw: string;

  if (typeof obj.amdRaw === 'string' && obj.amdRaw.trim().length > 0) {
    const amdResult = parseAmd(obj.amdRaw);
    metadata = amdResult.metadata;
    warnings.push(...amdResult.warnings);
    amdRaw = obj.amdRaw;
  } else if (obj.metadata && typeof obj.metadata === 'object') {
    const m = obj.metadata as Record<string, unknown>;
    metadata = {
      id: sanitizeAsterId(String(m.id || m.title || 'imported-aster')),
      title: String(m.title || 'Imported Aster').slice(0, 64),
      version: String(m.version || '1.0.0').slice(0, 20),
      author: String(m.author || 'Unknown').slice(0, 48),
      category: VALID_CATEGORIES.has(String(m.category) as AsterCategory)
        ? (String(m.category) as AsterCategory)
        : 'app',
      accent: sanitizeHexColor(String(m.accent || '#FF6B1A')),
      icon: String(m.icon || 'box').slice(0, 32),
      permissions: Array.isArray(m.permissions)
        ? m.permissions.map((p) => String(p)).filter((p) => VALID_PERMISSIONS.has(p))
        : ['sandbox-scripts'],
      description: String(m.description || 'Imported sandboxed Aster app.').slice(0, 280),
    };
    amdRaw = serializeAmd(metadata);
    warnings.push('Synthesized .amd metadata block from archive JSON.');
  } else {
    return { archive: null, error: 'Archive is missing AsterMetadata (.amd).', warnings };
  }

  const expectedChecksum = computeAsterChecksum(obj.data);
  if (typeof obj.checksum === 'string' && obj.checksum !== expectedChecksum) {
    warnings.push('Checksum mismatch detected; payload may have been edited manually.');
  }

  const archive: AsterArchive = {
    format: 'ASTER-AST/1.0',
    metadata,
    amdRaw,
    entry: 'index.html',
    data: obj.data,
    checksum: expectedChecksum,
    installedAt: new Date().toISOString(),
    source: 'import',
  };

  return { archive, error: null, warnings };
}

export function buildSandboxedSrcDoc(html: string, modules?: string[]): string {
  const csp =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';";
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
  const modulesScript = buildModulesRuntimeScript(modules);
  const injectBlock = `${cspMeta}\n${modulesScript}`;
  const hasHead = /<head[^>]*>/i.test(html);
  const hasHtml = /<html[^>]*>/i.test(html);

  if (hasHead) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}\n${injectBlock}`);
  }
  if (hasHtml) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}\n<head>${injectBlock}</head>`);
  }
  return `<!doctype html><html><head><meta charset="UTF-8">${injectBlock}<style>html,body{margin:0;padding:0;font-family:system-ui,-apple-system,sans-serif;}</style></head><body>${html}</body></html>`;
}

export interface AsterSecurityReport {
  checksumValid: boolean;
  expectedChecksum: string;
  payloadBytes: number;
  payloadSizeLabel: string;
  permissions: string[];
  hasInlineScripts: boolean;
  hasExternalUrls: boolean;
  externalUrlCount: number;
  isolationFlags: 'allow-scripts';
  cspBlockedFeatures: string[];
}

export function inspectArchiveSecurity(archive: AsterArchive): AsterSecurityReport {
  const expectedChecksum = computeAsterChecksum(archive.data);
  const checksumValid = archive.checksum === expectedChecksum;
  const payloadBytes = new TextEncoder().encode(archive.data).length;
  const payloadSizeLabel =
    payloadBytes >= 1024 ? `${(payloadBytes / 1024).toFixed(1)} KB` : `${payloadBytes} B`;

  const hasInlineScripts = /<script\b/i.test(archive.data);
  const urlMatches = archive.data.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
  const externalUrlCount = urlMatches.length;

  return {
    checksumValid,
    expectedChecksum,
    payloadBytes,
    payloadSizeLabel,
    permissions: archive.metadata.permissions.length
      ? archive.metadata.permissions
      : ['sandbox-scripts'],
    hasInlineScripts,
    hasExternalUrls: externalUrlCount > 0,
    externalUrlCount,
    isolationFlags: 'allow-scripts',
    cspBlockedFeatures: [
      'Outbound network requests',
      'Parent window & cookies',
      'Top-level navigation',
      'External scripts & images',
    ],
  };
}

