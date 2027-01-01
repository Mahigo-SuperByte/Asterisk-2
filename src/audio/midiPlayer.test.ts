import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { parseMidi } from './midiPlayer.ts';

test('parseMidi parses Artisan Chic (mahigo-artisan_runway) accurately', () => {
  const bytes = fs.readFileSync('public/assets/aistudio/mahigo-artisan_runway_3af7b61f.mid');
  const parsed = parseMidi(bytes);

  assert.equal(parsed.format, 0);
  assert.equal(parsed.division, 480);
  assert.equal(parsed.bpm, 122);
  assert.equal(parsed.notes.length, 380);

  const channels = new Set(parsed.notes.map((n) => n.channel));
  assert.ok(channels.has(0)); // Electric Piano
  assert.ok(channels.has(1)); // Fingered Bass
  assert.ok(channels.has(2)); // Lead Synth
  assert.ok(channels.has(9)); // Drums

  // 8 full bars at 122 BPM in 4/4 = 32 * (60/122) ≈ 15.7377s
  const expectedLoop = (32 * 60) / 122;
  assert.ok(Math.abs(parsed.loopDurationSec - expectedLoop) < 0.01);
});

test('parseMidi parses Market (mahigo-market) accurately', () => {
  const bytes = fs.readFileSync('public/assets/aistudio/mahigo-market_64e56d42.mid');
  const parsed = parseMidi(bytes);

  assert.equal(parsed.format, 0);
  assert.equal(parsed.division, 480);
  assert.equal(parsed.bpm, 106);
  assert.equal(parsed.notes.length, 320);

  const programs = new Set(parsed.notes.filter((n) => n.channel !== 9).map((n) => n.program));
  assert.ok(programs.has(10)); // Music Box
  assert.ok(programs.has(33)); // Fingered Bass
  assert.ok(programs.has(4)); // Electric Piano
});

test('parseMidi parses Inside of Community Bakery (mahigo-bakery_waltz) accurately', () => {
  const bytes = fs.readFileSync('public/assets/aistudio/mahigo-bakery_waltz_f8fcb016.mid');
  const parsed = parseMidi(bytes);

  assert.equal(parsed.format, 0);
  assert.equal(parsed.division, 480);
  assert.equal(parsed.bpm, 108);
  assert.equal(parsed.notes.length, 244);

  const programs = new Set(parsed.notes.filter((n) => n.channel !== 9).map((n) => n.program));
  assert.ok(programs.has(10)); // Music Box
  assert.ok(programs.has(33)); // Fingered Bass
  assert.ok(programs.has(4)); // Electric Piano
});

test('parseMidi parses Mahigo MyLife Plaza (mahigo-plaza) accurately', () => {
  const bytes = fs.readFileSync('public/assets/aistudio/mahigo-plaza_3a37f9b0.mid');
  const parsed = parseMidi(bytes);

  assert.equal(parsed.format, 0);
  assert.equal(parsed.division, 480);
  assert.equal(parsed.bpm, 112);
  assert.equal(parsed.notes.length, 292);

  const programs = new Set(parsed.notes.filter((n) => n.channel !== 9).map((n) => n.program));
  assert.ok(programs.has(12)); // Marimba
  assert.ok(programs.has(33)); // Fingered Bass
  assert.ok(programs.has(4)); // Electric Piano
});

test('parseMidi rejects invalid header', () => {
  assert.throws(() => parseMidi(new Uint8Array(20)), /MThd/);
});
