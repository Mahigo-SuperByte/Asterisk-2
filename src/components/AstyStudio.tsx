import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  ImageDown,
  RotateCcw,
  Shuffle,
  Smile,
  Upload,
  X,
} from 'lucide-react';
import type { AstyAccessory, AstyAvatar, AstyEyeStyle, BrandingProfile } from '../types/os';
import { CITRUS_SWATCHES, PRESET_ASTYS, type ThemePalette } from '../data/defaults';
import { computeMouthGeometry, parseAty, serializeAty } from '../utils/astyFormat';
import { sanitizeHexColor } from '../utils/asterFormat';
import { AstyAvatarSvg, drawAstyOnCanvas } from './AstyAvatar';
import { soundEngine } from '../audio/soundEngine';

interface AstyStudioProps {
  theme: ThemePalette;
  initialAsty: AstyAvatar;
  initialDisplayName: string;
  initialBranding: BrandingProfile;
  isOnboarding?: boolean;
  isGuest?: boolean;
  onSave: (data: {
    asty: AstyAvatar;
    displayName: string;
    branding: BrandingProfile;
    completeSetup?: boolean;
  }) => void;
  onSaveFile?: (payload: { name: string; dataUrl: string }) => void;
  onClose?: () => void;
}

const ACCESSORIES: { id: AstyAccessory; label: string }[] = [
  { id: 'asterisk', label: 'Asterisk' },
  { id: 'turban', label: 'Turban' },
  { id: 'topi', label: 'Topi' },
  { id: 'hat', label: 'Hat' },
  { id: 'crown', label: 'Crown' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'shades', label: 'Shades' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'sprout', label: 'Sprout' },
  { id: 'none', label: 'None' },
];

const EYE_STYLES: { id: AstyEyeStyle; label: string }[] = [
  { id: 'classic', label: 'Classic Lines' },
  { id: 'tall', label: 'Tall Lines' },
  { id: 'playful', label: 'Playful' },
  { id: 'wink', label: 'Wink' },
  { id: 'chill', label: 'Chill' },
];

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  theme: ThemePalette;
  isDark: boolean;
  onChange: (hex: string) => void;
  compact?: boolean;
}

function ColorField({ id, label, value, theme, isDark, onChange, compact = false }: ColorFieldProps) {
  const safeValue = sanitizeHexColor(value, '#FF6B1A');
  const [hexDraft, setHexDraft] = useState<string | null>(null);

  const commitHex = (raw: string) => {
    const trimmed = raw.trim();
    const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (/^#[0-9a-fA-F]{3}$/.test(candidate) || /^#[0-9a-fA-F]{6}$/.test(candidate)) {
      onChange(sanitizeHexColor(candidate, safeValue));
    }
    setHexDraft(null);
  };

  return (
    <div
      className="rounded-2xl p-3.5"
      style={{
        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.52)',
        border: `1px solid ${theme.surfaceBorder}`,
      }}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${id}-picker`} className="text-xs font-bold">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            aria-label={`${label} hex code`}
            value={hexDraft ?? safeValue}
            onChange={(e) => {
              const next = e.target.value;
              setHexDraft(next);
              const candidate = next.trim().startsWith('#') ? next.trim() : `#${next.trim()}`;
              if (/^#[0-9a-fA-F]{6}$/.test(candidate)) {
                onChange(candidate.toUpperCase());
              }
            }}
            onBlur={(e) => commitHex(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitHex(e.currentTarget.value);
            }}
            className="font-mono-code w-[74px] rounded-lg px-2 py-1 text-[11px] font-semibold uppercase outline-none"
            style={{
              backgroundColor: theme.bg,
              color: theme.ink,
              border: `1px solid ${theme.surfaceBorder}`,
            }}
          />
          <input
            id={`${id}-picker`}
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            value={safeValue}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-7 w-9 cursor-pointer rounded-lg border-0 bg-transparent p-0"
          />
        </div>
      </div>

      <div className={compact ? 'grid grid-cols-6 gap-1.5' : 'grid grid-cols-6 gap-1.5 sm:grid-cols-12'}>
        {CITRUS_SWATCHES.map((s) => {
          const active = safeValue.toUpperCase() === s.hex;
          return (
            <button
              key={`${id}-${s.hex}`}
              type="button"
              onClick={() => onChange(s.hex)}
              aria-label={`Set ${label.toLowerCase()} to ${s.name}`}
              className="btn-3d h-7 min-w-[24px] rounded-lg"
              style={{
                backgroundColor: s.hex,
                border: active ? `2.5px solid ${theme.ink}` : `1px solid ${theme.surfaceBorder}`,
                boxShadow: active
                  ? `0 0 0 2px ${theme.accent}`
                  : 'inset 0 1px 0 rgba(255,255,255,0.45), 0 2px 0 rgba(0,0,0,0.18)',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function AstyStudio({
  theme,
  initialAsty,
  initialDisplayName,
  initialBranding,
  isOnboarding = false,
  isGuest = false,
  onSave,
  onSaveFile,
  onClose,
}: AstyStudioProps) {
  const [asty, setAsty] = useState<AstyAvatar>(initialAsty);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [branding, setBranding] = useState<BrandingProfile>(initialBranding);
  const [tab, setTab] = useState<'look' | 'colors' | 'gear' | 'brand'>('look');
  const [notice, setNotice] = useState<string | null>(null);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDark = theme.isDark;
  const glassCardClass = isDark ? 'liquid-glass-dark' : 'liquid-glass';
  const glassBtnClass = isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass';

  const mouthGeom = useMemo(() => computeMouthGeometry(asty), [asty]);

  const patch = (p: Partial<AstyAvatar>) => {
    soundEngine.playPop();
    setAsty((prev) => ({ ...prev, ...p }));
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2800);
  };

  const handleExportAty = () => {
    soundEngine.playSelect();
    const content = serializeAty(asty);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(asty.name || 'asty').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'asty'}.aty`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('Exported custom .aty avatar file.');
  };

  const handleExportPng = () => {
    soundEngine.playSelect();
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      soundEngine.playError();
      flashNotice('Canvas export unavailable in this browser.');
      return;
    }

    ctx.fillStyle = asty.bgColor || '#FFF4D8';
    ctx.beginPath();
    ctx.roundRect(12, 12, size - 24, size - 24, 128);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.ellipse(size / 2, size * 0.85, size * 0.24, size * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();

    drawAstyOnCanvas(ctx, asty, size / 2, size * 0.54, size * 0.82);

    const url = canvas.toDataURL('image/png');
    const filename = `${(asty.name || 'asty').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'asty'}-512.png`;
    onSaveFile?.({ name: filename, dataUrl: url });
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    flashNotice('Exported 512px PNG to File Manager.');
  };

  const handleRandomize = () => {
    soundEngine.playPop();
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const bodyOptions = CITRUS_SWATCHES.filter((s) => s.hex !== '#141619');
    const body = pick(bodyOptions);
    const bgPool = CITRUS_SWATCHES.filter((s) => s.hex !== body.hex && s.hex !== '#141619');
    const accPool = CITRUS_SWATCHES;
    const hats: AstyAccessory[] = [
      'asterisk',
      'turban',
      'topi',
      'hat',
      'crown',
      'beanie',
      'shades',
      'headphones',
      'sprout',
    ];
    const names = ['Zesty', 'Citrus', 'Squeez', 'Mosambi', 'Tangy', 'Nimbu', 'Pulp', 'Aster'];
    const isSmirk = Math.random() > 0.45;
    setAsty((prev) => ({
      ...prev,
      name: `${pick(names)} ${prev.name.split(' ')[0] || 'Asty'}`.slice(0, 20),
      bodyColor: body.hex,
      bgColor: pick(bgPool).hex,
      accessory: pick(hats),
      accessoryColor: pick(accPool).hex,
      secondaryAccessoryColor: pick(accPool).hex,
      eyeStyle: pick(EYE_STYLES).id,
      eyeSpacing: Number((0.8 + Math.random() * 0.4).toFixed(2)),
      smirkTilt: Number((0.45 + Math.random() * 0.85).toFixed(2)),
      mouthOffsetX: isSmirk ? Number((-3 - Math.random() * 4).toFixed(1)) : 0,
      mouthRotation: isSmirk ? Math.round(10 + Math.random() * 12) : 0,
      cornerRadius: Math.floor(18 + Math.random() * 14),
      blush: Math.random() > 0.35,
      showAsteriskPin: Math.random() > 0.3,
    }));
    flashNotice('Rolled a fresh Citrus Asty combo.');
  };

  const importAtyFile = async (file: File) => {
    try {
      const text = await file.text();
      const result = parseAty(text);
      if (result.error || !result.asty) {
        soundEngine.playError();
        flashNotice(result.error || 'Could not read .aty file.');
        return;
      }
      setAsty(result.asty);
      soundEngine.playInstall();
      flashNotice(
        result.warnings.length
          ? `Imported "${result.asty.name}" (${result.warnings[0]})`
          : `Imported "${result.asty.name}" (.aty)!`,
      );
    } catch {
      soundEngine.playError();
      flashNotice('Could not read .aty file.');
    }
  };

  const handleImportAty = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importAtyFile(file);
    e.target.value = '';
  };

  const mouthOffsetX = asty.mouthOffsetX ?? 0;
  const mouthRotation = asty.mouthRotation ?? 0;

  return (
    <div
      onDragOver={(e) => {
        if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
        e.preventDefault();
        e.stopPropagation();
        setIsFileDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsFileDragging(false);
      }}
      onDrop={async (e) => {
        if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
        e.preventDefault();
        e.stopPropagation();
        setIsFileDragging(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) await importAtyFile(file);
      }}
      className="relative flex h-full min-h-screen w-full flex-col overflow-hidden p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      {/* Subtle citrus ambient orbs behind Liquid Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-24 h-80 w-80 rounded-full opacity-35 blur-3xl"
        style={{ backgroundColor: theme.accent }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 right-0 h-96 w-96 rounded-full opacity-30 blur-3xl"
        style={{ backgroundColor: theme.secondary }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 animate-os-enter">
        {/* Liquid Glass Header */}
        <header className={`${glassCardClass} flex flex-wrap items-center justify-between gap-4 rounded-[28px] px-5 py-4 md:px-6`}>
          <div>
            <div className="text-xs font-bold tracking-wide" style={{ color: theme.accent }}>
              {isOnboarding ? 'First-Time Setup' : 'Asty Avatar Maker · .aty Format'}
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              {isOnboarding ? 'Create your Asty' : 'Customize your Asty & Brand'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {onClose && !isOnboarding && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playBack();
                  onClose();
                }}
                aria-label="Close Asty Studio"
                className={`${glassBtnClass} flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold whitespace-nowrap shrink-0`}
              >
                <X className="h-4 w-4" />
                Home Menu
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playLaunch();
                onSave({ asty, displayName, branding, completeSetup: true });
              }}
              className="btn-3d btn-3d-accent flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
            >
              <Check className="h-4 w-4" />
              {isOnboarding ? 'Save & Enter Star OS' : 'Save Changes'}
            </button>
          </div>
        </header>

        {/* Main 2-column studio */}
        <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Live Preview Liquid Glass Panel */}
          <div
            className={`${glassCardClass} flex flex-col items-center justify-between gap-5 rounded-[32px] p-7 transition-all lg:col-span-5 ${
              isFileDragging ? 'ring-4' : ''
            }`}
            style={isFileDragging ? ({ '--tw-ring-color': theme.accent } as React.CSSProperties) : undefined}
          >
            <div className="w-full text-center">
              <div className="font-display text-xl font-extrabold">{asty.name || 'Asty'}</div>
              <div className="mt-0.5 text-sm" style={{ color: theme.inkMuted }}>
                {branding.handle || '@creator'} · {branding.favoriteCitrus}
              </div>
            </div>

            <div className="relative flex flex-col items-center justify-center gap-3">
              <AstyAvatarSvg asty={asty} size={244} animated />
              <div className="text-[11px] font-medium tabular-nums" style={{ color: theme.inkMuted }}>
                Mouth X {mouthOffsetX >= 0 ? `+${mouthOffsetX.toFixed(1)}` : mouthOffsetX.toFixed(1)} · Rot {mouthRotation >= 0 ? `+${mouthRotation}°` : `${mouthRotation}°`}
                {mouthGeom.wasClampedForEye ? ' · Eye-safe shift active' : ''}
              </div>
            </div>

            <div className="w-full space-y-3">
              <div className="text-center text-xs font-semibold" style={{ color: theme.inkMuted }}>
                Quick Presets
              </div>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_ASTYS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      setAsty(preset);
                    }}
                    className={`${glassBtnClass} flex flex-col items-center gap-1 rounded-2xl p-2`}
                    aria-label={`Apply preset ${preset.name}`}
                  >
                    <AstyAvatarSvg asty={preset} size={46} showBackground={false} />
                    <span className="truncate text-[10px] font-bold max-w-full">
                      {preset.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="btn-3d btn-3d-dark flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Randomize
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className={`${glassBtnClass} flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold whitespace-nowrap`}
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  Export PNG
                </button>
                <button
                  type="button"
                  onClick={handleExportAty}
                  className="btn-3d btn-3d-accent flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export .aty
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`${glassBtnClass} flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold whitespace-nowrap`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import .aty
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".aty,.json,text/plain,application/json"
                  onChange={handleImportAty}
                  className="hidden"
                />
              </div>

              <div className="pt-1 text-center text-[11px] leading-relaxed" style={{ color: theme.inkMuted }}>
                <div className="font-semibold" style={{ color: theme.ink }}>
                  {isGuest ? 'Saved locally to IndexedDB (Guest)' : 'Synced to Server & IndexedDB'}
                </div>
                <div>
                  {isFileDragging
                    ? 'Drop your .aty file here to load Asty!'
                    : 'Drag & drop .aty anywhere · Exports as ASTERISK-ATY/1.0'}
                </div>
              </div>

              {notice && (
                <div className="text-center text-xs font-bold" style={{ color: theme.accent }}>
                  {notice}
                </div>
              )}
            </div>
          </div>

          {/* Controls Liquid Glass Panel */}
          <div className={`${glassCardClass} flex flex-col gap-5 rounded-[32px] p-6 md:p-7 lg:col-span-7`}>
            {/* Segmented tabs */}
            <div
              className="flex flex-wrap gap-1.5 rounded-2xl p-1.5 sm:flex-nowrap"
              style={{
                backgroundColor: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(17,19,21,0.06)',
                border: `1px solid ${theme.surfaceBorder}`,
              }}
            >
              {(
                [
                  { id: 'look', label: 'Face & Mouth' },
                  { id: 'colors', label: 'All Colors' },
                  { id: 'gear', label: 'Accessories' },
                  { id: 'brand', label: 'Brand' },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      setTab(item.id);
                    }}
                    className={`flex-1 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all sm:text-sm ${
                      active ? 'btn-3d btn-3d-dark' : ''
                    }`}
                    style={{
                      color: active ? undefined : theme.inkMuted,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab === 'look' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="asty-name" className="mb-1.5 block text-xs font-bold">
                    Asty Name
                  </label>
                  <input
                    id="asty-name"
                    type="text"
                    value={asty.name}
                    onChange={(e) => setAsty((p) => ({ ...p, name: e.target.value }))}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-semibold outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>

                {/* Vertical line eye style */}
                <div>
                  <div className="mb-2 text-xs font-bold">Vertical Line Eye Style</div>
                  <div className="flex flex-wrap gap-2">
                    {EYE_STYLES.map((st) => {
                      const active = asty.eyeStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => patch({ eyeStyle: st.id })}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
                            active ? 'btn-3d btn-3d-accent' : glassBtnClass
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Expression controls: Smile, Horizontal Adjust, Rotation (Smirk) */}
                <div
                  className="space-y-4 rounded-2xl p-4"
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.52)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold">Mouth Position &amp; Expression</div>
                      <div className="text-[11px]" style={{ color: theme.inkMuted }}>
                        Push left and rotate to smirk — auto-clears the vertical eyes.
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => patch({ mouthOffsetX: -5, mouthRotation: 14, smirkTilt: 0.95 })}
                        className="btn-3d btn-3d-dark flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap"
                      >
                        <Smile className="h-3.5 w-3.5" />
                        Smirk Left
                      </button>
                      <button
                        type="button"
                        onClick={() => patch({ mouthOffsetX: 0, mouthRotation: 0, smirkTilt: 0.95 })}
                        className={`${glassBtnClass} flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap`}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Center Smile
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold">
                        <label htmlFor="smile-curve">Smile Curve</label>
                        <span className="tabular-nums">{asty.smirkTilt.toFixed(2)}</span>
                      </div>
                      <input
                        id="smile-curve"
                        type="range"
                        min="0.2"
                        max="1.4"
                        step="0.05"
                        value={asty.smirkTilt}
                        onChange={(e) => setAsty((p) => ({ ...p, smirkTilt: Number(e.target.value) }))}
                        className="w-full accent-[#FF6B1A]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold">
                        <label htmlFor="mouth-horizontal">Horizontal Adjust</label>
                        <span className="tabular-nums">
                          {mouthOffsetX >= 0 ? `+${mouthOffsetX.toFixed(1)}` : mouthOffsetX.toFixed(1)}
                        </span>
                      </div>
                      <input
                        id="mouth-horizontal"
                        type="range"
                        min="-10"
                        max="10"
                        step="0.5"
                        value={mouthOffsetX}
                        onChange={(e) => setAsty((p) => ({ ...p, mouthOffsetX: Number(e.target.value) }))}
                        className="w-full accent-[#FF6B1A]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs font-semibold">
                        <label htmlFor="mouth-rotation">Mouth Rotation</label>
                        <span className="tabular-nums">
                          {mouthRotation >= 0 ? `+${mouthRotation}°` : `${mouthRotation}°`}
                        </span>
                      </div>
                      <input
                        id="mouth-rotation"
                        type="range"
                        min="-25"
                        max="25"
                        step="1"
                        value={mouthRotation}
                        onChange={(e) => setAsty((p) => ({ ...p, mouthRotation: Number(e.target.value) }))}
                        className="w-full accent-[#FF6B1A]"
                      />
                    </div>
                  </div>
                </div>

                {/* Face shape & eyes */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <label htmlFor="eye-spacing">Eye Spacing</label>
                      <span className="tabular-nums">{(asty.eyeSpacing ?? 1).toFixed(2)}x</span>
                    </div>
                    <input
                      id="eye-spacing"
                      type="range"
                      min="0.7"
                      max="1.3"
                      step="0.05"
                      value={asty.eyeSpacing ?? 1}
                      onChange={(e) => setAsty((p) => ({ ...p, eyeSpacing: Number(e.target.value) }))}
                      className="w-full accent-[#FF6B1A]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <label htmlFor="corner-rad">Rounded Square</label>
                      <span className="tabular-nums">{asty.cornerRadius}px</span>
                    </div>
                    <input
                      id="corner-rad"
                      type="range"
                      min="14"
                      max="34"
                      step="1"
                      value={asty.cornerRadius}
                      onChange={(e) => setAsty((p) => ({ ...p, cornerRadius: Number(e.target.value) }))}
                      className="w-full accent-[#FF6B1A]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <label
                    className={`${isDark ? 'liquid-glass-dark' : 'liquid-glass-subtle'} flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold`}
                  >
                    <input
                      type="checkbox"
                      checked={asty.blush}
                      onChange={(e) => patch({ blush: e.target.checked })}
                      className="accent-[#FF6B1A]"
                    />
                    Cheek Blush
                  </label>
                  <label
                    className={`${isDark ? 'liquid-glass-dark' : 'liquid-glass-subtle'} flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold`}
                  >
                    <input
                      type="checkbox"
                      checked={asty.showAsteriskPin}
                      onChange={(e) => patch({ showAsteriskPin: e.target.checked })}
                      className="accent-[#FF6B1A]"
                    />
                    Asterisk Corner Pin
                  </label>
                </div>
              </div>
            )}

            {tab === 'colors' && (
              <div className="space-y-3.5">
                <ColorField
                  id="body-color"
                  label="Body Color"
                  value={asty.bodyColor}
                  theme={theme}
                  isDark={isDark}
                  onChange={(hex) => patch({ bodyColor: hex })}
                />
                <ColorField
                  id="bg-color"
                  label="Backdrop Card Color"
                  value={asty.bgColor}
                  theme={theme}
                  isDark={isDark}
                  onChange={(hex) => patch({ bgColor: hex })}
                />
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <ColorField
                    id="acc-primary"
                    label="Accessory Color"
                    value={asty.accessoryColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ accessoryColor: hex })}
                  />
                  <ColorField
                    id="acc-trim"
                    label="Trim & Accent Color"
                    value={asty.secondaryAccessoryColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ secondaryAccessoryColor: hex })}
                  />
                  <ColorField
                    id="face-ink"
                    label="Face Ink (Eyes & Mouth)"
                    value={asty.faceColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ faceColor: hex })}
                  />
                  <ColorField
                    id="outline-color"
                    label="Outline Color"
                    value={asty.outlineColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ outlineColor: hex })}
                  />
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 text-xs font-bold">Headgear &amp; Signature Accessories</div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {ACCESSORIES.map((acc) => {
                      const active = asty.accessory === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => patch({ accessory: acc.id })}
                          className={`flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-xs font-bold ${
                            active ? 'btn-3d btn-3d-dark' : glassBtnClass
                          }`}
                        >
                          <AstyAvatarSvg
                            asty={{ ...asty, accessory: acc.id }}
                            size={50}
                            showBackground={false}
                          />
                          <span className="whitespace-nowrap">{acc.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <ColorField
                    id="gear-primary"
                    label="Accessory Color"
                    value={asty.accessoryColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ accessoryColor: hex })}
                  />
                  <ColorField
                    id="gear-trim"
                    label="Trim & Accent Color"
                    value={asty.secondaryAccessoryColor}
                    theme={theme}
                    isDark={isDark}
                    compact
                    onChange={(hex) => patch({ secondaryAccessoryColor: hex })}
                  />
                </div>
              </div>
            )}

            {tab === 'brand' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="brand-display" className="mb-1.5 block text-xs font-bold">
                    Display Name
                  </label>
                  <input
                    id="brand-display"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-handle" className="mb-1.5 block text-xs font-bold">
                    Personal Handle
                  </label>
                  <input
                    id="brand-handle"
                    type="text"
                    value={branding.handle}
                    onChange={(e) => setBranding((b) => ({ ...b, handle: e.target.value }))}
                    placeholder="@yourname"
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-role" className="mb-1.5 block text-xs font-bold">
                    Creator Role
                  </label>
                  <input
                    id="brand-role"
                    type="text"
                    value={branding.role}
                    onChange={(e) => setBranding((b) => ({ ...b, role: e.target.value }))}
                    placeholder="Designer, Developer, Maker"
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-citrus" className="mb-1.5 block text-xs font-bold">
                    Signature Citrus
                  </label>
                  <select
                    id="brand-citrus"
                    value={branding.favoriteCitrus}
                    onChange={(e) =>
                      setBranding((b) => ({
                        ...b,
                        favoriteCitrus: e.target.value as BrandingProfile['favoriteCitrus'],
                      }))
                    }
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  >
                    <option value="Orange">Orange</option>
                    <option value="Lemon">Lemon</option>
                    <option value="Mosambi">Mosambi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-bio" className="mb-1.5 block text-xs font-bold">
                    Tagline / Bio
                  </label>
                  <textarea
                    id="brand-bio"
                    rows={3}
                    value={branding.bio}
                    onChange={(e) => setBranding((b) => ({ ...b, bio: e.target.value }))}
                    placeholder="Tell visitors what you create..."
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)',
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
