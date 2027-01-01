import type { AsterArchive, AsterCategory, AstyAvatar } from '../types/os';
import { createAsterArchive, parseAmd, parseAsterArchive } from './asterFormat';
import { parseAty } from './astyFormat';

export interface DroppedFilePayload {
  name: string;
  content: string;
}

export interface ParsedDroppedFilesResult {
  astyAvatars: AstyAvatar[];
  asterArchives: AsterArchive[];
  warnings: string[];
  errors: string[];
}

export function isExternalFileDrag(dataTransfer: DataTransfer | null | undefined): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types || []).includes('Files');
}

export function parseDroppedFilePayloads(items: DroppedFilePayload[]): ParsedDroppedFilesResult {
  const astyAvatars: AstyAvatar[] = [];
  const asterArchives: AsterArchive[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  if (items.length === 0) {
    return { astyAvatars, asterArchives, warnings, errors };
  }

  // Handle paired .amd + .html drops first
  const amdIndex = items.findIndex((f) => f.name.toLowerCase().endsWith('.amd'));
  const htmlIndex = items.findIndex((f) => {
    const lower = f.name.toLowerCase();
    return lower.endsWith('.html') || lower.endsWith('.htm');
  });

  const consumed = new Set<number>();

  if (amdIndex !== -1 && htmlIndex !== -1) {
    try {
      const parsedAmd = parseAmd(items[amdIndex].content);
      const archive = createAsterArchive({
        metadata: parsedAmd.metadata,
        html: items[htmlIndex].content,
        source: 'import',
      });
      asterArchives.push(archive);
      warnings.push(...parsedAmd.warnings);
      consumed.add(amdIndex);
      consumed.add(htmlIndex);
    } catch {
      errors.push(`Could not pair ${items[amdIndex].name} + ${items[htmlIndex].name}.`);
    }
  }

  for (let i = 0; i < items.length; i += 1) {
    if (consumed.has(i)) continue;
    const item = items[i];
    const lower = item.name.toLowerCase();
    const text = item.content;
    const trimmed = text.trim();

    if (lower.endsWith('.aty') || trimmed.startsWith('ASTERISK-ATY/')) {
      const res = parseAty(text);
      if (res.asty) {
        astyAvatars.push(res.asty);
        warnings.push(...res.warnings);
      } else {
        errors.push(res.error || `Could not parse ${item.name}.`);
      }
      continue;
    }

    if (lower.endsWith('.ast') || trimmed.includes('"ASTER-AST/1.0"')) {
      const res = parseAsterArchive(text);
      if (res.archive) {
        asterArchives.push(res.archive);
        warnings.push(...res.warnings);
      } else {
        errors.push(res.error || `Could not parse ${item.name}.`);
      }
      continue;
    }

    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const baseName = item.name.replace(/\.(html|htm)$/i, '');
      const archive = createAsterArchive({
        metadata: {
          id: baseName,
          title: baseName.slice(0, 32),
          version: '1.0.0',
          author: 'Dropped HTML',
          category: 'app' as AsterCategory,
          accent: '#FF6B1A',
          icon: 'package',
          permissions: ['sandbox-scripts'],
          modules: ['asty-render'],
          description: `Imported by drag & drop from ${item.name}.`,
        },
        html: text,
        source: 'import',
      });
      asterArchives.push(archive);
      warnings.push(`Wrapped ${item.name} into ASTER-AST/1.0 archive.`);
      continue;
    }

    if (lower.endsWith('.json')) {
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        if (obj && obj.format === 'ASTER-AST/1.0') {
          const res = parseAsterArchive(text);
          if (res.archive) {
            asterArchives.push(res.archive);
            warnings.push(...res.warnings);
            continue;
          }
        }
        if (obj && typeof obj.bodyColor === 'string' && typeof obj.accessory === 'string') {
          const res = parseAty(text);
          if (res.asty) {
            astyAvatars.push(res.asty);
            warnings.push(...res.warnings);
            continue;
          }
        }
      } catch {
        // Fall through to unsupported error
      }
    }

    errors.push(`Unsupported file "${item.name}". Drop .aty (Asty) or .ast / .html (Aster app) files.`);
  }

  return { astyAvatars, asterArchives, warnings, errors };
}

export async function parseDroppedOsFiles(fileList: FileList | File[]): Promise<ParsedDroppedFilesResult> {
  const files = Array.from(fileList);
  if (files.length === 0) {
    return { astyAvatars: [], asterArchives: [], warnings: [], errors: [] };
  }

  const payloads: DroppedFilePayload[] = [];
  const readErrors: string[] = [];

  for (const file of files) {
    try {
      const content = await file.text();
      payloads.push({ name: file.name, content });
    } catch {
      readErrors.push(`Failed to read "${file.name}".`);
    }
  }

  const parsed = parseDroppedFilePayloads(payloads);
  return {
    ...parsed,
    errors: [...readErrors, ...parsed.errors],
  };
}
