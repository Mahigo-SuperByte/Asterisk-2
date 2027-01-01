import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CHANNELS } from '../data/defaults';
import { moveChannelToPageEnd, swapChannelSlots } from './channelOrder';

test('swapChannelSlots swaps exact two tiles without pushing neighboring slots', () => {
  const swapped = swapChannelSlots(DEFAULT_CHANNELS, 'esty-studio', 'aster-importer');
  const page0 = swapped.filter((c) => c.page === 0).sort((a, b) => a.order - b.order);

  assert.equal(page0[0].id, 'aster-importer');
  assert.equal(page0[1].id, 'eshop');
  assert.equal(page0[2].id, 'citrus-run');
  assert.equal(page0[3].id, 'esty-studio');
  assert.equal(page0[4].id, 'music-lounge');
  assert.equal(page0[5].id, 'sketch');
});

test('swapChannelSlots works cleanly across pages without shifting unrelated tiles', () => {
  const swapped = swapChannelSlots(DEFAULT_CHANNELS, 'esty-studio', 'notes');
  const newEsty = swapped.find((c) => c.id === 'esty-studio')!;
  const newNotes = swapped.find((c) => c.id === 'notes')!;

  assert.equal(newEsty.page, 1);
  assert.equal(newEsty.order, 0);
  assert.equal(newNotes.page, 0);
  assert.equal(newNotes.order, 0);

  // Page 0 index 1 (eshop) stayed untouched
  const eshop = swapped.find((c) => c.id === 'eshop')!;
  assert.equal(eshop.page, 0);
  assert.equal(eshop.order, 1);
});

test('moveChannelToPageEnd appends to target page and compacts source page', () => {
  const moved = moveChannelToPageEnd(DEFAULT_CHANNELS, 'eshop', 1);
  const movedItem = moved.find((c) => c.id === 'eshop')!;
  assert.equal(movedItem.page, 1);

  const page1 = moved.filter((c) => c.page === 1).sort((a, b) => a.order - b.order);
  assert.equal(page1[page1.length - 1].id, 'eshop');
});

test('DEFAULT_CHANNELS includes Game Packager utility channel', () => {
  const packager = DEFAULT_CHANNELS.find((c) => c.id === 'game-packager');
  assert.ok(packager, 'game-packager channel must exist in DEFAULT_CHANNELS');
  assert.equal(packager.category, 'utility');
  assert.equal(packager.kind, 'builtin');
  assert.equal(packager.title, 'Game Packager');
});
