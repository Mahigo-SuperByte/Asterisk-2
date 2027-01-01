import { useRef, useState } from 'react';
import { Check, Download, Upload, X } from 'lucide-react';
import type { AstyAccessory, AstyAvatar, AstyEyeStyle, BrandingProfile } from '../types/os';
import { CITRUS_SWATCHES, PRESET_ASTYS, type ThemePalette } from '../data/defaults';
import { AstyAvatarSvg } from './AstyAvatar';
import { soundEngine } from '../audio/soundEngine';

interface AstyStudioProps {
  theme: ThemePalette;
  initialAsty: AstyAvatar;
  initialDisplayName: string;
  initialBranding: BrandingProfile;
  isOnboarding?: boolean;
  onSave: (data: {
    asty: AstyAvatar;
    displayName: string;
    branding: BrandingProfile;
    completeSetup?: boolean;
  }) => void;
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

export function AstyStudio({
  theme,
  initialAsty,
  initialDisplayName,
  initialBranding,
  isOnboarding = false,
  onSave,
  onClose,
}: AstyStudioProps) {
  const [asty, setAsty] = useState<AstyAvatar>(initialAsty);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [branding, setBranding] = useState<BrandingProfile>(initialBranding);
  const [tab, setTab] = useState<'look' | 'gear' | 'brand'>('look');
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (p: Partial<AstyAvatar>) => {
    soundEngine.playPop();
    setAsty((prev) => ({ ...prev, ...p }));
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleExportJson = () => {
    soundEngine.playSelect();
    const blob = new Blob([JSON.stringify(asty, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(asty.name || 'asty').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.asty.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('Exported Asty avatar JSON.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AstyAvatar>;
      if (!parsed.bodyColor || !parsed.accessory) {
        throw new Error('Invalid Asty file');
      }
      setAsty((prev) => ({ ...prev, ...parsed }));
      soundEngine.playInstall();
      flashNotice(`Imported "${parsed.name || 'Asty'}" successfully!`);
    } catch {
      soundEngine.playError();
      flashNotice('Could not read Asty JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="flex h-full min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 animate-os-enter">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              {isOnboarding ? 'First-Time Setup' : 'Asty Avatar Studio'}
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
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
                className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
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
              className="flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              <Check className="h-4 w-4" />
              {isOnboarding ? 'Save & Enter Citrus OS' : 'Save Changes'}
            </button>
          </div>
        </header>

        {/* Main 2-column studio */}
        <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Live Preview Panel */}
          <div
            className="flex flex-col items-center justify-between gap-6 rounded-[32px] p-8 lg:col-span-5"
            style={{
              backgroundColor: theme.surfaceElevated,
              border: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            <div className="w-full text-center">
              <div className="font-display text-xl font-bold">{asty.name || 'Asty'}</div>
              <div className="mt-0.5 text-sm" style={{ color: theme.inkMuted }}>
                {branding.handle || '@creator'} · {branding.favoriteCitrus}
              </div>
            </div>

            <div className="relative flex items-center justify-center">
              <AstyAvatarSvg asty={asty} size={248} animated />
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
                    className="flex flex-col items-center gap-1 rounded-2xl p-2 transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: theme.bg,
                      border: `1px solid ${theme.surfaceBorder}`,
                    }}
                    aria-label={`Apply preset ${preset.name}`}
                  >
                    <AstyAvatarSvg asty={preset} size={46} showBackground={false} />
                    <span className="truncate text-[10px] font-semibold max-w-full">
                      {preset.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </div>
              {notice && (
                <div className="text-center text-xs font-semibold" style={{ color: theme.accent }}>
                  {notice}
                </div>
              )}
            </div>
          </div>

          {/* Controls Panel */}
          <div
            className="flex flex-col gap-6 rounded-[32px] p-6 md:p-8 lg:col-span-7"
            style={{
              backgroundColor: theme.surfaceElevated,
              border: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            {/* Segmented tabs */}
            <div className="flex gap-1.5 rounded-2xl p-1" style={{ backgroundColor: theme.bg }}>
              {(
                [
                  { id: 'look', label: 'Face & Colors' },
                  { id: 'gear', label: 'Accessories' },
                  { id: 'brand', label: 'Personal Brand' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    setTab(item.id);
                  }}
                  className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: tab === item.id ? theme.ink : 'transparent',
                    color: tab === item.id ? theme.secondary : theme.inkMuted,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'look' && (
              <div className="space-y-6">
                <div>
                  <label htmlFor="asty-name" className="mb-1.5 block text-xs font-semibold">
                    Asty Name
                  </label>
                  <input
                    id="asty-name"
                    type="text"
                    value={asty.name}
                    onChange={(e) => setAsty((p) => ({ ...p, name: e.target.value }))}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-semibold outline-none"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span>Body Color</span>
                    <input
                      type="color"
                      aria-label="Custom body color"
                      value={asty.bodyColor}
                      onChange={(e) => setAsty((p) => ({ ...p, bodyColor: e.target.value }))}
                      className="h-7 w-10 rounded-lg border-0 bg-transparent"
                    />
                  </div>
                  <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                    {CITRUS_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        onClick={() => patch({ bodyColor: s.hex })}
                        aria-label={`Set body color ${s.name}`}
                        className="h-9 rounded-xl transition-transform hover:scale-110"
                        style={{
                          backgroundColor: s.hex,
                          border:
                            asty.bodyColor.toUpperCase() === s.hex
                              ? `3px solid ${theme.ink}`
                              : `1px solid ${theme.surfaceBorder}`,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold">Backdrop Card Color</div>
                  <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                    {CITRUS_SWATCHES.map((s) => (
                      <button
                        key={`bg-${s.hex}`}
                        type="button"
                        onClick={() => patch({ bgColor: s.hex })}
                        aria-label={`Set background color ${s.name}`}
                        className="h-8 rounded-xl transition-transform hover:scale-110"
                        style={{
                          backgroundColor: s.hex,
                          border:
                            asty.bgColor.toUpperCase() === s.hex
                              ? `3px solid ${theme.ink}`
                              : `1px solid ${theme.surfaceBorder}`,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold">Vertical Line Eye Style</div>
                  <div className="flex flex-wrap gap-2">
                    {EYE_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => patch({ eyeStyle: st.id })}
                        className="rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: asty.eyeStyle === st.id ? theme.accent : theme.bg,
                          color: asty.eyeStyle === st.id ? theme.accentContrast : theme.ink,
                          border: `1px solid ${theme.surfaceBorder}`,
                        }}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <label htmlFor="smirk-tilt">Left-Higher Smirk Tilt</label>
                      <span className="tabular-nums">{asty.smirkTilt.toFixed(2)}</span>
                    </div>
                    <input
                      id="smirk-tilt"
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
                      <label htmlFor="corner-rad">Rounded Square Curve</label>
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
                  <label className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ backgroundColor: theme.bg }}>
                    <input
                      type="checkbox"
                      checked={asty.blush}
                      onChange={(e) => patch({ blush: e.target.checked })}
                    />
                    Cheek Blush
                  </label>
                  <label className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ backgroundColor: theme.bg }}>
                    <input
                      type="checkbox"
                      checked={asty.showAsteriskPin}
                      onChange={(e) => patch({ showAsteriskPin: e.target.checked })}
                    />
                    Asterisk Corner Pin
                  </label>
                  <div className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold" style={{ backgroundColor: theme.bg }}>
                    <span>Face Ink</span>
                    <input
                      type="color"
                      aria-label="Face ink color"
                      value={asty.faceColor}
                      onChange={(e) => setAsty((p) => ({ ...p, faceColor: e.target.value }))}
                      className="h-6 w-8 rounded border-0 bg-transparent"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-6">
                <div>
                  <div className="mb-2 text-xs font-semibold">Headgear &amp; Signature Accessories</div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {ACCESSORIES.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => patch({ accessory: acc.id })}
                        className="flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-xs font-semibold transition-transform hover:-translate-y-0.5"
                        style={{
                          backgroundColor: asty.accessory === acc.id ? theme.ink : theme.bg,
                          color: asty.accessory === acc.id ? theme.secondary : theme.ink,
                          border: `1.5px solid ${asty.accessory === acc.id ? theme.accent : theme.surfaceBorder}`,
                        }}
                      >
                        <AstyAvatarSvg
                          asty={{ ...asty, accessory: acc.id }}
                          size={50}
                          showBackground={false}
                        />
                        <span className="whitespace-nowrap">{acc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-xs font-semibold">Primary Accessory Color</div>
                    <div className="flex flex-wrap gap-2">
                      {CITRUS_SWATCHES.slice(0, 8).map((s) => (
                        <button
                          key={`acc1-${s.hex}`}
                          type="button"
                          onClick={() => patch({ accessoryColor: s.hex })}
                          aria-label={`Accessory primary ${s.name}`}
                          className="h-8 w-8 rounded-lg"
                          style={{
                            backgroundColor: s.hex,
                            border:
                              asty.accessoryColor.toUpperCase() === s.hex
                                ? `3px solid ${theme.accent}`
                                : `1px solid ${theme.surfaceBorder}`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-xs font-semibold">Trim &amp; Accent Color</div>
                    <div className="flex flex-wrap gap-2">
                      {CITRUS_SWATCHES.slice(0, 8).map((s) => (
                        <button
                          key={`acc2-${s.hex}`}
                          type="button"
                          onClick={() => patch({ secondaryAccessoryColor: s.hex })}
                          aria-label={`Accessory trim ${s.name}`}
                          className="h-8 w-8 rounded-lg"
                          style={{
                            backgroundColor: s.hex,
                            border:
                              asty.secondaryAccessoryColor.toUpperCase() === s.hex
                                ? `3px solid ${theme.accent}`
                                : `1px solid ${theme.surfaceBorder}`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'brand' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="brand-display" className="mb-1.5 block text-xs font-semibold">
                    Display Name
                  </label>
                  <input
                    id="brand-display"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-handle" className="mb-1.5 block text-xs font-semibold">
                    Personal Handle
                  </label>
                  <input
                    id="brand-handle"
                    type="text"
                    value={branding.handle}
                    onChange={(e) => setBranding((b) => ({ ...b, handle: e.target.value }))}
                    placeholder="@yourname"
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-role" className="mb-1.5 block text-xs font-semibold">
                    Creator Role
                  </label>
                  <input
                    id="brand-role"
                    type="text"
                    value={branding.role}
                    onChange={(e) => setBranding((b) => ({ ...b, role: e.target.value }))}
                    placeholder="Designer, Developer, Maker"
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  />
                </div>
                <div>
                  <label htmlFor="brand-citrus" className="mb-1.5 block text-xs font-semibold">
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
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                  >
                    <option value="Orange">Orange</option>
                    <option value="Lemon">Lemon</option>
                    <option value="Mosambi">Mosambi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="brand-bio" className="mb-1.5 block text-xs font-semibold">
                    Tagline / Bio
                  </label>
                  <textarea
                    id="brand-bio"
                    rows={3}
                    value={branding.bio}
                    onChange={(e) => setBranding((b) => ({ ...b, bio: e.target.value }))}
                    placeholder="Tell visitors what you create..."
                    className="w-full rounded-2xl px-4 py-2.5 text-sm font-medium outline-none"
                    style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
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
