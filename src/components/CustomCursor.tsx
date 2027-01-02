import { useEffect, useRef } from 'react';
import type { CursorStyleId } from '../types/os';

interface CustomCursorProps {
  enabled: boolean;
  style: CursorStyleId;
  scale: number;
  accent: string;
  secondary: string;
}

interface TrailSegment {
  x: number;
  y: number;
  el: HTMLDivElement;
}

export function CustomCursor({ enabled, style, scale, accent, secondary }: CustomCursorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const rippleSmallRef = useRef<HTMLDivElement>(null);
  const trailContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) {
      document.body.classList.remove('custom-cursor-active');
      return;
    }
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch) {
      document.body.classList.remove('custom-cursor-active');
      return;
    }
    document.body.classList.add('custom-cursor-active');

    let targetX = -100;
    let targetY = -100;
    let x = -100;
    let y = -100;
    let hovering = false;
    let pressed = false;
    let visible = false;
    let rafId = 0;

    // Create a robust ribbon trail of segments locked directly to the cursor path
    const SEGMENT_COUNT = 8;
    const trailSegments: TrailSegment[] = [];
    const container = trailContainerRef.current;
    if (container) {
      container.innerHTML = '';
      for (let i = 0; i < SEGMENT_COUNT; i++) {
        const seg = document.createElement('div');
        seg.className = 'absolute rounded-full pointer-events-none transition-none shadow-sm';
        const size = Math.max(4, Math.round(12 * (1 - i / SEGMENT_COUNT)));
        seg.style.width = `${size}px`;
        seg.style.height = `${size}px`;
        seg.style.backgroundColor = i % 2 === 0 ? accent : secondary;
        seg.style.opacity = `${0.65 * (1 - i / SEGMENT_COUNT)}`;
        seg.style.transform = 'translate(-50%, -50%)';
        container.appendChild(seg);
        trailSegments.push({ x: -100, y: -100, el: seg });
      }
    }

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      visible = true;
      const target = e.target as HTMLElement | null;
      hovering = Boolean(
        target?.closest('button, a, input, select, textarea, [role="button"], [data-hoverable]'),
      );
    };

    const onDown = () => {
      pressed = true;
      const el = rippleSmallRef.current;
      if (el) {
        el.style.transition = 'none';
        el.style.opacity = '0.95';
        el.style.transform = `translate(-50%, -50%) scale(0.2)`;
        requestAnimationFrame(() => {
          if (el) {
            el.style.transition = 'transform 320ms cubic-bezier(0.1, 0.9, 0.2, 1), opacity 320ms ease-out';
            el.style.transform = 'translate(-50%, -50%) scale(2.6)';
            el.style.opacity = '0';
          }
        });
      }
    };

    const onUp = () => {
      pressed = false;
    };

    const onLeave = () => {
      visible = false;
    };

    const startLoop = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(loop);
    };

    const loop = () => {
      const dx = targetX - x;
      const dy = targetY - y;
      x += dx * 0.35;
      y += dy * 0.35;

      if (rootRef.current) {
        rootRef.current.style.opacity = visible ? '1' : '0';
        rootRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
      if (ringRef.current) {
        const hoverScale = hovering ? 1.38 : 1;
        const pressScale = pressed ? 0.84 : 1;
        const finalScale = scale * hoverScale * pressScale;
        const rot = hovering ? (style === 'asterisk-orbit' ? 30 : 0) : 0;
        ringRef.current.style.transform = `translate(-50%, -50%) scale(${finalScale}) rotate(${rot}deg)`;
      }

      // Update trail segments so they follow smoothly behind the cursor
      let curX = x;
      let curY = y;
      trailSegments.forEach((seg, idx) => {
        const speed = 0.35 + idx * 0.04;
        seg.x += (curX - seg.x) * speed;
        seg.y += (curY - seg.y) * speed;
        seg.el.style.transform = `translate3d(${seg.x.toFixed(1)}px, ${seg.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        seg.el.style.opacity = visible ? `${0.65 * (1 - idx / SEGMENT_COUNT)}` : '0';
        curX = seg.x;
        curY = seg.y;
      });

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25 || trailSegments.some(s => Math.abs(x - s.x) > 0.5)) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        rafId = 0;
      }
    };

    const onMoveWrapped = (e: PointerEvent) => {
      onMove(e);
      startLoop();
    };
    const onDownWrapped = () => {
      onDown();
      startLoop();
    };
    const onUpWrapped = () => {
      onUp();
      startLoop();
    };
    const onIframeCursor = (e: Event) => {
      const detail = (e as CustomEvent<{
        phase: 'move' | 'down' | 'up' | 'leave';
        x?: number;
        y?: number;
        interactive?: boolean;
      }>).detail;
      if (!detail) return;
      if (detail.phase === 'move') {
        if (typeof detail.x === 'number' && typeof detail.y === 'number') {
          targetX = detail.x;
          targetY = detail.y;
          visible = true;
          hovering = Boolean(detail.interactive);
        }
      } else if (detail.phase === 'down') {
        if (typeof detail.x === 'number' && typeof detail.y === 'number') {
          targetX = detail.x;
          targetY = detail.y;
          visible = true;
        }
        onDown();
      } else if (detail.phase === 'up') {
        onUp();
      } else if (detail.phase === 'leave') {
        visible = false;
      }
      startLoop();
    };

    window.addEventListener('pointermove', onMoveWrapped, { passive: true });
    window.addEventListener('pointerdown', onDownWrapped, { passive: true });
    window.addEventListener('pointerup', onUpWrapped, { passive: true });
    window.addEventListener('asterisk:cursor', onIframeCursor);
    document.addEventListener('pointerleave', onLeave);

    return () => {
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMoveWrapped);
      window.removeEventListener('pointerdown', onDownWrapped);
      window.removeEventListener('pointerup', onUpWrapped);
      window.removeEventListener('asterisk:cursor', onIframeCursor);
      document.removeEventListener('pointerleave', onLeave);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [enabled, style, scale, accent, secondary]);

  if (!enabled) return null;

  return (
    <>
      <div ref={trailContainerRef} className="pointer-events-none fixed inset-0 z-[9998] hidden md:block" />
      <div
        ref={rootRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[9999] hidden md:block"
        style={{ opacity: 0 }}
      >
        {/* Single crisp click animation ripple circle */}
        <div
          ref={rippleSmallRef}
          className="absolute left-0 top-0 h-12 w-12 rounded-full border-3 shadow-md"
          style={{ borderColor: accent, opacity: 0, transform: 'translate(-50%, -50%) scale(0.2)' }}
        />

        <div
          ref={ringRef}
          className="relative flex items-center justify-center transition-transform duration-150 ease-out"
          style={{ transform: 'translate(-50%, -50%)' }}
        >
          {style === 'wii-pointer' && (
            <svg width="34" height="34" viewBox="0 0 36 36" className="drop-shadow-md">
              <path
                d="M6 4 L29 18 L18 20 L14 31 Z"
                fill={accent}
                stroke="#141619"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <circle cx="24" cy="9" r="3.5" fill={secondary} stroke="#141619" strokeWidth="1.8" />
            </svg>
          )}

          {style === 'citrus-reticle' && (
            <svg width="34" height="34" viewBox="0 0 36 36" className="drop-shadow-md">
              <circle cx="18" cy="18" r="12" fill="rgba(255,255,255,0.22)" stroke={accent} strokeWidth="2.6" />
              <circle cx="18" cy="18" r="4" fill={secondary} stroke="#141619" strokeWidth="1.8" />
              <line x1="18" y1="2" x2="18" y2="8" stroke="#141619" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="18" y1="28" x2="18" y2="34" stroke="#141619" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="2" y1="18" x2="8" y2="18" stroke="#141619" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="28" y1="18" x2="34" y2="18" stroke="#141619" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )}

          {style === 'asterisk-orbit' && (
            <svg width="36" height="36" viewBox="0 0 36 36" className="drop-shadow-md">
              <circle cx="18" cy="18" r="13" fill="rgba(20,22,25,0.16)" stroke={secondary} strokeWidth="2.4" strokeDasharray="6 4" />
              <g stroke={accent} strokeWidth="2.8" strokeLinecap="round">
                <line x1="18" y1="10" x2="18" y2="26" />
                <line x1="11.1" y1="14" x2="24.9" y2="22" />
                <line x1="11.1" y1="22" x2="24.9" y2="14" />
              </g>
            </svg>
          )}
        </div>
      </div>
    </>
  );
}
