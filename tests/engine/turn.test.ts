import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../server/content.ts';
import { findScene } from '../../src/content/catalog.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  selectEnding,
  type DecisionOrigin,
  type SaveV1,
} from '../../src/engine/turn.ts';

// Les xifres esperades són les de la taula canònica de docs/CONTRACTS.md, ara a content/*.csv.
const catalog = loadCatalog();
const start = (runId: string) => newGame(catalog, runId);
const next = (save: SaveV1) => continueAfterConsequences(catalog, save);

function decide(save: SaveV1, sceneId: string, actionId: string, origin: DecisionOrigin) {
  const result = applyDecision(catalog, save, sceneId, actionId, origin);
  assert.ok(result.ok, `rebutjat: ${result.ok ? '' : result.reason}`);
  return result;
}

test('pactar_pas per botó i per Gemini dona els mateixos efectes i només canvia l’origen', () => {
  const preset = decide(start('a'), 'terrassa', 'pactar_pas', 'preset');
  const gemini = decide(start('b'), 'terrassa', 'pactar_pas', 'gemini');

  assert.deepEqual(preset.effects, gemini.effects);
  assert.deepEqual(preset.effects.deltas, { laia: 2, ferran: -1, mar: 0 });
  assert.equal(preset.effects.fact, 'pas_obert');
  assert.equal(preset.event.origin, 'preset');
  assert.equal(gemini.event.origin, 'gemini');
  assert.equal(preset.event.contentVersion, catalog.version);
  assert.equal(preset.save.phase, 'consequences');
  assert.equal(preset.save.decisions.length, 1);
});

test('una confirmació repetida es rebutja i conserva la partida', () => {
  const first = decide(start('a'), 'terrassa', 'pactar_pas', 'gemini');
  const second = applyDecision(catalog, first.save, 'terrassa', 'pactar_pas', 'gemini');

  assert.equal(second.ok, false);
  assert.equal(second.ok ? '' : second.reason, 'ALREADY_DECIDED');
  assert.equal(second.save, first.save);
});

test('rebutja escena incorrecta i acció d’una altra escena sense tocar la partida', () => {
  const save = start('a');

  const wrongScene = applyDecision(catalog, save, 'concert', 'escoltar', 'preset');
  assert.equal(wrongScene.ok ? '' : wrongScene.reason, 'WRONG_SCENE');
  assert.equal(wrongScene.save, save);

  const foreignAction = applyDecision(catalog, save, 'terrassa', 'escoltar', 'gemini');
  assert.equal(foreignAction.ok ? '' : foreignAction.reason, 'ACTION_NOT_IN_SCENE');
  assert.equal(foreignAction.save, save);
});

test('rebutja una partida començada amb una altra versió del contingut', () => {
  const save = { ...start('a'), contentVersion: 'anterior' };
  const result = applyDecision(catalog, save, 'terrassa', 'pactar_pas', 'gemini');
  assert.equal(result.ok ? '' : result.reason, 'CONTENT_CHANGED');
  assert.equal(result.save, save);
});

test('no es pot decidir el concert abans de continuar ni després del final', () => {
  const day1 = decide(start('a'), 'terrassa', 'seguir', 'preset');
  const early = applyDecision(catalog, day1.save, 'concert', 'escoltar', 'preset');
  assert.equal(early.ok ? '' : early.reason, 'WRONG_PHASE');

  const day2 = next(day1.save);
  assert.equal(day2.sceneId, 'concert');
  assert.equal(day2.phase, 'decision');

  const ended = next(decide(day2, 'concert', 'escoltar', 'preset').save);
  assert.equal(ended.phase, 'ended');
  assert.equal(applyDecision(catalog, ended, 'concert', 'cedir_seient', 'preset').ok, false);
});

test('escoltar depèn del pas obert el dia 1', () => {
  const afterPacte = next(decide(start('a'), 'terrassa', 'pactar_pas', 'preset').save);
  assert.equal(decide(afterPacte, 'concert', 'escoltar', 'preset').effects.satisfaction.laia, 2);

  const afterVolta = next(decide(start('b'), 'terrassa', 'acompanyar', 'preset').save);
  const volta = decide(afterVolta, 'concert', 'escoltar', 'preset');
  assert.equal(volta.effects.deltas.laia, -1);
  assert.equal(volta.effects.satisfaction.laia, 0);
});

test('les nou combinacions coincideixen amb el càlcul reconstruït i respecten −3..+3', () => {
  for (const day1 of findScene(catalog, 'terrassa')!.actionIds) {
    for (const day2 of findScene(catalog, 'concert')!.actionIds) {
      const first = decide(start(`${day1}-${day2}`), 'terrassa', day1, 'preset');
      const second = decide(next(first.save), 'concert', day2, 'gemini');
      const rebuilt = deriveWorld(catalog, second.save.decisions);

      assert.deepEqual(rebuilt.satisfaction, second.effects.satisfaction);
      assert.equal(rebuilt.facts.length, 2);
      for (const value of Object.values(rebuilt.satisfaction)) {
        assert.ok(value >= -3 && value <= 3);
      }
    }
  }
});

test('selectEnding prioritza el pas encara que hi hagi seient cedit', () => {
  assert.equal(selectEnding(catalog, ['pas_obert', 'seient_cedit']).id, 'placa_deixa_pas');
  assert.equal(selectEnding(catalog, ['volta_compartida', 'seient_cedit']).id, 'primera_fila');
  assert.equal(selectEnding(catalog, []).id, 'acaba_musica');
});
