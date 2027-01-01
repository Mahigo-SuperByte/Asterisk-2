import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, Sparkles, Timer, Trash2, X } from 'lucide-react';
import type { AstyAvatar } from '../types/os';
import type { ThemePalette } from '../data/defaults';
import { drawAstyOnCanvas } from './AstyAvatar';
import { computePhotoRollLayout, sanitizeDownloadFilename } from '../utils/photoRollExport';
import { soundEngine } from '../audio/soundEngine';

type BackdropId = 'citrus-burst' | 'star-plaza' | 'mosambi-meadow' | 'carbon-studio' | 'polka-cream';
type PoseId = 'classic' | 'cheer' | 'tilt' | 'wink';
type FrameId = 'polaroid' | 'star-card' | 'clean';
type StickerId = 'stars' | 'citrus' | 'badge-2' | 'notes' | 'hearts';

interface SavedPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  createdAt: string;
}

const BACKDROPS: Array<{ id: BackdropId; label: string; swatch: string }> = [
  { id: 'citrus-burst', label: 'Citrus Burst', swatch: '#FF6B1A' },
  { id: 'star-plaza', label: 'Star Plaza', swatch: '#202642' },
  { id: 'mosambi-meadow', label: 'Mosambi Meadow', swatch: '#9FD33C' },
  { id: 'carbon-studio', label: 'Carbon Studio', swatch: '#141619' },
  { id: 'polka-cream', label: 'Cream Polka', swatch: '#FFF4D8' },
];

const POSES: Array<{ id: PoseId; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'cheer', label: 'Big Cheer' },
  { id: 'tilt', label: 'Cool Tilt' },
  { id: 'wink', label: 'Starry Wink' },
];

const FRAMES: Array<{ id: FrameId; label: string }> = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'star-card', label: 'Star Card' },
  { id: 'clean', label: 'Full Frame' },
];

const STICKERS: Array<{ id: StickerId; label: string }> = [
  { id: 'stars', label: '4-Point Stars' },
  { id: 'citrus', label: 'Citrus Slices' },
  { id: 'badge-2', label: 'Badge 2' },
  { id: 'notes', label: 'Music Notes' },
  { id: 'hearts', label: 'Blush Hearts' },
];

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.36;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCitrusSlice(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rind: string, pulp: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = rind;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pulp;
  for (let i = 0; i < 6; i += 1) {
    const a0 = (i * Math.PI) / 3 + 0.1;
    const a1 = ((i + 1) * Math.PI) / 3 - 0.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.74, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPhotoBoothScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  params: {
    asty: AstyAvatar;
    backdrop: BackdropId;
    pose: PoseId;
    frame: FrameId;
    stickers: StickerId[];
    caption: string;
  },
) {
  const { asty, backdrop, pose, frame, stickers, caption } = params;
  ctx.clearRect(0, 0, w, h);

  // Outer card background for Polaroid / Star Card
  const padX = frame === 'polaroid' ? 28 : frame === 'star-card' ? 22 : 0;
  const padTop = frame === 'polaroid' ? 26 : frame === 'star-card' ? 22 : 0;
  const padBottom = frame === 'polaroid' ? 84 : frame === 'star-card' ? 62 : 0;

  if (frame === 'polaroid') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  } else if (frame === 'star-card') {
    ctx.fillStyle = '#141619';
    ctx.fillRect(0, 0, w, h);
  }

  const innerX = padX;
  const innerY = padTop;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBottom;

  ctx.save();
  ctx.beginPath();
  if (frame === 'clean') {
    ctx.rect(innerX, innerY, innerW, innerH);
  } else {
    ctx.roundRect(innerX, innerY, innerW, innerH, 20);
  }
  ctx.clip();

  // Backdrop
  if (backdrop === 'citrus-burst') {
    const grad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
    grad.addColorStop(0, '#FFE3A8');
    grad.addColorStop(0.55, '#FFB15E');
    grad.addColorStop(1, '#FF6B1A');
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    // Sunburst rays
    const cx = innerX + innerW / 2;
    const cy = innerY + innerH * 0.56;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 12; i += 1) {
      const a0 = (i * Math.PI) / 6;
      const a1 = a0 + Math.PI / 14;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, innerW, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (backdrop === 'star-plaza') {
    const grad = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
    grad.addColorStop(0, '#161B33');
    grad.addColorStop(1, '#312A5C');
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY, innerW, innerH);
    for (let i = 0; i < 18; i += 1) {
      const sx = innerX + ((i * 89 + 31) % Math.max(1, innerW));
      const sy = innerY + ((i * 67 + 19) % Math.max(1, innerH));
      drawFourPointStar(ctx, sx, sy, i % 3 === 0 ? 11 : 6, i % 2 === 0 ? '#F4D03F' : '#FFFFFF');
    }
  } else if (backdrop === 'mosambi-meadow') {
    const grad = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
    grad.addColorStop(0, '#E9F8CE');
    grad.addColorStop(1, '#B7E663');
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.fillStyle = '#8BC42B';
    ctx.beginPath();
    ctx.ellipse(innerX + innerW * 0.25, innerY + innerH * 0.96, innerW * 0.48, innerH * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(innerX + innerW * 0.78, innerY + innerH * 0.98, innerW * 0.45, innerH * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (backdrop === 'carbon-studio') {
    const grad = ctx.createRadialGradient(
      innerX + innerW / 2,
      innerY + innerH * 0.48,
      20,
      innerX + innerW / 2,
      innerY + innerH * 0.48,
      innerW * 0.65,
    );
    grad.addColorStop(0, '#363A43');
    grad.addColorStop(1, '#141619');
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY, innerW, innerH);
  } else {
    ctx.fillStyle = asty.bgColor || '#FFF4D8';
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.fillStyle = 'rgba(255, 107, 26, 0.14)';
    for (let x = innerX + 24; x < innerX + innerW; x += 48) {
      for (let y = innerY + 24; y < innerY + innerH; y += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Stage floor shadow
  const astyCenterX = innerX + innerW / 2;
  const astyBaseY = innerY + innerH * 0.56;
  ctx.fillStyle = 'rgba(17, 19, 21, 0.2)';
  ctx.beginPath();
  ctx.ellipse(astyCenterX, innerY + innerH * 0.85, 92, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Compute pose-adjusted Asty
  const boothAsty: AstyAvatar =
    pose === 'wink'
      ? { ...asty, eyeStyle: 'wink', smirkTilt: 0.95 }
      : pose === 'cheer'
        ? { ...asty, smirkTilt: 1.0, blush: true }
        : asty;

  ctx.save();
  if (pose === 'tilt') {
    ctx.translate(astyCenterX, astyBaseY);
    ctx.rotate(-0.14);
    drawAstyOnCanvas(ctx, boothAsty, 0, 0, 210);
  } else if (pose === 'cheer') {
    drawAstyOnCanvas(ctx, boothAsty, astyCenterX, astyBaseY - 14, 218, { scaleX: 1.04, scaleY: 0.97 });
  } else {
    drawAstyOnCanvas(ctx, boothAsty, astyCenterX, astyBaseY, 212);
  }
  ctx.restore();

  // Toggleable stickers
  if (stickers.includes('stars')) {
    drawFourPointStar(ctx, innerX + 64, innerY + 68, 22, '#F4D03F');
    drawFourPointStar(ctx, innerX + innerW - 68, innerY + 76, 18, '#FFFFFF');
    drawFourPointStar(ctx, innerX + innerW - 88, innerY + innerH - 64, 15, '#F4D03F');
  }
  if (stickers.includes('citrus')) {
    drawCitrusSlice(ctx, innerX + 76, innerY + innerH - 68, 28, '#FF6B1A', '#FFA84C');
    drawCitrusSlice(ctx, innerX + innerW - 72, innerY + 72, 24, '#9FD33C', '#C9EE79');
  }
  if (stickers.includes('badge-2')) {
    const bx = innerX + innerW - 76;
    const by = innerY + innerH - 74;
    ctx.fillStyle = '#FF6B1A';
    ctx.beginPath();
    ctx.roundRect(bx, by, 44, 44, 12);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "Atkinson Hyperlegible", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2', bx + 22, by + 23);
  }
  if (stickers.includes('notes')) {
    ctx.fillStyle = backdrop === 'star-plaza' || backdrop === 'carbon-studio' ? '#F4D03F' : '#141619';
    ctx.font = '700 32px sans-serif';
    ctx.fillText('♪', innerX + 48, innerY + innerH * 0.45);
    ctx.fillText('♫', innerX + innerW - 78, innerY + innerH * 0.42);
  }
  if (stickers.includes('hearts')) {
    ctx.fillStyle = '#FF5D8F';
    ctx.font = '700 28px sans-serif';
    ctx.fillText('♥', innerX + 60, innerY + 115);
    ctx.fillText('♥', innerX + innerW - 76, innerY + innerH * 0.56);
  }

  ctx.restore();

  // Caption bar on framed shots
  if (frame === 'polaroid' || frame === 'star-card') {
    ctx.fillStyle = frame === 'polaroid' ? '#141619' : '#FFFFFF';
    ctx.font = '700 18px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption.slice(0, 34) || `${asty.name || 'My Asty'} · Star OS`, padX + 4, h - padBottom / 2);

    ctx.fillStyle = frame === 'polaroid' ? '#6D727A' : '#F4D03F';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('ASTERISK 2 · STAR', w - padX - 4, h - padBottom / 2);
  }
}

export function AstyPhotoBoothView({
  theme,
  asty,
  userId,
  onSaveFile,
  onClose,
}: {
  theme: ThemePalette;
  asty: AstyAvatar;
  userId: string;
  onSaveFile?: (payload: { name: string; dataUrl: string }) => void;
  onClose: () => void;
}) {
  const storageKey = `asterisk:photobooth:${userId}`;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [backdrop, setBackdrop] = useState<BackdropId>('citrus-burst');
  const [pose, setPose] = useState<PoseId>('classic');
  const [frame, setFrame] = useState<FrameId>('polaroid');
  const [stickers, setStickers] = useState<StickerId[]>(['stars', 'badge-2']);
  const [caption, setCaption] = useState(`${asty.name || 'My Asty'} · Star OS`);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [photos, setPhotos] = useState<SavedPhoto[]>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedPhoto[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const isDark = theme.isDark;
  const glassCardClass = isDark ? 'liquid-glass-dark' : 'liquid-glass';
  const glassBtnClass = isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass';

  const renderPreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPhotoBoothScene(ctx, canvas.width, canvas.height, {
      asty,
      backdrop,
      pose,
      frame,
      stickers,
      caption,
    });
  }, [asty, backdrop, pose, frame, stickers, caption]);

  useEffect(() => {
    renderPreview();
  }, [renderPreview]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(photos.slice(0, 12)));
    } catch {
      // ignore quota errors
    }
  }, [photos, storageKey]);

  const capturePhoto = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPreview();
    soundEngine.playInstall();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 240);

    const dataUrl = canvas.toDataURL('image/png');
    const photoCaption = caption.trim() || `${asty.name || 'Asty'} Snap`;
    const shot: SavedPhoto = {
      id: `snap-${Date.now()}`,
      dataUrl,
      caption: photoCaption,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setPhotos((prev) => [shot, ...prev].slice(0, 12));
    onSaveFile?.({ name: `${photoCaption}.png`, dataUrl });
  }, [asty.name, caption, onSaveFile, renderPreview]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      capturePhoto();
      return;
    }
    soundEngine.playPop();
    const id = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 750);
    return () => window.clearTimeout(id);
  }, [countdown, capturePhoto]);

  const toggleSticker = (id: StickerId) => {
    soundEngine.playPop();
    setStickers((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const downloadPng = (url: string, name: string) => {
    soundEngine.playSelect();
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(name, 'png');
    a.click();
  };

  const downloadPhotoRoll = () => {
    if (photos.length === 0) return;
    soundEngine.playSelect();
    const tileW = 420;
    const tileH = Math.round((440 / 560) * tileW);
    const layout = computePhotoRollLayout(photos.length, tileW, tileH);
    const sheet = document.createElement('canvas');
    sheet.width = layout.width;
    sheet.height = layout.height;
    const ctx = sheet.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFF9EC';
    ctx.fillRect(0, 0, layout.width, layout.height);
    ctx.fillStyle = '#141619';
    ctx.font = '800 22px system-ui';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ASTERISK 2 · ASTY PHOTO ROLL', 28, 38);
    ctx.fillStyle = '#FF6B1A';
    ctx.font = '800 14px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(`${photos.length} ${photos.length === 1 ? 'SHOT' : 'SHOTS'}`, layout.width - 28, 38);

    let completed = 0;
    photos.forEach((shot, idx) => {
      const tile = layout.tiles[idx];
      const img = new Image();
      img.onload = img.onerror = () => {
        if (tile) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(tile.x - 6, tile.y - 6, tile.width + 12, tile.height + 40, 16);
          ctx.fill();
          if (img.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(tile.x, tile.y, tile.width, tile.height, 12);
            ctx.clip();
            ctx.drawImage(img, tile.x, tile.y, tile.width, tile.height);
            ctx.restore();
          }
          ctx.fillStyle = '#141619';
          ctx.font = '700 14px system-ui';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(shot.caption.slice(0, 32), tile.x + 4, tile.y + tile.height + 16);
        }
        completed += 1;
        if (completed === photos.length) {
          ctx.fillStyle = '#58606A';
          ctx.font = '700 12px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('ASTERISK 2: STAR · ASTY PHOTO BOOTH', layout.width / 2, layout.height - 20);
          const rollDataUrl = sheet.toDataURL('image/png');
          downloadPng(rollDataUrl, 'asty-photo-roll.png');
          onSaveFile?.({ name: 'asty-photo-roll.png', dataUrl: rollDataUrl });
        }
      };
      img.src = shot.dataUrl;
    });
  };

  return (
    <div
      className="relative flex min-h-screen w-full flex-col overflow-hidden p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 animate-os-enter">
        <header className={`${glassCardClass} flex flex-wrap items-center justify-between gap-4 rounded-[28px] px-5 py-4 md:px-6`}>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
              Starter Pack Studio · Live Asty Camera
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              Asty Photo Booth
            </h1>
          </div>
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
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Live Viewfinder & Shutter */}
          <div className={`${glassCardClass} flex flex-col items-center gap-4 rounded-[30px] p-5 lg:col-span-6`}>
            <div className="relative w-full overflow-hidden rounded-2xl shadow-xl">
              <canvas
                ref={canvasRef}
                width={560}
                height={440}
                className="block h-auto w-full"
              />
              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[2px]">
                  <span className="font-display text-7xl font-black text-white drop-shadow-lg">
                    {countdown}
                  </span>
                </div>
              )}
              {flash && <div className="pointer-events-none absolute inset-0 bg-white/90 transition-opacity" />}
            </div>

            <div className="flex w-full flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={capturePhoto}
                disabled={countdown !== null}
                className="btn-3d btn-3d-accent flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                Snap Photo
              </button>
              <button
                type="button"
                onClick={() => setCountdown(3)}
                disabled={countdown !== null}
                className="btn-3d btn-3d-dark flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold whitespace-nowrap disabled:opacity-60"
              >
                <Timer className="h-4 w-4" />
                3s Timer
              </button>
              <button
                type="button"
                onClick={() => {
                  const canvas = canvasRef.current;
                  if (canvas) downloadPng(canvas.toDataURL('image/png'), caption);
                }}
                aria-label="Download current viewfinder PNG"
                className={`${glassBtnClass} flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-sm font-bold whitespace-nowrap`}
              >
                <Download className="h-4 w-4" />
                PNG
              </button>
            </div>
          </div>

          {/* Right: Scene, Pose, Stickers & Caption */}
          <div className={`${glassCardClass} flex flex-col gap-5 rounded-[30px] p-6 lg:col-span-6`}>
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: theme.inkMuted }}>
                Backdrop Scene
              </div>
              <div className="flex flex-wrap gap-2">
                {BACKDROPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      setBackdrop(b.id);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      backdrop === b.id ? 'btn-3d btn-3d-dark' : glassBtnClass
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: b.swatch }} />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: theme.inkMuted }}>
                  Asty Pose
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {POSES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setPose(p.id);
                      }}
                      className={`rounded-xl px-3 py-2 text-xs font-bold ${
                        pose === p.id ? 'btn-3d btn-3d-accent' : glassBtnClass
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: theme.inkMuted }}>
                  Photo Frame
                </div>
                <div className="flex flex-wrap gap-2">
                  {FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playPop();
                        setFrame(f.id);
                      }}
                      className={`rounded-xl px-3 py-2 text-xs font-bold ${
                        frame === f.id ? 'btn-3d btn-3d-dark' : glassBtnClass
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: theme.inkMuted }}>
                <Sparkles className="h-3.5 w-3.5" />
                Stickers &amp; Props
              </div>
              <div className="flex flex-wrap gap-2">
                {STICKERS.map((s) => {
                  const active = stickers.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSticker(s.id)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold ${
                        active ? 'btn-3d btn-3d-accent' : glassBtnClass
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex flex-col gap-1.5 text-xs font-bold">
              <span style={{ color: theme.inkMuted }}>Photo Caption</span>
              <input
                type="text"
                maxLength={34}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a photo caption..."
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold outline-none"
                style={{
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.78)',
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              />
            </label>
          </div>
        </div>

        {/* Bottom Photo Roll */}
        <section className={`${glassCardClass} rounded-[28px] p-5`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold">
                Photo Roll ({photos.length})
              </h2>
              {photos.length > 0 && (
                <span className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                  Saved locally in Star OS
                </span>
              )}
            </div>
            {photos.length > 0 && (
              <button
                type="button"
                onClick={downloadPhotoRoll}
                className="btn-3d btn-3d-accent flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download Photo Roll
              </button>
            )}
          </div>

          {photos.length === 0 ? (
            <p className="text-sm" style={{ color: theme.inkMuted }}>
              No snapshots yet — press <strong>Snap Photo</strong> or <strong>3s Timer</strong> to save your first Asty photo!
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {photos.map((shot) => (
                <div
                  key={shot.id}
                  className="overflow-hidden rounded-2xl p-2"
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)',
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  <img
                    src={shot.dataUrl}
                    alt={shot.caption}
                    className="aspect-[560/440] w-full rounded-xl object-cover"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{shot.caption}</div>
                      <div className="text-[10px]" style={{ color: theme.inkMuted }}>
                        {shot.createdAt}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Download ${shot.caption}`}
                        onClick={() => downloadPng(shot.dataUrl, shot.caption)}
                        className="rounded-lg p-1.5 hover:bg-black/10"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${shot.caption}`}
                        onClick={() => {
                          soundEngine.playBack();
                          setPhotos((prev) => prev.filter((p) => p.id !== shot.id));
                        }}
                        className="rounded-lg p-1.5 text-[#C94312] hover:bg-black/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
