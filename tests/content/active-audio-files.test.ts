import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { contentDir, loadCatalog } from '../../server/content.ts';
import { locales } from '../../src/content/catalog.ts';
import { buildSceneBeats } from '../../src/content/scene-audio.ts';

test('els clips actius en català i castellà són presents, llegibles i no buits', () => {
  const catalog = loadCatalog();
  const clips = new Set<string>();

  for (const scene of catalog.scenes) {
    const variants = catalog.memory.filter((memory) => memory.sceneId === scene.id);
    for (const locale of locales) {
      const prefix = `/audio/${scene.id}/${locale}/`;
      for (const memory of [undefined, ...variants]) {
        for (const { src } of buildSceneBeats(scene.id, locale, scene.script[locale], memory, scene.audio)) {
          if (src === null) continue;
          assert.ok(src.startsWith(prefix), `Ruta inesperada per a ${scene.id}/${locale}: ${src}`);
          clips.add(src);
        }
      }
    }
  }

  assert.ok(clips.size > 0, 'El catàleg ha de referenciar clips actius');
  for (const src of clips) {
    // El servidor munta content/{escena} a /audio/{escena}.
    const file = join(contentDir, src.slice('/audio/'.length));
    assert.ok(readFileSync(file).byteLength > 0, `Clip buit: ${src}`);
  }
});

test('les conseqüències amb clips publicats tenen els dos MP3 llegibles i no buits', () => {
  const catalog = loadCatalog();
  const root = new URL('../../public/narrator/consequences/', import.meta.url);
  let recorded = 0;

  for (const action of catalog.actions) {
    const files = locales.map((locale) => new URL(`${locale}/${action.id}.mp3`, root));
    // Una acció sense gravació pot fer servir la veu del navegador.
    if (files.every((file) => statSync(file, { throwIfNoEntry: false }) === undefined)) continue;
    recorded++;
    for (const file of files) {
      assert.ok(statSync(file, { throwIfNoEntry: false })?.isFile(), `Falta el clip: ${file.pathname}`);
      assert.ok(readFileSync(file).byteLength > 0, `Clip buit: ${file.pathname}`);
    }
  }

  assert.ok(recorded > 0, 'El joc ha de publicar clips de conseqüències');
});
