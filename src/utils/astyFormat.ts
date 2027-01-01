import type { AstyAccessory, AstyAvatar, AstyEyeStyle } from '../types/os';
import { sanitizeHexColor } from './asterFormat';

const VALID_ACCESSORIES = new Set<AstyAccessory>([
  'none',
  'asterisk',
  'hat',
  'turban',
  'topi',
  'crown',
  'beanie',
  'shades',
  'headphones',
  'sprout',
]);

const VALID_EYE_STYLES = new Set<AstyEyeStyle>([
  'classic',
  'tall',
  'playful',
  'wink',
  'chill',
]);

export interface MouthGeometry {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  pivotX: number;
  pivotY: number;
  rotationDeg: number;
  offsetX: number;
  minY: number;
  eyeClearance: number;
  wasClampedForEye: boolean;
}

/**
 * Pure shared mouth geometry used by both SVG and Canvas2D renderers.
 * Supports horizontal adjustment and rotation (smirk) while clamping Y so the
 * rotated mouth never collides with the vertical-line eyes or exits the body.
 */
export function computeMouthGeometry(asty: Pick<
  AstyAvatar,
  'eyeStyle' | 'smirkTilt' | 'mouthOffsetX' | 'mouthRotation'
>): MouthGeometry {
  const smile = Math.max(0.2, Math.min(1.4, asty.smirkTilt ?? 0.95));
  const rotationDeg = Math.max(-25, Math.min(25, asty.mouthRotation ?? 0));
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const halfW = 11.5 + 3.5 * smile;
  // Base local points relative to mouth pivot (0, 0)
  const localEndY = -3.5 * smile; // corners lift upward relative to baseline
  const localCtrlY = 2 + 13 * smile; // center dips down into a friendly curve

  // Keep rotated horizontal span safely inside the rounded-square face (x: 24..96, 8px inset => 32..88)
  const xStartRel = -halfW * cos - localEndY * sin;
  const xEndRel = halfW * cos - localEndY * sin;
  const xMinRel = Math.min(xStartRel, xEndRel);
  const xMaxRel = Math.max(xStartRel, xEndRel);
  const requestedOffset = Number.isFinite(asty.mouthOffsetX) ? (asty.mouthOffsetX as number) : 0;
  const clampedReq = Math.max(-10, Math.min(10, requestedOffset));
  const minPivotX = 32 - xMinRel;
  const maxPivotX = 88 - xMaxRel;
  const pivotX = Math.max(minPivotX, Math.min(maxPivotX, 60 + clampedReq));
  const offsetX = pivotX - 60;

  // Compute lowest tip of the vertical-line eyes
  const eyeBaseY = 54;
  const eyeBottomY =
    asty.eyeStyle === 'tall'
      ? eyeBaseY + 11
      : asty.eyeStyle === 'playful'
        ? eyeBaseY + 9
        : asty.eyeStyle === 'chill'
          ? eyeBaseY + 4.5
          : eyeBaseY + 8;

  // Highest relative Y of the rotated curve (left/right ends)
  const yStartRel = -halfW * sin + localEndY * cos;
  const yEndRel = halfW * sin + localEndY * cos;
  const yCtrlRel = localCtrlY * cos;
  const highestRelY = Math.min(yStartRel, yEndRel);
  // Approximate curve bottom midpoint Y = 0.25*start + 0.5*ctrl + 0.25*end
  const lowestApproxRelY = Math.max(
    yStartRel,
    yEndRel,
    0.25 * yStartRel + 0.5 * yCtrlRel + 0.25 * yEndRel,
  );

  // Start from the friendly default baseline (y = 72) and enforce strict eye clearance (>= 4.5px)
  const basePivotY = 72;
  const requiredMinY = eyeBottomY + 4.5;
  const minAllowedPivotY = requiredMinY - highestRelY;
  const maxAllowedPivotY = 93 - lowestApproxRelY;

  let pivotY = basePivotY;
  let wasClampedForEye = false;
  if (pivotY < minAllowedPivotY) {
    pivotY = minAllowedPivotY;
    wasClampedForEye = true;
  }
  if (pivotY > maxAllowedPivotY) {
    pivotY = Math.max(minAllowedPivotY, maxAllowedPivotY);
  }

  const startX = pivotX + xStartRel;
  const startY = pivotY + yStartRel;
  const endX = pivotX + xEndRel;
  const endY = pivotY + yEndRel;
  const ctrlX = pivotX - localCtrlY * sin;
  const ctrlY = pivotY + yCtrlRel;
  const minY = Math.min(startY, endY);

  return {
    startX,
    startY,
    ctrlX,
    ctrlY,
    endX,
    endY,
    pivotX,
    pivotY,
    rotationDeg,
    offsetX,
    minY,
    eyeClearance: minY - eyeBottomY,
    wasClampedForEye,
  };
}

export function computeAtyChecksum(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i += 1) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `aty-${p1}${p2}`;
}

function buildAtyBody(asty: AstyAvatar): string {
  const safe = (s: string, fallback: string) =>
    (s || fallback).replace(/[\r\n]+/g, ' ').trim().slice(0, 32) || fallback;

  const lines = [
    `@name: ${safe(asty.name, 'Asty')}`,
    `@bodyColor: ${sanitizeHexColor(asty.bodyColor, '#FF6B1A')}`,
    `@bgColor: ${sanitizeHexColor(asty.bgColor, '#FFF4D8')}`,
    `@faceColor: ${sanitizeHexColor(asty.faceColor, '#141619')}`,
    `@outlineColor: ${sanitizeHexColor(asty.outlineColor, '#141619')}`,
    `@accessory: ${VALID_ACCESSORIES.has(asty.accessory) ? asty.accessory : 'asterisk'}`,
    `@accessoryColor: ${sanitizeHexColor(asty.accessoryColor, '#141619')}`,
    `@secondaryAccessoryColor: ${sanitizeHexColor(asty.secondaryAccessoryColor, '#F4D03F')}`,
    `@eyeStyle: ${VALID_EYE_STYLES.has(asty.eyeStyle) ? asty.eyeStyle : 'classic'}`,
    `@eyeSpacing: ${Math.max(0.7, Math.min(1.3, Number(asty.eyeSpacing ?? 1))).toFixed(2)}`,
    `@smirkTilt: ${Math.max(0.2, Math.min(1.4, Number(asty.smirkTilt ?? 0.95))).toFixed(2)}`,
    `@mouthOffsetX: ${Math.max(-10, Math.min(10, Number(asty.mouthOffsetX ?? 0))).toFixed(1)}`,
    `@mouthRotation: ${Math.round(Math.max(-25, Math.min(25, Number(asty.mouthRotation ?? 0))))}`,
    `@cornerRadius: ${Math.round(Math.max(14, Math.min(34, Number(asty.cornerRadius ?? 26))))}`,
    `@blush: ${asty.blush ? 'true' : 'false'}`,
    `@showAsteriskPin: ${asty.showAsteriskPin ? 'true' : 'false'}`,
  ];
  return lines.join('\n');
}

export function serializeAty(asty: AstyAvatar): string {
  const body = buildAtyBody(asty);
  const checksum = computeAtyChecksum(body);
  return `# ASTERISK-ATY/1.0\n${body}\n@checksum: ${checksum}\n`;
}

function clampNum(raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  const low = raw.trim().toLowerCase();
  if (low === 'true' || low === '1' || low === 'yes') return true;
  if (low === 'false' || low === '0' || low === 'no') return false;
  return fallback;
}

export function parseAty(rawText: string): {
  asty: AstyAvatar | null;
  error: string | null;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!rawText || !rawText.trim()) {
    return { asty: null, error: 'Asty (.aty) file is empty.', warnings };
  }

  const trimmed = rawText.trim();

  // Backwards-compatible fallback for older .asty.json exports
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<AstyAvatar>;
      if (!parsed.bodyColor || !parsed.accessory) {
        return { asty: null, error: 'Invalid legacy Asty JSON file.', warnings };
      }
      const acc = String(parsed.accessory).toLowerCase() as AstyAccessory;
      const eye = String(parsed.eyeStyle || 'classic').toLowerCase() as AstyEyeStyle;
      warnings.push('Imported legacy JSON format; re-export to save as .aty.');
      return {
        asty: {
          name: String(parsed.name || 'Asty').slice(0, 32),
          bodyColor: sanitizeHexColor(parsed.bodyColor, '#FF6B1A'),
          bgColor: sanitizeHexColor(parsed.bgColor, '#FFF4D8'),
          faceColor: sanitizeHexColor(parsed.faceColor, '#141619'),
          outlineColor: sanitizeHexColor(parsed.outlineColor, '#141619'),
          accessory: VALID_ACCESSORIES.has(acc) ? acc : 'asterisk',
          accessoryColor: sanitizeHexColor(parsed.accessoryColor, '#141619'),
          secondaryAccessoryColor: sanitizeHexColor(parsed.secondaryAccessoryColor, '#F4D03F'),
          eyeStyle: VALID_EYE_STYLES.has(eye) ? eye : 'classic',
          eyeSpacing: Math.max(0.7, Math.min(1.3, Number(parsed.eyeSpacing ?? 1) || 1)),
          smirkTilt: Math.max(0.2, Math.min(1.4, Number(parsed.smirkTilt ?? 0.95) || 0.95)),
          mouthOffsetX: Math.max(-10, Math.min(10, Number(parsed.mouthOffsetX ?? 0) || 0)),
          mouthRotation: Math.max(-25, Math.min(25, Number(parsed.mouthRotation ?? 0) || 0)),
          cornerRadius: Math.round(Math.max(14, Math.min(34, Number(parsed.cornerRadius ?? 26) || 26))),
          blush: Boolean(parsed.blush ?? true),
          showAsteriskPin: Boolean(parsed.showAsteriskPin ?? true),
        },
        error: null,
        warnings,
      };
    } catch {
      return { asty: null, error: 'Could not parse file as .aty or legacy JSON.', warnings };
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const header = lines[0]?.trim() || '';
  if (!/^#\s*ASTERISK-ATY\/1\.0$/i.test(header)) {
    return {
      asty: null,
      error: 'Unrecognized .aty header. Expected "# ASTERISK-ATY/1.0".',
      warnings,
    };
  }

  const fields: Record<string, string> = {};
  const bodyLines: string[] = [];
  let declaredChecksum: string | null = null;

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const match = line.match(/^@([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
    if (!match) {
      warnings.push(`Ignored unknown .aty line: "${line.slice(0, 40)}"`);
      continue;
    }
    const key = match[1];
    const value = match[2].trim();
    if (key.toLowerCase() === 'checksum') {
      declaredChecksum = value;
      continue;
    }
    fields[key.toLowerCase()] = value;
    bodyLines.push(`@${key}: ${value}`);
  }

  if (!fields.bodycolor && !fields.name) {
    return { asty: null, error: 'Asty (.aty) file is missing avatar fields.', warnings };
  }

  const expectedChecksum = computeAtyChecksum(bodyLines.join('\n'));
  if (declaredChecksum && declaredChecksum !== expectedChecksum) {
    warnings.push('Checksum mismatch detected; .aty file may have been edited manually.');
  }

  const rawAcc = (fields.accessory || 'asterisk').toLowerCase() as AstyAccessory;
  const rawEye = (fields.eyestyle || 'classic').toLowerCase() as AstyEyeStyle;

  const asty: AstyAvatar = {
    name: (fields.name || 'Asty').slice(0, 32),
    bodyColor: sanitizeHexColor(fields.bodycolor, '#FF6B1A'),
    bgColor: sanitizeHexColor(fields.bgcolor, '#FFF4D8'),
    faceColor: sanitizeHexColor(fields.facecolor, '#141619'),
    outlineColor: sanitizeHexColor(fields.outlinecolor, '#141619'),
    accessory: VALID_ACCESSORIES.has(rawAcc) ? rawAcc : 'asterisk',
    accessoryColor: sanitizeHexColor(fields.accessorycolor, '#141619'),
    secondaryAccessoryColor: sanitizeHexColor(fields.secondaryaccessorycolor, '#F4D03F'),
    eyeStyle: VALID_EYE_STYLES.has(rawEye) ? rawEye : 'classic',
    eyeSpacing: Number(clampNum(fields.eyespacing, 0.7, 1.3, 1).toFixed(2)),
    smirkTilt: Number(clampNum(fields.smirktilt, 0.2, 1.4, 0.95).toFixed(2)),
    mouthOffsetX: Number(clampNum(fields.mouthoffsetx, -10, 10, 0).toFixed(1)),
    mouthRotation: Math.round(clampNum(fields.mouthrotation, -25, 25, 0)),
    cornerRadius: Math.round(clampNum(fields.cornerradius, 14, 34, 26)),
    blush: parseBool(fields.blush, true),
    showAsteriskPin: parseBool(fields.showasteriskpin, true),
  };

  return { asty, error: null, warnings };
}
