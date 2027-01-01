import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ASTY } from '../data/defaults';
import { createAsterArchive, serializeAsterArchive } from './asterFormat';
import { serializeAty } from './astyFormat';
import { isExternalFileDrag, parseDroppedFilePayloads } from './fileDrop';

test('isExternalFileDrag detects Files only and ignores internal channel tile drags', () => {
  assert.equal(isExternalFileDrag(null), false);
  assert.equal(
    isExternalFileDrag({ types: ['text/plain'] } as unknown as DataTransfer),
    false,
  );
  assert.equal(
    isExternalFileDrag({ types: ['Files', 'text/plain'] } as unknown as DataTransfer),
    true,
  );
});

test('parseDroppedFilePayloads parses .aty and .ast files cleanly', () => {
  const atyText = serializeAty({ ...DEFAULT_ASTY, name: 'Star Drop' });
  const archive = createAsterArchive({
    metadata: {
      id: 'dropped-widget',
      title: 'Dropped Widget',
      version: '1.0.0',
      author: 'Tester',
      category: 'utility',
      accent: '#FF6B1A',
      icon: 'sparkles',
      permissions: ['sandbox-scripts'],
      description: 'Test archive.',
    },
    html: '<h1>Dropped!</h1>',
  });
  const astText = serializeAsterArchive(archive);

  const res = parseDroppedFilePayloads([
    { name: 'star-drop.aty', content: atyText },
    { name: 'dropped-widget.ast', content: astText },
  ]);

  assert.equal(res.errors.length, 0);
  assert.equal(res.astyAvatars.length, 1);
  assert.equal(res.astyAvatars[0].name, 'Star Drop');
  assert.equal(res.asterArchives.length, 1);
  assert.equal(res.asterArchives[0].metadata.id, 'dropped-widget');
});

test('parseDroppedFilePayloads pairs .amd + .html and wraps standalone .html', () => {
  const paired = parseDroppedFilePayloads([
    {
      name: 'app.amd',
      content: '@id: paired-app\n@title: Paired App\n@modules: asty-render, local-memory',
    },
    { name: 'index.html', content: '<body>Paired</body>' },
  ]);
  assert.equal(paired.errors.length, 0);
  assert.equal(paired.asterArchives.length, 1);
  assert.equal(paired.asterArchives[0].metadata.id, 'paired-app');
  assert.deepEqual(paired.asterArchives[0].metadata.modules, ['asty-render', 'local-memory']);

  const standalone = parseDroppedFilePayloads([
    { name: 'MiniToy.html', content: '<p>Hello Star</p>' },
  ]);
  assert.equal(standalone.errors.length, 0);
  assert.equal(standalone.asterArchives.length, 1);
  assert.equal(standalone.asterArchives[0].metadata.title, 'MiniToy');
});

test('parseDroppedFilePayloads auto-detects .json Asty/Aster and reports unsupported files', () => {
  const legacyAty = JSON.stringify({ ...DEFAULT_ASTY, name: 'Json Asty' });
  const archiveJson = serializeAsterArchive(
    createAsterArchive({
      metadata: {
        id: 'json-aster',
        title: 'Json Aster',
        version: '1.0.0',
        author: 'QA',
        category: 'app',
        accent: '#9FD33C',
        icon: 'package',
        permissions: ['sandbox-scripts'],
        description: 'JSON wrapped archive.',
      },
      html: '<p>OK</p>',
    }),
  );

  const res = parseDroppedFilePayloads([
    { name: 'avatar.json', content: legacyAty },
    { name: 'app.json', content: archiveJson },
    { name: 'notes.txt', content: 'plain text' },
  ]);

  assert.equal(res.astyAvatars.length, 1);
  assert.equal(res.astyAvatars[0].name, 'Json Asty');
  assert.equal(res.asterArchives.length, 1);
  assert.equal(res.asterArchives[0].metadata.id, 'json-aster');
  assert.equal(res.errors.length, 1);
  assert.match(res.errors[0], /Unsupported file/);
});
