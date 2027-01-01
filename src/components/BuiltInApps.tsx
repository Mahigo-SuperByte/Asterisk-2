import { useEffect, useRef, useState } from 'react';
import {
  Download,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { ChannelItem, CitrusNote, OsPreferences, UserRecord } from '../types/os';
import { CITRUS_SWATCHES, type ThemePalette } from '../data/defaults';
import { OS_RELEASE, formatOsVersionLabel, normalizeOsVersion, resolveActiveOsRelease } from '../data/osRelease';
import { AstyAvatarSvg, drawAstyOnCanvas } from './AstyAvatar';
import { MUSIC_TRACKS, soundEngine } from '../audio/soundEngine';

function AppFrame({
  theme,
  title,
  subtitle,
  onClose,
  children,
}: {
  theme: ThemePalette;
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 animate-os-enter">
        <header className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              {subtitle}
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1>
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
        {children}
      </div>
    </div>
  );
}

export function ProfileBrandingView({
  theme,
  user,
  isGuest,
  onOpenStudio,
  onSignOut,
  onClose,
}: {
  theme: ThemePalette;
  user: UserRecord;
  isGuest: boolean;
  onOpenStudio: () => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  return (
    <AppFrame theme={theme} title="Personal Branding Card" subtitle="Account & Sync" onClose={onClose}>
      <div
        className="grid grid-cols-1 gap-8 rounded-[34px] p-8 md:grid-cols-12"
        style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
      >
        <div className="flex flex-col items-center justify-center gap-4 md:col-span-5">
          <AstyAvatarSvg asty={user.asty} size={196} animated />
          <div className="text-center">
            <div className="font-display text-2xl font-extrabold">{user.displayName}</div>
            <div className="text-sm font-medium" style={{ color: theme.accent }}>
              {user.branding.handle} · {user.branding.role}
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-6 md:col-span-7">
          <div className="space-y-4">
            <p className="text-base leading-relaxed" style={{ color: theme.inkMuted }}>
              {user.branding.bio}
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl p-4" style={{ backgroundColor: theme.bg }}>
                <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>Citrus Coins</div>
                <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
                  {user.coins.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl p-4" style={{ backgroundColor: theme.bg }}>
                <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>Best Run</div>
                <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
                  {user.highScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl p-4" style={{ backgroundColor: theme.bg }}>
                <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>Asters</div>
                <div className="font-display mt-1 text-2xl font-extrabold tabular-nums">
                  {user.installedAsters.length}
                </div>
              </div>
            </div>
            <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>
              Storage: {isGuest ? 'IndexedDB (Guest Local Profile)' : 'Synced with Asterisk Server & IndexedDB'}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenStudio}
              className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              <Smile className="h-4 w-4" />
              Edit Asty &amp; Brand
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold whitespace-nowrap"
              style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <LogOut className="h-4 w-4" />
              {isGuest ? 'Sign In / Create Account' : 'Switch Account'}
            </button>
          </div>
        </div>
      </div>
    </AppFrame>
  );
}

export function MusicLoungeView({
  theme,
  preferences,
  onChange,
  onClose,
}: {
  theme: ThemePalette;
  preferences: OsPreferences;
  onChange: (patch: Partial<OsPreferences>) => void;
  onClose: () => void;
}) {
  const [levels, setLevels] = useState<number[]>(soundEngine.getVisualizerLevels());
  const [running, setRunning] = useState(soundEngine.isBgmRunning());

  useEffect(() => {
    const id = window.setInterval(() => {
      setLevels([...soundEngine.getVisualizerLevels()]);
      setRunning(soundEngine.isBgmRunning());
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  const current = MUSIC_TRACKS.find((t) => t.id === preferences.musicTrack) ?? MUSIC_TRACKS[0];

  return (
    <AppFrame theme={theme} title="Music Lounge" subtitle="Synthesized Console Soundtrack" onClose={onClose}>
      <div
        className="grid grid-cols-1 gap-6 rounded-[32px] p-8 md:grid-cols-12"
        style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
      >
        <div className="flex flex-col justify-between gap-6 md:col-span-6">
          <div>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              {running ? 'Now Playing' : 'Paused'}
            </div>
            <h2 className="font-display mt-1 text-3xl font-extrabold">{current.title}</h2>
            <div className="mt-1 text-sm" style={{ color: theme.inkMuted }}>
              {current.mood} · {current.bpm} BPM
            </div>
          </div>

          <div
            className="flex h-36 items-end gap-2.5 rounded-3xl p-5"
            style={{ backgroundColor: theme.consoleBg, border: `1px solid ${theme.surfaceBorder}` }}
          >
            {levels.map((lv, idx) => (
              <div
                key={idx}
                className="flex-1 rounded-full transition-all duration-150"
                style={{
                  height: `${Math.max(12, Math.round(lv * 100))}%`,
                  backgroundColor: idx % 3 === 0 ? '#FF6B1A' : idx % 3 === 1 ? '#F4D03F' : '#9FD33C',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              if (running) {
                soundEngine.stopBgm();
                onChange({ musicEnabled: false });
              } else {
                onChange({ musicEnabled: true });
                soundEngine.startBgm();
              }
            }}
            className="flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
            style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'Pause Soundtrack' : 'Play Soundtrack'}
          </button>
        </div>

        <div className="flex flex-col gap-3 md:col-span-6">
          {MUSIC_TRACKS.map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => {
                soundEngine.unlock();
                onChange({ musicTrack: track.id, musicEnabled: true });
                soundEngine.startBgm();
              }}
              className="flex items-center justify-between rounded-2xl p-4 text-left"
              style={{
                backgroundColor: preferences.musicTrack === track.id ? theme.activeChipBg : theme.bg,
                color: preferences.musicTrack === track.id ? theme.activeChipInk : theme.ink,
              }}
            >
              <div>
                <div className="font-display text-base font-bold">{track.title}</div>
                <div className="text-xs opacity-75">{track.mood}</div>
              </div>
              <span className="font-mono-code text-xs">{track.bpm} BPM</span>
            </button>
          ))}
        </div>
      </div>
    </AppFrame>
  );
}

export function CitrusSketchView({
  theme,
  asty,
  onSaveFile,
  onClose,
}: {
  theme: ThemePalette;
  asty: UserRecord['asty'];
  onSaveFile?: (payload: { name: string; dataUrl: string }) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState('#FF6B1A');
  const [brushSize, setBrushSize] = useState(10);
  const [stampMode, setStampMode] = useState(false);
  const drawingRef = useRef(false);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    if (stampMode) {
      soundEngine.playPop();
      drawAstyOnCanvas(ctx, asty, pos.x, pos.y, 72);
      return;
    }
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || stampMode) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    soundEngine.playBack();
  };

  const savePng = () => {
    if (!canvasRef.current) return;
    soundEngine.playSelect();
    const dataUrl = canvasRef.current.toDataURL('image/png');
    onSaveFile?.({ name: 'citrus-sketch.png', dataUrl });
    const link = document.createElement('a');
    link.download = 'citrus-sketch.png';
    link.href = dataUrl;
    link.click();
  };

  return (
    <AppFrame theme={theme} title="Citrus Sketch" subtitle="Draw & Stamp Your Asty" onClose={onClose}>
      <div
        className="flex flex-col gap-4 rounded-[30px] p-5"
        style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CITRUS_SWATCHES.slice(0, 6).map((s) => (
              <button
                key={s.hex}
                type="button"
                aria-label={`Brush color ${s.name}`}
                onClick={() => {
                  setColor(s.hex);
                  setStampMode(false);
                }}
                className="h-8 w-8 rounded-full"
                style={{
                  backgroundColor: s.hex,
                  border: color === s.hex && !stampMode ? `3px solid ${theme.ink}` : '1px solid rgba(0,0,0,0.15)',
                }}
              />
            ))}
            <input
              type="range"
              aria-label="Brush size"
              min="3"
              max="36"
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-24 accent-[#FF6B1A]"
            />
            <button
              type="button"
              onClick={() => setStampMode((m) => !m)}
              className="rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: stampMode ? theme.accent : theme.bg,
                color: stampMode ? theme.accentContrast : theme.ink,
              }}
            >
              Asty Stamp
            </button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={clearCanvas} className="rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ backgroundColor: theme.bg }}>
              Clear
            </button>
            <button
              type="button"
              onClick={savePng}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
              style={{ backgroundColor: theme.activeChipBg, color: theme.activeChipInk }}
            >
              <Download className="h-3.5 w-3.5" />
              Save PNG
            </button>
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={960}
          height={480}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={() => { drawingRef.current = false; }}
          onPointerLeave={() => { drawingRef.current = false; }}
          className="h-[420px] w-full touch-none rounded-2xl border bg-white"
          style={{ borderColor: theme.surfaceBorder }}
        />
      </div>
    </AppFrame>
  );
}

export function CitrusNotesView({
  theme,
  notes,
  onSaveNotes,
  onClose,
}: {
  theme: ThemePalette;
  notes: CitrusNote[];
  onSaveNotes: (next: CitrusNote[]) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const addNote = () => {
    if (!title.trim() && !body.trim()) return;
    soundEngine.playPop();
    const note: CitrusNote = {
      id: `note-${Date.now()}`,
      title: title.trim() || 'Untitled Note',
      body: body.trim(),
      color: ['#FFF4D8', '#EEF6E4', '#FFE7D8'][notes.length % 3],
      updatedAt: new Date().toISOString(),
    };
    onSaveNotes([note, ...notes]);
    setTitle('');
    setBody('');
  };

  return (
    <AppFrame theme={theme} title="Citrus Notes" subtitle="Saved to Server & IndexedDB" onClose={onClose}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className="space-y-3 rounded-[28px] p-6 lg:col-span-5"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title..."
            className="w-full rounded-xl px-3.5 py-2.5 text-sm font-bold outline-none"
            style={{ backgroundColor: theme.bg }}
          />
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write something bright..."
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{ backgroundColor: theme.bg }}
          />
          <button
            type="button"
            onClick={addNote}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold"
            style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
          >
            <Plus className="h-4 w-4" />
            Save Note
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
          {notes.map((n) => (
            <div key={n.id} className="flex flex-col justify-between gap-3 rounded-2xl p-5 text-[#141619]" style={{ backgroundColor: n.color }}>
              <div>
                <h3 className="font-display text-lg font-bold">{n.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3a3f46]">{n.body}</p>
              </div>
              <button
                type="button"
                aria-label={`Delete note ${n.title}`}
                onClick={() => {
                  soundEngine.playBack();
                  onSaveNotes(notes.filter((x) => x.id !== n.id));
                }}
                className="self-end rounded-lg bg-black/10 p-1.5 hover:bg-black/20"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </AppFrame>
  );
}

export function CitrusCalcView({ theme, onClose }: { theme: ThemePalette; onClose: () => void }) {
  const [expr, setExpr] = useState('0');

  const press = (key: string) => {
    soundEngine.playPop();
    if (key === 'C') {
      setExpr('0');
      return;
    }
    if (key === '⌫') {
      setExpr((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
      return;
    }
    if (key === '=') {
      try {
        if (!/^[0-9+\-*/().\s]+$/.test(expr)) return;
        const result = Function(`"use strict"; return (${expr});`)() as number;
        setExpr(Number.isFinite(result) ? String(Number(result.toFixed(6))) : 'Error');
      } catch {
        setExpr('Error');
      }
      return;
    }
    setExpr((prev) => (prev === '0' || prev === 'Error' ? key : prev + key));
  };

  const keys = ['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '⌫', '='];

  return (
    <AppFrame theme={theme} title="Citrus Calc" subtitle="Tactile Console Utility" onClose={onClose}>
      <div
        className="mx-auto w-full max-w-sm rounded-[32px] p-6"
        style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
      >
        <div
          className="font-mono-code mb-4 overflow-x-auto rounded-2xl p-5 text-right text-3xl font-bold"
          style={{
            backgroundColor: theme.consoleBg,
            color: theme.consoleInk,
            border: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          {expr}
        </div>
        <div className="grid grid-cols-4 gap-2.5">
          {keys.map((k) => {
            const isEquals = k === '=';
            const isOp = ['/', '*', '-', '+'].includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                className="rounded-2xl py-4 font-display text-lg font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: isEquals ? theme.accent : isOp ? theme.tertiary : theme.bg,
                  color: isEquals ? theme.accentContrast : isOp ? '#141619' : theme.ink,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </AppFrame>
  );
}

export function ClockTimerView({ theme, onClose }: { theme: ThemePalette; onClose: () => void }) {
  const [now, setNow] = useState(() => new Date());
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          soundEngine.playPurchase();
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <AppFrame theme={theme} title="Clock & Timer" subtitle="Ambient Desk Console" onClose={onClose}>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div
          className="flex flex-col items-center justify-center rounded-[32px] p-10 text-center"
          style={{
            backgroundColor: theme.consoleBg,
            color: theme.consoleInk,
            border: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          <div className="text-xs font-semibold opacity-75">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <div className="font-display mt-2 text-6xl font-extrabold tabular-nums">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>
        <div
          className="flex flex-col items-center justify-center gap-5 rounded-[32px] p-10 text-center"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <div className="font-display text-6xl font-extrabold tabular-nums">
            {mins}:{secs}
          </div>
          <div className="flex gap-2">
            {[60, 300, 600].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(v);
                }}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.bg }}
              >
                {v / 60}m
              </button>
            ))}
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="rounded-2xl px-6 py-3 text-sm font-bold"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              {running ? 'Pause' : 'Start Timer'}
            </button>
            <button
              type="button"
              aria-label="Reset timer"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(300);
              }}
              className="rounded-2xl px-4 py-3"
              style={{ backgroundColor: theme.bg }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </AppFrame>
  );
}

export function ChannelManagerView({
  theme,
  channels,
  preferences,
  onMovePage,
  onDeleteChannel,
  onUpdateOsRelease,
  onResetOsRelease,
  onResetChannels,
  onExportWorkspace,
  onClose,
}: {
  theme: ThemePalette;
  channels: ChannelItem[];
  preferences?: OsPreferences;
  onMovePage: (channelId: string, targetPage: number) => void;
  onDeleteChannel?: (channelId: string) => void;
  onUpdateOsRelease?: (version: string, codename: string) => void;
  onResetOsRelease?: () => void;
  onResetChannels: () => void;
  onExportWorkspace: () => void;
  onClose: () => void;
}) {
  const activeRelease = resolveActiveOsRelease(preferences);
  const [draftVersion, setDraftVersion] = useState(activeRelease.version);
  const [draftCodename, setDraftCodename] = useState(activeRelease.codename);

  useEffect(() => {
    setDraftVersion(activeRelease.version);
    setDraftCodename(activeRelease.codename);
  }, [activeRelease.version, activeRelease.codename]);

  return (
    <AppFrame theme={theme} title="Channel Manager" subtitle="Layout, OS Version & Workspace Backup" onClose={onClose}>
      {onUpdateOsRelease && (
        <section
          aria-label="System Version & OS Update"
          className="flex flex-col gap-4 rounded-3xl p-5"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                System Release · {formatOsVersionLabel(activeRelease.version)} · Codename: {activeRelease.codename}
              </div>
              <h2 className="font-display text-lg font-extrabold">OS Version &amp; Update</h2>
            </div>
            {onResetOsRelease && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  onResetOsRelease();
                }}
                className="rounded-xl px-3 py-1.5 text-xs font-bold"
                style={{ backgroundColor: theme.bg, color: theme.inkMuted }}
              >
                Reset to Build ({formatOsVersionLabel(OS_RELEASE.version)})
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              soundEngine.playInstall();
              onUpdateOsRelease(normalizeOsVersion(draftVersion), draftCodename.trim() || OS_RELEASE.codename);
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
          >
            <label className="flex flex-col gap-1 text-xs font-bold sm:col-span-4">
              <span>OS Version</span>
              <input
                type="text"
                aria-label="OS Version"
                value={draftVersion}
                onChange={(e) => setDraftVersion(e.target.value)}
                placeholder="2.6.0"
                className="font-mono-code rounded-xl px-3.5 py-2 text-sm font-semibold outline-none"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold sm:col-span-4">
              <span>Codename</span>
              <input
                type="text"
                aria-label="OS Codename"
                value={draftCodename}
                onChange={(e) => setDraftCodename(e.target.value)}
                placeholder="Star"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold outline-none"
                style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
              />
            </label>
            <div className="sm:col-span-4">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Apply OS Update
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onExportWorkspace}
          className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
          style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
        >
          <Download className="h-4 w-4" />
          Export Workspace JSON
        </button>
        <button
          type="button"
          onClick={onResetChannels}
          className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold"
          style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
        >
          <RotateCcw className="h-4 w-4" />
          Reset Default Channels
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {channels.length === 0 ? (
          <div
            className="col-span-full rounded-2xl p-8 text-center text-sm"
            style={{
              backgroundColor: theme.surfaceElevated,
              border: `1px solid ${theme.surfaceBorder}`,
              color: theme.inkMuted,
            }}
          >
            No apps installed on your Home Menu. Click Reset Default Channels above to bring back the starter apps.
          </div>
        ) : (
          channels.map((ch) => (
            <div
              key={ch.id}
              className="flex items-center justify-between gap-3 rounded-2xl p-4"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <div className="min-w-0">
                <div className="truncate font-display text-base font-bold">{ch.title}</div>
                <div className="text-xs" style={{ color: theme.inkMuted }}>
                  {ch.kind === 'aster' ? 'Installed .ast' : 'Asterisk App'} · Page {ch.page + 1}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPop();
                    onMovePage(ch.id, ch.page === 0 ? 1 : 0);
                  }}
                  className="rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  style={{ backgroundColor: theme.bg }}
                >
                  Move to Page {ch.page === 0 ? '2' : '1'}
                </button>
                {onDeleteChannel && (
                  <button
                    type="button"
                    aria-label={`Delete ${ch.title}`}
                    onClick={() => onDeleteChannel(ch.id)}
                    className="rounded-xl p-2 transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: theme.bg,
                      color: theme.isDark ? '#FF8A5B' : '#C94312',
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </AppFrame>
  );
}
