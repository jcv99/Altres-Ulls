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
import { readSession } from '../../src/engine/session.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  selectEnding,
  type SaveV1,
} from '../../src/engine/turn.ts';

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
  assert.equal(catalog.situations[0].id, 'placa');
  assert.deepEqual(catalog.situations[0].characterIds, ['laia', 'ferran', 'mar']);
  assert.equal(catalog.memory.length, 3);
  assert.deepEqual(
    catalog.scenes.filter((scene) => scene.situationId === 'placa').map((scene) => [scene.id, scene.actionIds.length]),
    [['terrassa', 3], ['concert', 3]],
  );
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
  // Les files afegides comencen a la línia física següent del fitxer actual.
  const nextLine = (text: string) => text.split('\n').length;
  const action = nextLine(broken.actions);
  const effect = nextLine(broken.effects);
  broken.actions += 'nova,placa,good,,Etiqueta,,Obs,Obs,Sin,Sin,Res,Res\n';
  broken.effects += 'pactar_pas,laia,1,,\nseguir,pere,x,,\n';
  broken.endings = broken.endings.replace('acaba_musica,placa,3,,', 'acaba_musica,placa,3,pas_obert,');

  assert.throws(() => buildCatalog(broken), (error: unknown) => {
    assert.ok(error instanceof CatalogError);
    const all = error.problems.join('\n');
    assert.match(all, new RegExp(`actions\\.csv:${action}: scene_id «placa» no existeix`));
    assert.match(all, new RegExp(`actions\\.csv:${action}: label_es és obligatori`));
    assert.match(all, new RegExp(`effects\\.csv:${effect}: efecte repetit per a pactar_pas/laia`));
    assert.match(all, new RegExp(`effects\\.csv:${effect + 1}: character_id «pere» no existeix`));
    assert.match(all, new RegExp(`effects\\.csv:${effect + 1}: delta «x» ha de ser un enter`));
    assert.match(all, /endings\.csv: cal un final per defecte/);
    return true;
  });
});

test('una tercera escena i un quart personatge només amb CSV', () => {
  const extended = sources();
  extended.characters += 'pere,Pere,Vol dormir.,Quiere dormir.,\n';
  extended.situations = extended.situations.replace('laia|ferran|mar', 'laia|ferran|mar|pere');
  extended.facts += 'soroll_pactat,Soroll pactat,Ruido pactado\n';
  extended.scenes += 'nit,placa,3,nit,,"Dia 3, nit","Día 3, noche",Desc,Desc,Context,Contexto\n';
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

// Situació mínima amb dues escenes: una decisió compartida amb rival i una de repetible.
function withSituation(): ContentSources {
  const next = sources();
  next.situations += 'prova,pere|laia,Prova,Prueba,Lloc,Lugar,Desc,Desc\n';
  next.characters += 'pere,Pere,Vol dormir.,Quiere dormir.,\n';
  next.facts += 'pr_pacte,Pacte,Pacto\npr_queixa,Queixa,Queja\n';
  next.scenes += [
    'pr_d1_mati,prova,1,mati,,"Dia 1, matí","Día 1, mañana",Desc,Desc,Context,Contexto',
    'pr_d1_vespre,prova,1,vespre,,"Dia 1, vespre","Día 1, noche",Desc,Desc,Context,Contexto',
    '',
  ].join('\n');
  next.actions += [
    'pr_pacte,pr_d1_mati|pr_d1_vespre,good,pr_pacte,P,P,O,O,S,S,R,R,pr_queixa,',
    'pr_queixa,pr_d1_mati|pr_d1_vespre,bad,pr_queixa,Q,Q,O,O,S,S,R,R,,',
    'pr_passar,pr_d1_mati|pr_d1_vespre,bad,,X,X,O,O,S,S,R,R,,1',
    '',
  ].join('\n');
  next.effects += 'pr_pacte,pere,2,,\npr_queixa,laia,-1,,\npr_passar,pere,-1,pr_pacte,1\n';
  next.endings += [
    'pr_final_pacte,prova,1,pr_pacte,Pacte,Pacto,,',
    'pr_final,prova,2,,Final,Final,,',
    '',
  ].join('\n');
  return next;
}

test('una situació nova: decisions compartides entre escenes, rivals i repetibles', () => {
  const catalog = buildCatalog(withSituation());
  assert.deepEqual(catalog.actions.find((action) => action.id === 'pr_queixa')?.blocks, ['pr_pacte']);
  assert.deepEqual(catalog.scenes.find((scene) => scene.id === 'pr_d1_vespre')?.actionIds, ['pr_pacte', 'pr_queixa', 'pr_passar']);

  const start = newGame(catalog, 'prova', 'ca', 'prova');
  assert.equal(start.sceneId, 'pr_d1_mati');
  const first = applyDecision(catalog, start, 'pr_d1_mati', 'pr_pacte', 'gemini');
  assert.ok(first.ok);
  assert.deepEqual(first.effects.satisfaction, { pere: 2, laia: 0 });
  const evening = continueAfterConsequences(catalog, first.save);
  assert.equal(evening.sceneId, 'pr_d1_vespre');

  for (const actionId of ['pr_pacte', 'pr_queixa']) {
    const blocked = applyDecision(catalog, evening, 'pr_d1_vespre', actionId, 'gemini');
    assert.ok(!blocked.ok);
    assert.equal(blocked.reason, 'ACTION_BLOCKED');
    assert.equal(blocked.blockedBy, 'pr_pacte');
    assert.equal(blocked.save, evening);
  }

  const pass = applyDecision(catalog, evening, 'pr_d1_vespre', 'pr_passar', 'gemini');
  assert.ok(pass.ok);
  assert.deepEqual(pass.effects.deltas, { pere: 1, laia: 0 });
  const ended = continueAfterConsequences(catalog, pass.save);
  assert.equal(ended.phase, 'ended');
  assert.equal(selectEnding(catalog, deriveWorld(catalog, ended.decisions).facts, 'prova').id, 'pr_final_pacte');
  assert.equal(selectEnding(catalog, [], 'prova').id, 'pr_final');
  assert.equal(selectEnding(catalog, [], 'placa').id, 'acaba_musica');
});

test('la partida desada d’una altra situació es reprèn a la mateixa situació', () => {
  const catalog = buildCatalog(withSituation());
  const first = applyDecision(catalog, newGame(catalog, 'prova', 'ca', 'prova'), 'pr_d1_mati', 'pr_queixa', 'gemini');
  assert.ok(first.ok);
  const save = continueAfterConsequences(catalog, first.save);
  const stored = JSON.stringify({ save, reading: null, proposalActionId: 'pr_pacte' });
  const result = readSession(catalog, () => ({ getItem: () => stored }));
  assert.equal(result.status, 'ready');
  if (result.status === 'ready') assert.equal(result.session.save.sceneId, 'pr_d1_vespre');
});

test('valida blocks, l’opció sempre disponible i el repartiment de cada situació', () => {
  const broken = withSituation();
  broken.actions = broken.actions
    .replace('R,R,,1', 'R,R,terrassa_no,si')
    .replace('pr_queixa,pr_d1_mati|pr_d1_vespre', 'pr_queixa,pr_d1_mati|concert');
  broken.effects += 'pr_pacte,mar,1,,\n';
  broken.endings = broken.endings.replace('pr_final,prova,2,,', 'pr_final,prova,2,pr_pacte,');

  assert.throws(() => buildCatalog(broken), (error: unknown) => {
    assert.ok(error instanceof CatalogError);
    const all = error.problems.join('\n');
    assert.match(all, /repeatable «si» ha de ser 1 o buit/);
    assert.match(all, /blocks «terrassa_no» no existeix/);
    assert.match(all, /totes les escenes de scene_id han de ser de la mateixa situació/);
    assert.match(all, /l'escena «pr_d1_mati» necessita una acció sense blocks/);
    assert.match(all, /character_id «mar» no participa a la situació «prova»/);
    assert.match(all, /cal un final per defecte amb requires_any buit per a «prova»/);
    return true;
  });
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
