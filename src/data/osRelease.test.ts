import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OS_RELEASE,
  formatOsVersionLabel,
  normalizeOsVersion,
  resolveActiveOsRelease,
} from './osRelease';

test('OS_RELEASE defaults to 2.7.0 Codename Star', () => {
  assert.equal(OS_RELEASE.version, '2.7.0');
  assert.equal(OS_RELEASE.codename, 'Star');
  assert.equal(formatOsVersionLabel(OS_RELEASE.version), 'v2.7.0');
  assert.equal(normalizeOsVersion('  v2.7.1  '), '2.7.1');
});

test('resolveActiveOsRelease applies manual update when base matches current build', () => {
  const updated = resolveActiveOsRelease({
    osBaseVersion: OS_RELEASE.version,
    osVersion: 'v2.7.0',
    osCodename: 'Nova',
  });
  assert.equal(updated.version, '2.7.0');
  assert.equal(updated.codename, 'Nova');
});

test('resolveActiveOsRelease adopts new build release when codebase OS version updates', () => {
  const nextBuild = {
    name: 'Asterisk 2',
    version: '2.8.0',
    codename: 'Comet',
    buildDate: '2027-02-01',
  };
  const resolved = resolveActiveOsRelease(
    {
      osBaseVersion: '2.6.0',
      osVersion: '2.6.5',
      osCodename: 'Custom',
    },
    nextBuild,
  );
  assert.equal(resolved.version, '2.8.0');
  assert.equal(resolved.codename, 'Comet');
});
