import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildCatalog, contentDir, contentFiles, type ContentSources } from '../../server/content.ts';
import {
  buildSceneBeats,
  parseScriptLines,
  unlockedParagraphs,
} from '../../src/content/scene-audio.ts';

const sources = (): ContentSources => Object.fromEntries(
  contentFiles.map((file) => [file, readFileSync(join(contentDir, `${file}.csv`), 'utf8')]),
) as ContentSources;

test('parseScriptLines ignora parts i conserva l’ordre dels parlants', () => {
  const lines = parseScriptLines(`[part:1]
[narrator] Hola
[narrator] Segon
[part:2]
[laia] Pas
[ferran] Taules
[mar] Assaig
[narrator] I tu?
`);
  assert.deepEqual(lines.map((line) => line.speaker), [
    'narrator', 'narrator', 'laia', 'ferran', 'mar', 'narrator',
  ]);
});

test('terrassa i concert tenen 5 clips amb URLs d’àudio per locale', () => {
  const catalog = buildCatalog(sources());
  for (const scene of catalog.scenes) {
    for (const locale of ['ca', 'es'] as const) {
      const beats = buildSceneBeats(scene.id, locale, scene.script[locale]);
      assert.equal(beats.length, 5, scene.id);
      assert.deepEqual(beats.map((beat) => beat.speaker), [
        'narrator', 'laia', 'ferran', 'mar', 'narrator',
      ]);
      assert.equal(beats[0]!.paragraphs.length, 2, `${scene.id} intro`);
      assert.equal(beats[0]!.src, `/audio/${scene.id}/${locale}/01_narrador_inici.mp3`);
      assert.equal(beats[4]!.src, `/audio/${scene.id}/${locale}/05_narrador_final.mp3`);
      assert.match(beats[1]!.paragraphs[0]!, /pass?ar|quedar/i);
    }
  }
});

test('el narrador inicial revela el 2n paràgraf a meitat del clip', () => {
  assert.equal(unlockedParagraphs(2, 0, 20), 1);
  assert.equal(unlockedParagraphs(2, 9, 20), 1);
  assert.equal(unlockedParagraphs(2, 10, 20), 2);
  assert.equal(unlockedParagraphs(1, 5, 10), 1);
});
