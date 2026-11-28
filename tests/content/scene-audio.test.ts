import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildCatalog, contentDir, contentFiles, type ContentSources } from '../../server/content.ts';
import { findSceneMemory, locales } from '../../src/content/catalog.ts';
import {
  buildSceneBeats,
  parseScriptLines,
  unlockedParagraphs,
} from '../../src/content/scene-audio.ts';
import { applyDecision, deriveWorld, newGame } from '../../src/engine/turn.ts';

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

test('totes les escenes tenen àudio, amb un clip per rèplica anomenat pel parlant', () => {
  const catalog = buildCatalog(sources());
  assert.deepEqual(catalog.scenes.filter((scene) => !scene.audio).map((scene) => scene.id), []);
  const scene = catalog.scenes.find(({ id }) => id === 'nit_d1_mati')!;
  assert.deepEqual(
    buildSceneBeats(scene.id, 'ca', scene.script.ca).map((beat) => beat.src),
    ['01_narrador_inici', '02_nuria', '03_wei', '04_narrador', '05_omar', '06_narrador_final']
      .map((file) => `/audio/nit_d1_mati/ca/${file}.mp3`),
  );
  assert.ok(buildSceneBeats(scene.id, 'ca', scene.script.ca, undefined, false).every((beat) => beat.src === null));
});

test('terrassa i concert tenen 5 clips amb URLs d’àudio per locale', () => {
  const catalog = buildCatalog(sources());
  const voiced = catalog.scenes.filter((scene) => scene.id === 'terrassa' || scene.id === 'concert');
  for (const scene of voiced) {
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

test('cada acció confirmada de la terrassa canvia dos fragments del concert en CA i ES', () => {
  const catalog = buildCatalog(sources());
  const scene = catalog.scenes.find(({ id }) => id === 'concert')!;
  const cases = [
    { action: 'pactar_pas', fact: 'pas_obert', ca: [/espai per passar/, /tota sola/], es: [/espacio para pasar/, /yo sola/] },
    { action: 'acompanyar', fact: 'volta_compartida', ca: [/et saluda/, /volta que vam fer junts/], es: [/te saluda/, /rodeo que dimos juntos/] },
    { action: 'seguir', fact: 'pas_pendent', ca: [/buscant per on pot entrar/, /Ahir em vaig esperar/], es: [/buscando por dónde entrar/, /Ayer esperé/] },
  ] as const;

  const beginning = newGame(catalog, 'memoria');
  assert.equal(findSceneMemory(catalog, scene.id, deriveWorld(catalog, beginning.decisions).facts), undefined);
  assert.equal(findSceneMemory(catalog, scene.id, ['concert_segueix']), undefined);

  for (const entry of cases) {
    const turn = applyDecision(catalog, beginning, 'terrassa', entry.action, 'preset');
    assert.ok(turn.ok);
    const { facts } = deriveWorld(catalog, turn.save.decisions);
    assert.equal(findSceneMemory(catalog, 'terrassa', facts), undefined);
    const memory = findSceneMemory(catalog, scene.id, facts);
    assert.equal(memory?.ifFact, entry.fact);

    for (const locale of locales) {
      const original = buildSceneBeats(scene.id, locale, scene.script[locale]);
      const beats = buildSceneBeats(scene.id, locale, scene.script[locale], memory);
      assert.equal(beats.length, original.length);
      assert.equal(beats[0]!.paragraphs.length, 2);
      for (const [index, expected] of entry[locale].entries()) {
        assert.equal(beats[index]!.speaker, original[index]!.speaker);
        assert.match(beats[index]!.paragraphs.join(' '), expected);
        // Clip base mentrestant: el text de variant no ha de deixar el concert mut.
        assert.equal(beats[index]!.src, original[index]!.src);
      }
      assert.deepEqual(beats.slice(2), original.slice(2));
    }
  }
});

test('el narrador inicial mostra tots els paràgrafs de cop', () => {
  assert.equal(unlockedParagraphs(2, 0, 20), 2);
  assert.equal(unlockedParagraphs(2, 9, 20), 2);
  assert.equal(unlockedParagraphs(1, 5, 10), 1);
  assert.equal(unlockedParagraphs(0), 0);
});
