import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import {
  buildCatalog,
  CatalogError,
  contentDir,
  contentFiles,
  createCatalogStore,
  parseCsv,
  type ContentSources,
} from '../../server/content.ts';
import { applyDecision, continueAfterConsequences, newGame, type SaveV1 } from '../../src/engine/turn.ts';

const sources = (): ContentSources => Object.fromEntries(
  contentFiles.map((file) => [file, readFileSync(join(contentDir, `${file}.csv`), 'utf8')]),
) as ContentSources;

const fields = (text: string) => parseCsv(text).map((record) => record.fields);

test('parseCsv admet cometes, comes, salts de línia, BOM, CRLF i separador ;', () => {
  assert.deepEqual(fields('a,b\n"x, y","diu ""hola""\nadeu"\n'), [['a', 'b'], ['x, y', 'diu "hola"\nadeu']]);
  assert.deepEqual(fields('\uFEFFa;b\r\n1;"2;3"\r\n\r\n'), [['a', 'b'], ['1', '2;3']]);
  assert.deepEqual(parseCsv('a\n"1\n2"\n3').map((record) => record.line), [1, 2, 4]);
  assert.throws(() => parseCsv('a\n"obert'), /cometes sense tancar/);
});

test('el contingut del repositori és vàlid i la versió depèn del text', () => {
  const catalog = buildCatalog(sources());
  assert.equal(catalog.characters.length, 3);
  assert.equal(catalog.memory.length, 3);
  assert.deepEqual(catalog.scenes.map((scene) => scene.actionIds.length), [3, 3]);
  assert.equal(buildCatalog(sources()).version, catalog.version);
  const edited = sources();
  edited.facts = edited.facts.replace('Pas obert', 'Pas lliure');
  assert.notEqual(buildCatalog(edited).version, catalog.version);
  edited.facts = sources().facts;
  edited.memory = edited.memory.replace('tota sola', 'pel meu compte');
  assert.notEqual(buildCatalog(edited).version, catalog.version);
});

test('valida les referències, el moment del fet i les traduccions de memory.csv', () => {
  const broken = sources();
  broken.memory = [
    broken.memory.split('\n')[0],
    'placa,pas_obert,Entrada,Entrada,Rèplica,Réplica',
    'concert,no_existeix,Entrada,Entrada,Rèplica,Réplica',
    'concert,concert_segueix,Entrada,Entrada,Rèplica,Réplica',
    'concert,pas_obert,Entrada,Entrada,Rèplica,Réplica',
    'concert,pas_obert,Entrada,Entrada,Rèplica,',
  ].join('\n');

  assert.throws(() => buildCatalog(broken), (error: unknown) => {
    assert.ok(error instanceof CatalogError);
    const all = error.problems.join('\n');
    assert.match(all, /memory\.csv:2: scene_id «placa» no existeix/);
    assert.match(all, /memory\.csv:3: if_fact «no_existeix» no existeix/);
    assert.match(all, /memory\.csv:4: if_fact «concert_segueix» s'ha de poder confirmar en una escena anterior/);
    assert.match(all, /memory\.csv:6: variant repetida per a concert\/pas_obert/);
    assert.match(all, /memory\.csv:6: laia_es és obligatori/);
    return true;
  });
});

test('acumula errors amb fitxer i línia: referències, traduccions, valors i duplicats', () => {
  const broken = sources();
  broken.actions += 'nova,placa,good,,Etiqueta,,Obs,Obs,Sin,Sin,Res,Res\n';
  broken.effects += 'pactar_pas,laia,1,,\nseguir,pere,x,,\n';
  broken.endings = broken.endings.replace('acaba_musica,3,,', 'acaba_musica,3,pas_obert,');

  assert.throws(() => buildCatalog(broken), (error: unknown) => {
    assert.ok(error instanceof CatalogError);
    const all = error.problems.join('\n');
    assert.match(all, /actions\.csv:8: scene_id «placa» no existeix/);
    assert.match(all, /actions\.csv:8: label_es és obligatori/);
    assert.match(all, /effects\.csv:14: efecte repetit per a pactar_pas\/laia/);
    assert.match(all, /effects\.csv:15: character_id «pere» no existeix/);
    assert.match(all, /effects\.csv:15: delta «x» ha de ser un enter/);
    assert.match(all, /endings\.csv: cal un final per defecte/);
    return true;
  });
});

test('una tercera escena i un quart personatge només amb CSV', () => {
  const extended = sources();
  extended.characters += 'pere,Pere,Vol dormir.,Quiere dormir.,\n';
  extended.facts += 'soroll_pactat,Soroll pactat,Ruido pactado\n';
  extended.scenes += 'nit,3,"Dia 3, nit","Día 3, noche",Desc,Desc,Context,Contexto\n';
  extended.actions += 'pactar_soroll,nit,good,soroll_pactat,Pactar,Pactar,Obs,Obs,Sin,Sin,Res,Res\n';
  extended.effects += 'pactar_soroll,pere,2,pas_obert,3\npactar_soroll,mar,-1,,\n';
  const catalog = buildCatalog(extended);

  let save: SaveV1 = newGame(catalog, 'tres');
  for (const [sceneId, actionId] of [['terrassa', 'pactar_pas'], ['concert', 'escoltar'], ['nit', 'pactar_soroll']]) {
    const result = applyDecision(catalog, save, sceneId, actionId, 'preset');
    assert.ok(result.ok, sceneId);
    save = continueAfterConsequences(catalog, result.save);
    if (sceneId === 'nit') assert.deepEqual(result.effects.satisfaction, { laia: 2, ferran: 0, mar: 0, pere: 3 });
  }
  assert.equal(save.phase, 'ended');
});

test('en desar un CSV es recarrega; si és invàlid es conserva la versió anterior', async (context) => {
  const dir = mkdtempSync(join(tmpdir(), 'altres-ulls-content-'));
  context.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(contentDir, dir, { recursive: true });
  context.mock.method(console, 'info', () => {});
  const errors = context.mock.method(console, 'error', () => {});

  const store = createCatalogStore(dir, { watch: true });
  context.after(() => store.close());
  const original = store.get().version;

  const facts = join(dir, 'facts.csv');
  writeFileSync(facts, readFileSync(facts, 'utf8').replace('Pas obert', 'Pas lliure'));
  for (let i = 0; i < 40 && store.get().version === original; i++) await sleep(50);
  const reloaded = store.get();
  assert.notEqual(reloaded.version, original);
  assert.equal(reloaded.facts[0].label.ca, 'Pas lliure');

  writeFileSync(facts, 'id,label_ca\n');
  for (let i = 0; i < 40 && errors.mock.callCount() === 0; i++) await sleep(50);
  assert.ok(errors.mock.callCount() > 0);
  assert.equal(store.get(), reloaded);
});
