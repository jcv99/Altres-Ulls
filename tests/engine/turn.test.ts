import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../server/content.ts';
import { findAction, findScene } from '../../src/content/catalog.ts';
import {
  applyDecision,
  availableActions,
  blockingDecision,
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

test('les combinacions de la plaça coincideixen amb el càlcul reconstruït i respecten −3..+3', () => {
  for (const day1 of findScene(catalog, 'terrassa')!.actionIds) {
    for (const day2 of findScene(catalog, 'concert')!.actionIds) {
      const first = decide(start(`${day1}-${day2}`), 'terrassa', day1, 'preset');
      const second = decide(next(first.save), 'concert', day2, 'gemini');
      const rebuilt = deriveWorld(catalog, second.save.decisions);

      assert.deepEqual(rebuilt.satisfaction, second.effects.satisfaction);
      assert.deepEqual(rebuilt.facts, [day1, day2].flatMap((id) => {
        const fact = findAction(catalog, id)!.addsFact;
        return fact ? [fact] : [];
      }));
      for (const value of Object.values(rebuilt.satisfaction)) {
        assert.ok(value >= -3 && value <= 3);
      }
    }
  }
});

test('selectEnding prioritza el pas encara que hi hagi seient cedit', () => {
  assert.equal(selectEnding(catalog, ['pas_obert', 'seient_cedit'], 'placa').id, 'placa_deixa_pas');
  assert.equal(selectEnding(catalog, ['volta_compartida', 'seient_cedit'], 'placa').id, 'primera_fila');
  assert.equal(selectEnding(catalog, [], 'placa').id, 'acaba_musica');
});

test('availableActions queda buit fora de la fase de decisió', () => {
  const save = newGame(catalog, 'opcions-consequencies', 'ca', 'vorera_rapida');
  const decided = decide(save, 'vor_d1_mati', 'vor_pacte', 'preset').save;

  assert.equal(decided.phase, 'consequences');
  assert.deepEqual(availableActions(catalog, decided, 'ca'), []);
});

test('availableActions exclou accions decidides o rivals i conserva les repetibles', () => {
  const save = newGame(catalog, 'opcions-bloquejades', 'ca', 'vorera_rapida');
  const nextScene = next(decide(save, 'vor_d1_mati', 'vor_pacte', 'preset').save);
  const actions = availableActions(catalog, nextScene, 'ca');

  assert.equal(nextScene.sceneId, 'vor_d1_vespre');
  assert.deepEqual(new Set(actions), new Set(['vor_passar', 'vor_lema', 'vor_carta', 'vor_boicot']));

  const afterRepeatable = next(decide(
    newGame(catalog, 'opcions-repetibles', 'ca', 'vorera_rapida'),
    'vor_d1_mati',
    'vor_passar',
    'preset',
  ).save);
  assert.equal(availableActions(catalog, afterRepeatable, 'ca').includes('vor_passar'), true);
});

test('availableActions ordena per etiqueta localitzada', () => {
  const save = newGame(catalog, 'opcions-ordre', 'es', 'vorera_rapida');
  const actions = availableActions(catalog, save, 'es');
  const expected = [...actions].sort((left, right) =>
    findAction(catalog, left)!.label.es.localeCompare(findAction(catalog, right)!.label.es, 'es'));

  assert.deepEqual(actions, expected);
});

test('availableActions reserva una plaça a passar encara que una altra acció repetible aparegui abans', () => {
  const save = newGame(catalog, 'opcions-reserva', 'ca', 'vorera_rapida');
  const catalogWithAnotherRepeatable = {
    ...catalog,
    actions: catalog.actions.map((action) => action.id === 'vor_pacte'
      ? { ...action, repeatable: true }
      : action),
    scenes: catalog.scenes.map((scene) => scene.id === save.sceneId
      ? { ...scene, actionIds: ['vor_pacte', ...scene.actionIds.filter((id) => id !== 'vor_pacte')] }
      : scene),
  };

  assert.ok(availableActions(catalogWithAnotherRepeatable, save, 'ca').includes('vor_passar'));
});

test('només es pot repetir passar entre escenes, tant per botó com per Gemini', () => {
  for (const situation of catalog.situations) {
    const initialSave = newGame(catalog, 'opcions-repetibles', 'ca', situation.id);
    const actions = catalog.actions.filter((action) => action.situationId === situation.id);
    for (const action of actions) {
      assert.equal(action.repeatable, action.id.endsWith('_passar'), action.id);
    }

    const pass = actions.find((action) => action.id.endsWith('_passar'));
    if (!pass) continue;
    const afterPass = next(decide(initialSave, initialSave.sceneId, pass.id, 'preset').save);
    assert.ok(availableActions(catalog, afterPass, 'ca').includes(pass.id));

    const shared = actions.find((action) => !action.repeatable && action.sceneIds.length > 1)!;
    const first = { ...initialSave, sceneId: shared.sceneIds[0] };
    const confirmed = decide(first, first.sceneId, shared.id, 'gemini');
    const later = { ...next(confirmed.save), sceneId: shared.sceneIds[1] };
    assert.ok(!availableActions(catalog, later, 'ca').includes(shared.id));
    for (const origin of ['preset', 'gemini'] as const) {
      decide(afterPass, afterPass.sceneId, pass.id, origin);
      const repeated = applyDecision(catalog, later, later.sceneId, shared.id, origin);
      assert.deepEqual(repeated, { ok: false, reason: 'ACTION_BLOCKED', save: later, blockedBy: shared.id });
    }
  }
});

test('availableActions ofereix quatre opcions legals en català i castellà a totes les escenes', () => {
  for (const situation of catalog.situations) {
    const situationActions = catalog.actions.filter((action) => action.situationId === situation.id);
    const pending = [newGame(catalog, 'opcions-totes', 'ca', situation.id)];
    const visited = new Set<string>();
    for (const save of pending) {
      const blocked = situationActions.filter(({ id }) => blockingDecision(catalog, save.decisions, id));
      // Els bloquejos i l'escena determinen les opcions. Historials equivalents només es proven un cop.
      const key = [save.sceneId, ...blocked.map(({ id }) => id)].join('|');
      if (visited.has(key)) continue;
      visited.add(key);

      const ca = new Set(availableActions(catalog, save, 'ca'));
      const es = new Set(availableActions(catalog, save, 'es'));
      assert.equal(ca.size, 4, key);
      assert.deepEqual(ca, es, key);

      const scene = findScene(catalog, save.sceneId)!;
      const legal = scene.actionIds.flatMap((id) => {
        const result = applyDecision(catalog, save, scene.id, id, 'gemini');
        return result.ok ? [result] : [];
      });
      const legalIds = new Set(legal.map(({ event }) => event.actionId));
      assert.ok([...ca].every((id) => legalIds.has(id)), key);

      for (const { save: decided } of legal) {
        const following = next(decided);
        if (following.phase === 'decision') pending.push(following);
      }
    }
  }
});
