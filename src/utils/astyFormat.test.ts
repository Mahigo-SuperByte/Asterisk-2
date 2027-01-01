import test from 'node:test';
import assert from 'node:assert/strict';
import type { AstyAvatar } from '../types/os.ts';
import { computeMouthGeometry, parseAty, serializeAty } from './astyFormat.ts';

const SAMPLE_ASTY: AstyAvatar = {
  name: 'Zesty Smirk',
  bodyColor: '#FF6B1A',
  bgColor: '#FFF4D8',
  faceColor: '#141619',
  outlineColor: '#141619',
  accessory: 'turban',
  accessoryColor: '#3C6E18',
  secondaryAccessoryColor: '#F4D03F',
  eyeStyle: 'tall',
  eyeSpacing: 1.1,
  smirkTilt: 1.05,
  mouthOffsetX: -6,
  mouthRotation: 16,
  cornerRadius: 24,
  blush: true,
  showAsteriskPin: true,
};

test('serializeAty and parseAty round-trip all Asty fields including mouth offset and rotation', () => {
  const raw = serializeAty(SAMPLE_ASTY);
  assert.match(raw, /^# ASTERISK-ATY\/1\.0/m);
  assert.match(raw, /@checksum: aty-[0-9a-f]{16}/);

  const parsed = parseAty(raw);
  assert.equal(parsed.error, null);
  assert.equal(parsed.warnings.length, 0);
  assert.deepEqual(parsed.asty, SAMPLE_ASTY);
});

test('parseAty warns when checksum is tampered', () => {
  const raw = serializeAty(SAMPLE_ASTY).replace('#FF6B1A', '#9FD33C');
  const parsed = parseAty(raw);
  assert.equal(parsed.error, null);
  assert.ok(parsed.warnings.some((w) => /checksum mismatch/i.test(w)));
  assert.equal(parsed.asty?.bodyColor, '#9FD33C');
});

test('parseAty rejects invalid header and empty content', () => {
  assert.ok(parseAty('').error);
  assert.ok(parseAty('hello world').error);
});

test('parseAty supports legacy JSON fallback with warning', () => {
  const legacy = JSON.stringify(SAMPLE_ASTY);
  const parsed = parseAty(legacy);
  assert.equal(parsed.error, null);
  assert.ok(parsed.warnings.some((w) => /legacy json/i.test(w)));
  assert.equal(parsed.asty?.name, SAMPLE_ASTY.name);
});

test('computeMouthGeometry pushes rotated smirk down to avoid colliding with tall eyes', () => {
  const geom = computeMouthGeometry({
    eyeStyle: 'tall',
    smirkTilt: 1.4,
    mouthOffsetX: -10,
    mouthRotation: 25,
  });

  // Left corner lifts higher than right corner on positive rotation
  assert.ok(geom.startY < geom.endY);
  // Strict clearance below bottom of tall eyes (y = 54 + 11 = 65)
  assert.ok(geom.eyeClearance >= 4.49, `Expected >= 4.5px clearance, got ${geom.eyeClearance}`);
  assert.equal(geom.wasClampedForEye, true);
  // Stays inside rounded square body horizontally (x: 24..96)
  assert.ok(Math.min(geom.startX, geom.endX) >= 31.5);
  assert.ok(Math.max(geom.startX, geom.endX) <= 88.5);
});
