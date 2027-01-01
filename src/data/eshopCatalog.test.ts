import test from 'node:test';
import assert from 'node:assert/strict';
import { ESHOP_CATALOG } from './eshopCatalog.ts';
import { buildSandboxedSrcDoc } from '../utils/asterFormat.ts';

test('ESHOP_CATALOG includes Asty Photo Booth with valid .ast archive and AsterSDK modules', () => {
  const item = ESHOP_CATALOG.find((x) => x.id === 'asty-photo-booth');
  assert.ok(item, 'Expected asty-photo-booth in ESHOP_CATALOG');
  assert.equal(item.title, 'Asty Photo Booth');
  assert.equal(item.category, 'app');

  const archive = item.buildArchive();
  assert.equal(archive.metadata.id, 'asty-photo-booth');
  assert.deepEqual(archive.metadata.modules, ['import-asty', 'theme-sync', 'audio-fx', 'app-memory']);

  const srcDoc = buildSandboxedSrcDoc(archive.data, archive.metadata.modules);
  assert.ok(srcDoc.includes('AsterSDK'));
  assert.ok(srcDoc.includes('Snap Photo'));
  assert.ok(srcDoc.includes('Download Photo Roll'));
  assert.ok(srcDoc.includes('AsterSDK.app.downloadDataUrl'));
  assert.ok(srcDoc.includes('AsterSDK.asty.onUpdate'));
  assert.ok(srcDoc.includes('AsterSDK.memory.onSync'));
  assert.ok(srcDoc.includes('AsterSDK.app.notify'));
});
