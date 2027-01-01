import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSandboxedSrcDoc,
  computeAsterChecksum,
  createAsterArchive,
  inspectArchiveSecurity,
  parseAmd,
  parseAsterArchive,
  serializeAmd,
  serializeAsterArchive,
} from './asterFormat';

test('serializeAmd and parseAmd round-trip core metadata fields', () => {
  const amd = serializeAmd({
    id: 'Citrus Clock!',
    title: 'Citrus Clock',
    version: '2.1.0',
    author: 'Asterisk Team',
    category: 'utility',
    accent: '#9fd33c',
    icon: 'clock',
    permissions: ['sandbox-scripts'],
    description: 'Minimal desk clock in Citrus palette.',
    price: 120,
  });

  const { metadata, warnings } = parseAmd(amd);
  assert.equal(warnings.length, 0);
  assert.equal(metadata.id, 'citrus-clock');
  assert.equal(metadata.title, 'Citrus Clock');
  assert.equal(metadata.version, '2.1.0');
  assert.equal(metadata.category, 'utility');
  assert.equal(metadata.accent, '#9FD33C');
  assert.equal(metadata.price, 120);
});

test('createAsterArchive and parseAsterArchive preserve HTML and checksum', () => {
  const html = '<!doctype html><html><head><title>Hi</title></head><body><h1>Zest</h1></body></html>';
  const archive = createAsterArchive({
    metadata: {
      id: 'zest-hello',
      title: 'Zest Hello',
      version: '1.0.0',
      author: 'Tester',
      category: 'app',
      accent: '#ff6b1a',
      icon: 'sparkles',
      permissions: ['sandbox-scripts'],
      description: 'Sample hello world app.',
    },
    html,
  });

  const serialized = serializeAsterArchive(archive);
  const parsed = parseAsterArchive(serialized);
  assert.equal(parsed.error, null);
  assert.ok(parsed.archive);
  assert.equal(parsed.archive.checksum, computeAsterChecksum(html));
  assert.equal(parsed.archive.metadata.title, 'Zest Hello');
  assert.equal(parsed.archive.data, html);
});

test('parseAsterArchive rejects invalid JSON or wrong format header', () => {
  const badJson = parseAsterArchive('{not valid json');
  assert.equal(badJson.archive, null);
  assert.ok(badJson.error);

  const wrongFormat = parseAsterArchive(
    JSON.stringify({ format: 'ZIP/1.0', data: '<h1>Nope</h1>', amdRaw: '@title: Nope' }),
  );
  assert.equal(wrongFormat.archive, null);
  assert.match(wrongFormat.error ?? '', /Unsupported Aster format/i);
});

test('parseAsterArchive warns on checksum mismatch when payload is tampered', () => {
  const archive = createAsterArchive({
    metadata: {
      id: 'tamper-check',
      title: 'Tamper Check',
      version: '1.0.0',
      author: 'QA',
      category: 'utility',
      accent: '#F4D03F',
      icon: 'shield',
      permissions: ['sandbox-scripts'],
      description: 'Checksum verification.',
    },
    html: '<h1>Original</h1>',
  });
  const tampered = { ...archive, data: '<h1>Changed</h1>' };
  const parsed = parseAsterArchive(JSON.stringify(tampered));
  assert.ok(parsed.archive);
  assert.ok(parsed.warnings.some((w) => w.toLowerCase().includes('checksum')));
});

test('buildSandboxedSrcDoc injects strict CSP meta tag', () => {
  const wrapped = buildSandboxedSrcDoc('<!doctype html><html><head></head><body>Hi</body></html>');
  assert.match(wrapped, /Content-Security-Policy/);
  assert.match(wrapped, /connect-src 'none'/);
  assert.match(wrapped, /default-src 'none'/);
});

test('inspectArchiveSecurity verifies checksum and flags external URLs', () => {
  const archive = createAsterArchive({
    metadata: {
      id: 'sec-test',
      title: 'Security Test',
      version: '1.0.0',
      author: 'QA',
      category: 'utility',
      accent: '#FF6B1A',
      icon: 'shield',
      permissions: ['sandbox-scripts'],
      description: 'Inspects archive safety.',
    },
    html: '<script>const x = 1;</script><img src="https://example.com/a.png" />',
  });

  const report = inspectArchiveSecurity(archive);
  assert.equal(report.checksumValid, true);
  assert.equal(report.hasInlineScripts, true);
  assert.equal(report.hasExternalUrls, true);
  assert.equal(report.externalUrlCount, 1);
  assert.equal(report.isolationFlags, 'allow-scripts');

  const tamperedReport = inspectArchiveSecurity({ ...archive, data: '<h1>Edited</h1>' });
  assert.equal(tamperedReport.checksumValid, false);
});

test('ASTER_TEMPLATES provides 500 unique templates with valid modules including Import Asty', async () => {
  const { ASTER_TEMPLATES } = await import('../data/asterTemplates.ts');
  assert.equal(ASTER_TEMPLATES.length, 500);
  const uniqueIds = new Set(ASTER_TEMPLATES.map((t) => t.id));
  assert.equal(uniqueIds.size, 500);

  const astyTpl = ASTER_TEMPLATES.find((t) => t.family === 'asty');
  assert.ok(astyTpl);
  assert.ok(astyTpl.modules.includes('asty-render'));

  const built = astyTpl.buildArchive();
  assert.equal(built.format, 'ASTER-AST/1.0');
  assert.match(built.amdRaw, /@modules:.*asty-render/);

  const reparsed = parseAmd(built.amdRaw);
  assert.ok(reparsed.metadata.modules?.includes('asty-render'));

  const srcDoc = buildSandboxedSrcDoc(built.data, built.metadata.modules);
  assert.match(srcDoc, /Content-Security-Policy/);
  assert.match(srcDoc, /window\.AsteriskModules/);
  assert.match(srcDoc, /window\.AsterSDK/);
  assert.match(srcDoc, /ASTERISK_APP_NOTIFY/);
  assert.match(srcDoc, /ASTERISK_MEMORY_SET/);
});

test('Aster App SDK docs, declaration file, and starter template are well-formed', async () => {
  const { ASTER_SDK_DOCS, ASTER_SDK_DTS, buildSdkStarterHtml } = await import('./asterModules.ts');
  assert.ok(ASTER_SDK_DOCS.length >= 6);
  assert.match(ASTER_SDK_DTS, /interface AsterAppSDK/);
  assert.match(ASTER_SDK_DTS, /AsterSDK: AsterAppSDK/);

  const starterHtml = buildSdkStarterHtml();
  assert.match(starterHtml, /AsterSDK\.app/);
  assert.match(starterHtml, /AsterSDK\.memory/);
  assert.match(starterHtml, /AsterSDK\.asty/);
});

