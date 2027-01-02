import test from 'node:test';
import assert from 'node:assert/strict';
import {
  translateIframeCursorCoords,
  matchesInteractiveCursorTarget,
  getCustomCursorHiddenRule,
  INTERACTIVE_CURSOR_SELECTOR,
} from './gamePackagerBridge';

test('translateIframeCursorCoords translates and clamps coordinates correctly', () => {
  const rect = { left: 100, top: 200, width: 800, height: 600 };

  // Center coordinate
  const center = translateIframeCursorCoords(rect, 400, 300);
  assert.deepEqual(center, { x: 500, y: 500 });

  // Negative coordinates are clamped to 0
  const clampedMin = translateIframeCursorCoords(rect, -50, -20);
  assert.deepEqual(clampedMin, { x: 100, y: 200 });

  // Overflow coordinates are clamped to width / height
  const clampedMax = translateIframeCursorCoords(rect, 950, 700);
  assert.deepEqual(clampedMax, { x: 900, y: 800 });

  // Invalid non-numeric or infinite values return null
  assert.equal(translateIframeCursorCoords(rect, NaN, 100), null);
  assert.equal(translateIframeCursorCoords(rect, 100, Infinity), null);
});

test('matchesInteractiveCursorTarget detects buttons, tabs, chips, blocks, and Blockly nodes', () => {
  assert.equal(matchesInteractiveCursorTarget('button'), true);
  assert.equal(matchesInteractiveCursorTarget('input'), true);
  assert.equal(matchesInteractiveCursorTarget('select'), true);
  assert.equal(matchesInteractiveCursorTarget('textarea'), true);
  assert.equal(matchesInteractiveCursorTarget('win-tab active'), true);
  assert.equal(matchesInteractiveCursorTarget('blk-btn'), true);
  assert.equal(matchesInteractiveCursorTarget('rete-node'), true);
  assert.equal(matchesInteractiveCursorTarget('blocklyDraggable'), true);

  // Non-interactive background elements
  assert.equal(matchesInteractiveCursorTarget('div'), false);
  assert.equal(matchesInteractiveCursorTarget('card'), false);
  assert.equal(matchesInteractiveCursorTarget('workspace'), false);
});

test('getCustomCursorHiddenRule enforces cursor: none !important for desktop pointer and disables on touch', () => {
  assert.equal(
    getCustomCursorHiddenRule(true, false),
    '*, *::before, *::after { cursor: none !important; }',
  );
  // Disabled on touch devices so touch interactions are native
  assert.equal(getCustomCursorHiddenRule(true, true), '');
  // Disabled when user turns off custom cursor in settings
  assert.equal(getCustomCursorHiddenRule(false, false), '');
});

test('INTERACTIVE_CURSOR_SELECTOR covers all Game Packager interactive classes and native controls', () => {
  assert.ok(INTERACTIVE_CURSOR_SELECTOR.includes('.win-tab'));
  assert.ok(INTERACTIVE_CURSOR_SELECTOR.includes('.blk-btn'));
  assert.ok(INTERACTIVE_CURSOR_SELECTOR.includes('.rete-node'));
  assert.ok(INTERACTIVE_CURSOR_SELECTOR.includes('.blocklyDraggable'));
  assert.ok(INTERACTIVE_CURSOR_SELECTOR.includes('button'));
});
