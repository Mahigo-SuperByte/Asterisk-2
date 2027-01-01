import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoredOsFile,
  estimateDataUrlBytes,
  filterAndSortOsFiles,
  formatFileBytes,
} from './fileManagerStorage';

const SAMPLE_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('buildStoredOsFile validates safe image data URLs and computes size', () => {
  const created = buildStoredOsFile({
    userId: 'user-1',
    name: '../../Asty Snap #1.png',
    sourceApp: 'asty-photo-booth',
    sourceTitle: 'Asty Photo Booth',
    dataUrl: SAMPLE_PNG,
  });

  assert.ok(created);
  assert.equal(created.name, 'asty-snap-1.png');
  assert.equal(created.sourceApp, 'asty-photo-booth');
  assert.equal(created.mimeType, 'image/png');
  assert.ok(created.bytes > 40);
  assert.equal(estimateDataUrlBytes(SAMPLE_PNG), created.bytes);

  const rejected = buildStoredOsFile({
    userId: 'user-1',
    name: 'bad.html',
    sourceApp: 'upload',
    sourceTitle: 'Upload',
    dataUrl: 'data:text/html,<script>alert(1)</script>',
  });
  assert.equal(rejected, null);
});

test('formatFileBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileBytes(512), '512 B');
  assert.equal(formatFileBytes(2048), '2.0 KB');
  assert.equal(formatFileBytes(1_572_864), '1.50 MB');
});

test('filterAndSortOsFiles filters by source app and query cleanly', () => {
  const f1 = buildStoredOsFile({
    id: 'a',
    userId: 'u',
    name: 'booth-snap.png',
    sourceApp: 'asty-photo-booth',
    sourceTitle: 'Asty Photo Booth',
    dataUrl: SAMPLE_PNG,
    createdAt: '2027-01-01T01:00:00.000Z',
  })!;
  const f2 = buildStoredOsFile({
    id: 'b',
    userId: 'u',
    name: 'sketch-art.png',
    sourceApp: 'citrus-sketch',
    sourceTitle: 'Citrus Sketch',
    dataUrl: SAMPLE_PNG,
    createdAt: '2027-01-01T02:00:00.000Z',
  })!;

  const boothOnly = filterAndSortOsFiles([f1, f2], {
    sourceFilter: 'asty-photo-booth',
    query: '',
    sortOrder: 'newest',
  });
  assert.deepEqual(boothOnly.map((x) => x.id), ['a']);

  const newestAll = filterAndSortOsFiles([f1, f2], {
    sourceFilter: 'all',
    query: 'sketch',
    sortOrder: 'newest',
  });
  assert.deepEqual(newestAll.map((x) => x.id), ['b']);
});
