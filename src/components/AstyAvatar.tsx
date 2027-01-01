import type { AstyAvatar } from '../types/os';

interface AstyAvatarProps {
  asty: AstyAvatar;
  size?: number;
  className?: string;
  showBackground?: boolean;
  animated?: boolean;
}

function renderAsteriskMark(cx: number, cy: number, r: number, color: string, strokeW: number) {
  return (
    <g stroke={color} strokeWidth={strokeW} strokeLinecap="round">
      <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} />
      <line x1={cx - r * 0.87} y1={cy - r * 0.5} x2={cx + r * 0.87} y2={cy + r * 0.5} />
      <line x1={cx - r * 0.87} y1={cy + r * 0.5} x2={cx + r * 0.87} y2={cy - r * 0.5} />
    </g>
  );
}

export function AstyAvatarSvg({
  asty,
  size = 96,
  className = '',
  showBackground = true,
  animated = false,
}: AstyAvatarProps) {
  const rx = Math.max(12, Math.min(34, asty.cornerRadius ?? 26));
  const spacing = 14 * Math.max(0.7, Math.min(1.3, asty.eyeSpacing ?? 1));
  const smirk = Math.max(0.2, Math.min(1.4, asty.smirkTilt ?? 0.95));

  // Signature left-rotated smirk: pulls UP higher on the LEFT side, stays lower on the RIGHT
  const leftY = 74 - 7 * smirk;
  const ctrlY = 82 + 2 * (1 - smirk * 0.35);
  const rightY = 74 + 3.5 * smirk;
  const mouthPath = `M ${46} ${leftY.toFixed(1)} Q 61 ${ctrlY.toFixed(1)} ${74} ${rightY.toFixed(1)}`;

  const eyeBaseY = 54;
  const leftEyeX = 60 - spacing;
  const rightEyeX = 60 + spacing;
  const eyeHalfH = asty.eyeStyle === 'tall' ? 11 : asty.eyeStyle === 'chill' ? 4.5 : 8;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`${animated ? 'animate-os-float' : ''} ${className}`}
      role="img"
      aria-label={`${asty.name || 'Asty'} avatar`}
    >
      {showBackground && (
        <rect x="2" y="2" width="116" height="116" rx="30" fill={asty.bgColor || '#FFF4D8'} />
      )}

      {/* Subtle shadow under body */}
      <ellipse cx="60" cy="103" rx="28" ry="5" fill="rgba(0,0,0,0.12)" />

      {/* Back accessories (headphones band sits over head nicely) */}
      {asty.accessory === 'headphones' && (
        <g>
          <path
            d="M 21 62 C 21 20, 99 20, 99 62"
            fill="none"
            stroke={asty.accessoryColor}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <rect
            x="14"
            y="50"
            width="14"
            height="28"
            rx="7"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.5"
          />
          <rect
            x="92"
            y="50"
            width="14"
            height="28"
            rx="7"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.5"
          />
          <rect x="18" y="56" width="5" height="16" rx="2.5" fill={asty.secondaryAccessoryColor} />
          <rect x="97" y="56" width="5" height="16" rx="2.5" fill={asty.secondaryAccessoryColor} />
        </g>
      )}

      {/* Main Asty Rounded Square Body */}
      <rect
        x="24"
        y="30"
        width="72"
        height="70"
        rx={rx}
        ry={rx}
        fill={asty.bodyColor}
        stroke={asty.outlineColor}
        strokeWidth="4"
      />

      {/* Crisp glossy top-left highlight (Wii/Switch polish) */}
      <path
        d={`M ${34} ${42} Q ${46} ${36} ${68} ${37}`}
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Cheek blush */}
      {asty.blush && (
        <g opacity="0.34">
          <ellipse cx="40" cy="69" rx="6" ry="3.4" fill="#FF4B6E" />
          <ellipse cx="80" cy="70" rx="6" ry="3.4" fill="#FF4B6E" />
        </g>
      )}

      {/* Eyes: vertical lines */}
      <g stroke={asty.faceColor} strokeWidth="4.6" strokeLinecap="round" fill="none">
        {asty.eyeStyle === 'playful' ? (
          <>
            <line x1={leftEyeX} y1={eyeBaseY - 9} x2={leftEyeX} y2={eyeBaseY + 9} />
            <line x1={rightEyeX} y1={eyeBaseY - 6} x2={rightEyeX} y2={eyeBaseY + 7} />
          </>
        ) : asty.eyeStyle === 'wink' ? (
          <>
            <line x1={leftEyeX} y1={eyeBaseY - 8} x2={leftEyeX} y2={eyeBaseY + 8} />
            <path d={`M ${rightEyeX - 5} ${eyeBaseY} Q ${rightEyeX} ${eyeBaseY - 6} ${rightEyeX + 5} ${eyeBaseY}`} />
          </>
        ) : (
          <>
            <line x1={leftEyeX} y1={eyeBaseY - eyeHalfH} x2={leftEyeX} y2={eyeBaseY + eyeHalfH} />
            <line x1={rightEyeX} y1={eyeBaseY - eyeHalfH} x2={rightEyeX} y2={eyeBaseY + eyeHalfH} />
          </>
        )}
      </g>

      {/* Signature Left-Higher Rotated Smirk Mouth */}
      <path
        d={mouthPath}
        fill="none"
        stroke={asty.faceColor}
        strokeWidth="4.4"
        strokeLinecap="round"
      />

      {/* Accessories */}
      {asty.accessory === 'shades' && (
        <g>
          <rect
            x="33"
            y="45"
            width="24"
            height="17"
            rx="6"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.5"
          />
          <rect
            x="63"
            y="45"
            width="24"
            height="17"
            rx="6"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.5"
          />
          <line x1="57" y1="52" x2="63" y2="52" stroke={asty.accessoryColor} strokeWidth="3.5" />
          <line x1="38" y1="49" x2="45" y2="49" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="68" y1="49" x2="75" y2="49" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {asty.accessory === 'asterisk' && (
        <g>
          <circle
            cx="60"
            cy="24"
            r="14"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
          />
          {renderAsteriskMark(60, 24, 7.2, asty.accessoryColor, 3.2)}
        </g>
      )}

      {asty.accessory === 'hat' && (
        <g>
          <ellipse
            cx="60"
            cy="31"
            rx="42"
            ry="7.5"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
          />
          <path
            d="M 33 30 C 33 12, 87 12, 87 30 Z"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <rect x="34" y="24" width="52" height="5" rx="2" fill={asty.secondaryAccessoryColor} />
        </g>
      )}

      {asty.accessory === 'turban' && (
        <g>
          {/* Woven layered turban */}
          <path
            d="M 22 38 C 20 14, 48 9, 60 12 C 74 9, 100 14, 98 38 C 86 43, 34 43, 22 38 Z"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <path
            d="M 26 28 Q 48 16 64 26 Q 78 16 94 27"
            fill="none"
            stroke={asty.outlineColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M 32 20 Q 60 32 88 20"
            fill="none"
            stroke={asty.secondaryAccessoryColor}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Front jewel/pin */}
          <circle
            cx="60"
            cy="24"
            r="5.5"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.2"
          />
          <circle cx="60" cy="24" r="2" fill={asty.outlineColor} />
        </g>
      )}

      {asty.accessory === 'topi' && (
        <g>
          {/* Sculpted South Asian Topi / Kufi */}
          <path
            d="M 31 32 L 36 16 C 37 12, 83 12, 84 16 L 89 32 Z"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <rect
            x="32"
            y="26"
            width="56"
            height="6"
            rx="2"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="1.8"
          />
          <path
            d="M 42 29 L 47 26 L 52 29 L 57 26 L 62 29 L 67 26 L 72 29 L 77 26"
            fill="none"
            stroke={asty.outlineColor}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      )}

      {asty.accessory === 'crown' && (
        <g>
          <path
            d="M 34 32 L 38 14 L 50 24 L 60 10 L 70 24 L 82 14 L 86 32 Z"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="24" r="3" fill={asty.accessoryColor} />
        </g>
      )}

      {asty.accessory === 'beanie' && (
        <g>
          <path
            d="M 27 34 C 27 12, 93 12, 93 34 Z"
            fill={asty.accessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3.2"
          />
          <rect
            x="24"
            y="28"
            width="72"
            height="10"
            rx="5"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="3"
          />
          <circle
            cx="60"
            cy="12"
            r="6"
            fill={asty.secondaryAccessoryColor}
            stroke={asty.outlineColor}
            strokeWidth="2.8"
          />
        </g>
      )}

      {asty.accessory === 'sprout' && (
        <g>
          <path
            d="M 60 30 Q 60 16 66 13"
            fill="none"
            stroke="#3C6E18"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M 60 22 C 46 18, 42 7, 54 9 C 58 10, 60 16, 60 22 Z"
            fill="#9FD33C"
            stroke={asty.outlineColor}
            strokeWidth="2.6"
          />
          <path
            d="M 62 19 C 75 18, 82 9, 71 7 C 66 6, 62 13, 62 19 Z"
            fill="#C7E85A"
            stroke={asty.outlineColor}
            strokeWidth="2.6"
          />
        </g>
      )}

      {/* Optional mini asterisk brand pin on bottom-right corner */}
      {asty.showAsteriskPin && asty.accessory !== 'asterisk' && (
        <g>
          <circle cx="88" cy="88" r="10.5" fill={asty.secondaryAccessoryColor} stroke={asty.outlineColor} strokeWidth="2.4" />
          {renderAsteriskMark(88, 88, 5, asty.outlineColor, 2.2)}
        </g>
      )}
    </svg>
  );
}

/**
 * Draw the exact user Asty avatar on a Canvas2D context (used live in Citrus Run!).
 */
export function drawAstyOnCanvas(
  ctx: CanvasRenderingContext2D,
  asty: AstyAvatar,
  cx: number,
  cy: number,
  size: number,
  options?: { scaleX?: number; scaleY?: number; facing?: 1 | -1; blink?: boolean },
): void {
  const sx = (options?.scaleX ?? 1) * (options?.facing ?? 1);
  const sy = options?.scaleY ?? 1;
  const s = size / 100;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx * s, sy * s);
  ctx.translate(-60, -65);

  const rx = Math.max(12, Math.min(34, asty.cornerRadius ?? 26));
  const spacing = 14 * Math.max(0.7, Math.min(1.3, asty.eyeSpacing ?? 1));
  const smirk = Math.max(0.2, Math.min(1.4, asty.smirkTilt ?? 0.95));

  // Headphones behind body sides
  if (asty.accessory === 'headphones') {
    ctx.strokeStyle = asty.accessoryColor;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(21, 62);
    ctx.bezierCurveTo(21, 20, 99, 20, 99, 62);
    ctx.stroke();

    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(14, 50, 14, 28, 7);
    ctx.roundRect(92, 50, 14, 28, 7);
    ctx.fill();
    ctx.stroke();
  }

  // Body (Rounded Square)
  ctx.fillStyle = asty.bodyColor;
  ctx.strokeStyle = asty.outlineColor;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.roundRect(24, 30, 72, 70, rx);
  ctx.fill();
  ctx.stroke();

  // Top highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(34, 42);
  ctx.quadraticCurveTo(46, 36, 68, 37);
  ctx.stroke();

  // Blush
  if (asty.blush) {
    ctx.fillStyle = 'rgba(255, 75, 110, 0.34)';
    ctx.beginPath();
    ctx.ellipse(40, 69, 6, 3.4, 0, 0, Math.PI * 2);
    ctx.ellipse(80, 70, 6, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes (Vertical lines)
  const leftEyeX = 60 - spacing;
  const rightEyeX = 60 + spacing;
  const eyeY = 54;
  const halfH = options?.blink ? 1.5 : asty.eyeStyle === 'tall' ? 11 : asty.eyeStyle === 'chill' ? 4.5 : 8;
  ctx.strokeStyle = asty.faceColor;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftEyeX, eyeY - halfH);
  ctx.lineTo(leftEyeX, eyeY + halfH);
  if (asty.eyeStyle === 'wink' && !options?.blink) {
    ctx.moveTo(rightEyeX - 5, eyeY);
    ctx.quadraticCurveTo(rightEyeX, eyeY - 6, rightEyeX + 5, eyeY);
  } else {
    ctx.moveTo(rightEyeX, eyeY - halfH);
    ctx.lineTo(rightEyeX, eyeY + halfH);
  }
  ctx.stroke();

  // Signature Left-Higher Smirk Mouth
  const leftY = 74 - 7 * smirk;
  const ctrlY = 82 + 2 * (1 - smirk * 0.35);
  const rightY = 74 + 3.5 * smirk;
  ctx.beginPath();
  ctx.moveTo(46, leftY);
  ctx.quadraticCurveTo(61, ctrlY, 74, rightY);
  ctx.stroke();

  // Accessories
  if (asty.accessory === 'shades') {
    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(33, 45, 24, 17, 6);
    ctx.roundRect(63, 45, 24, 17, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = asty.accessoryColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(57, 52);
    ctx.lineTo(63, 52);
    ctx.stroke();
  } else if (asty.accessory === 'asterisk') {
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(60, 24, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawAsteriskCanvas(ctx, 60, 24, 7.2, asty.accessoryColor, 3.2);
  } else if (asty.accessory === 'hat') {
    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(60, 31, 42, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(33, 30);
    ctx.bezierCurveTo(33, 12, 87, 12, 87, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.fillRect(34, 24, 52, 5);
  } else if (asty.accessory === 'turban') {
    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(22, 38);
    ctx.bezierCurveTo(20, 14, 48, 9, 60, 12);
    ctx.bezierCurveTo(74, 9, 100, 14, 98, 38);
    ctx.quadraticCurveTo(60, 44, 22, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = asty.secondaryAccessoryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 20);
    ctx.quadraticCurveTo(60, 32, 88, 20);
    ctx.stroke();
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(60, 24, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (asty.accessory === 'topi') {
    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(31, 32);
    ctx.lineTo(36, 16);
    ctx.quadraticCurveTo(60, 11, 84, 16);
    ctx.lineTo(89, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.fillRect(32, 26, 56, 6);
  } else if (asty.accessory === 'crown') {
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, 32);
    ctx.lineTo(38, 14);
    ctx.lineTo(50, 24);
    ctx.lineTo(60, 10);
    ctx.lineTo(70, 24);
    ctx.lineTo(82, 14);
    ctx.lineTo(86, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (asty.accessory === 'beanie') {
    ctx.fillStyle = asty.accessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(27, 34);
    ctx.bezierCurveTo(27, 12, 93, 12, 93, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.beginPath();
    ctx.roundRect(24, 28, 72, 10, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(60, 12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (asty.accessory === 'sprout') {
    ctx.strokeStyle = '#3C6E18';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, 30);
    ctx.quadraticCurveTo(60, 16, 66, 13);
    ctx.stroke();
    ctx.fillStyle = '#9FD33C';
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(52, 14, 9, 5, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C7E85A';
    ctx.beginPath();
    ctx.ellipse(69, 13, 9, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Corner pin
  if (asty.showAsteriskPin && asty.accessory !== 'asterisk') {
    ctx.fillStyle = asty.secondaryAccessoryColor;
    ctx.strokeStyle = asty.outlineColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(88, 88, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawAsteriskCanvas(ctx, 88, 88, 4.8, asty.outlineColor, 2.2);
  }

  ctx.restore();
}

function drawAsteriskCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  lineWidth: number,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.moveTo(cx - r * 0.87, cy - r * 0.5);
  ctx.lineTo(cx + r * 0.87, cy + r * 0.5);
  ctx.moveTo(cx - r * 0.87, cy + r * 0.5);
  ctx.lineTo(cx + r * 0.87, cy - r * 0.5);
  ctx.stroke();
  ctx.restore();
}
