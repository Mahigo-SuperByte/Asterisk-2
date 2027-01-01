import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePhotoRollLayout,
  isSafeDownloadDataUrl,
  sanitizeDownloadFilename,
} from './photoRollExport';

test('isSafeDownloadDataUrl allows image data URLs and blocks unsafe schemes', () => {
  assert.equal(isSafeDownloadDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeDownloadDataUrl('data:image/jpeg;base64,/9j/4AAQ='), true);
  assert.equal(isSafeDownloadDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeDownloadDataUrl('https://example.com/file.png'), false);
  assert.equal(isSafeDownloadDataUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeDownloadDataUrl(''), false);
});

test('sanitizeDownloadFilename strips directory traversal and preserves safe extensions', () => {
  assert.equal(sanitizeDownloadFilename('../../etc/passwd'), 'passwd.png');
  assert.equal(sanitizeDownloadFilename('Asty Photo Roll!!.png'), 'asty-photo-roll.png');
  assert.equal(sanitizeDownloadFilename('   ', 'png'), 'asty-photo.png');
});

test('computePhotoRollLayout lays out 1-column strip for 1 shot and 2-column grid for multi-shot rolls', () => {
  const one = computePhotoRollLayout(1, 400, 300);
  assert.equal(one.columns, 1);
  assert.equal(one.rows, 1);
  assert.equal(one.tiles.length, 1);

  const three = computePhotoRollLayout(3, 400, 300);
  assert.equal(three.columns, 2);
  assert.equal(three.rows, 2);
  assert.equal(three.tiles.length, 3);
  assert.ok(three.tiles[1].x > three.tiles[0].x);
  assert.ok(three.tiles[2].y > three.tiles[0].y);
});
