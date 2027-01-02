/**
 * Utility helpers for Game Packager iframe custom cursor bridge and coordinate translation.
 */

export interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Translates child iframe-relative pointer coordinates (x, y) into parent viewport coordinates,
 * clamped within the bounding box of the iframe.
 */
export function translateIframeCursorCoords(
  rect: BoundingBox,
  x: number,
  y: number,
): { x: number; y: number } | null {
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const clampedX = Math.max(0, Math.min(rect.width, x));
  const clampedY = Math.max(0, Math.min(rect.height, y));
  return {
    x: rect.left + clampedX,
    y: rect.top + clampedY,
  };
}

/**
 * Selector used inside sandboxed Aster apps and Game Packager to detect interactive elements for custom cursor expansion.
 */
export const INTERACTIVE_CURSOR_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [data-hoverable], .chip, .win-tab, .blk-btn, .blk-del, .rete-node, .rete-node-del, .drop, .block-item, .blocklyTreeRow, .blocklyDraggable, .blocklyMenuItem';

/**
 * Checks if a class name or tag name should trigger interactive hover expansion in Game Packager.
 */
export function matchesInteractiveCursorTarget(tagOrClass: string): boolean {
  if (!tagOrClass) return false;
  const normalized = tagOrClass.toLowerCase();
  const interactiveTags = ['button', 'a', 'input', 'select', 'textarea'];
  const interactiveClasses = [
    'chip',
    'win-tab',
    'blk-btn',
    'blk-del',
    'rete-node',
    'rete-node-del',
    'drop',
    'block-item',
    'blocklytreerow',
    'blocklydraggable',
    'blocklymenuitem',
  ];
  return (
    interactiveTags.includes(normalized) ||
    interactiveClasses.some((c) => normalized.includes(c))
  );
}

/**
 * Returns the CSS rule injected into child iframes to hide the system cursor when custom cursor is active.
 */
export function getCustomCursorHiddenRule(enabled: boolean, isTouch = false): string {
  if (enabled && !isTouch) {
    return '*, *::before, *::after { cursor: none !important; }';
  }
  return '';
}
