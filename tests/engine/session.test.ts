import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../server/content.ts';
import { initialReading, readSession, SAVE_KEY, writeSession, type SavedSession } from '../../src/engine/session.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  selectEnding,
  type SaveV1,
} from '../../src/engine/turn.ts';

const catalog = loadCatalog();

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
  };
}

function decide(save: SaveV1, actionId: string) {
  const result = applyDecision(catalog, save, save.sceneId, actionId, 'gemini');
  assert.ok(result.ok, `${save.sceneId}: ${actionId}`);
  return result;
}

function session(
  save: SaveV1,
  reading: SavedSession['reading'] = null,
  proposalActionId: SavedSession['proposalActionId'] = null,
): SavedSession {
  return { save, reading, proposalActionId };
}

function reload(storage: ReturnType<typeof memoryStorage>, saved: SavedSession) {
  assert.ok(writeSession(saved, () => storage));
  const raw = storage.getItem('altres-ulls.save');
  assert.ok(raw);
  assert.deepEqual(JSON.parse(raw), saved);
  const loaded = readSession(catalog, () => storage);
  assert.equal(loaded.status, 'ready');
  assert.deepEqual(loaded.session, saved);
  return loaded;
}

const firstWorld = {
  pactar_pas: { facts: ['pas_obert'], satisfaction: { laia: 2, ferran: -1, mar: 0 } },
  acompanyar: { facts: ['volta_compartida'], satisfaction: { laia: 1, ferran: 0, mar: 0 } },
  seguir: { facts: ['pas_pendent'], satisfaction: { laia: -1, ferran: 1, mar: 0 } },
} as const;
const secondFacts = {
  proposar_lateral: 'public_lateral',
  cedir_seient: 'seient_cedit',
  escoltar: 'concert_segueix',
} as const;

// Satisfacció final de la Laia, en Ferran i la Mar segons docs/CONTRACTS.md.
const routes = [
  ['pactar_pas', 'proposar_lateral', 3, -1, -1, 'placa_deixa_pas'],
  ['pactar_pas', 'cedir_seient', 3, -1, 1, 'placa_deixa_pas'],
  ['pactar_pas', 'escoltar', 2, 0, 1, 'placa_deixa_pas'],
  ['acompanyar', 'proposar_lateral', 2, 0, -1, 'placa_deixa_pas'],
  ['acompanyar', 'cedir_seient', 2, 0, 1, 'primera_fila'],
  ['acompanyar', 'escoltar', 0, 1, 1, 'acaba_musica'],
  ['seguir', 'proposar_lateral', 0, 1, -1, 'placa_deixa_pas'],
  ['seguir', 'cedir_seient', 0, 1, 1, 'primera_fila'],
  ['seguir', 'escoltar', -2, 2, 1, 'acaba_musica'],
] as const;

for (const [day1, day2, laia, ferran, mar, ending] of routes) {
  test(`la represa conserva la partida i les conseqüències de ${day1} → ${day2}`, () => {
    const storage = memoryStorage();
    const start = newGame(catalog, 'partida-prova', 'es');

    const firstReading = initialReading(catalog, start);
    assert.deepEqual(firstReading, { beat: 0, paragraphs: 2 });
    assert.equal(reload(storage, session(start, firstReading)).outcome, null);
    const firstProposal = reload(storage, session(start, null, day1));
    assert.equal(firstProposal.outcome, null);

    const first = decide(firstProposal.session.save, day1);
    const afterFirst = reload(storage, session(first.save));
    assert.deepEqual(afterFirst.outcome, { event: first.event, effects: first.effects });
    assert.deepEqual(deriveWorld(catalog, afterFirst.session.save.decisions), firstWorld[day1]);

    const concert = continueAfterConsequences(catalog, afterFirst.session.save);
    assert.equal(concert.sceneId, 'concert');
    const concertReading = initialReading(catalog, concert);
    assert.deepEqual(concertReading, { beat: 0, paragraphs: 2 });
    assert.equal(reload(storage, session(concert, { beat: 0, paragraphs: 2 })).outcome, null);
    assert.equal(reload(storage, session(concert, { beat: 1, paragraphs: 1 })).outcome, null);
    const secondProposal = reload(storage, session(concert, null, day2));
    assert.equal(secondProposal.outcome, null);

    const second = decide(secondProposal.session.save, day2);
    const afterSecond = reload(storage, session(second.save));
    assert.deepEqual(afterSecond.outcome, { event: second.event, effects: second.effects });
    assert.deepEqual(second.effects.satisfaction, { laia, ferran, mar });

    const ended = continueAfterConsequences(catalog, afterSecond.session.save);
    assert.equal(ended.phase, 'ended');
    const restored = reload(storage, session(ended));
    const world = deriveWorld(catalog, restored.session.save.decisions);
    assert.deepEqual(restored.session.save.decisions, [first.event, second.event]);
    assert.deepEqual(world, {
      facts: [...firstWorld[day1].facts, secondFacts[day2]],
      satisfaction: { laia, ferran, mar },
    });
    assert.equal(selectEnding(catalog, world.facts, 'placa').id, ending);
  });
}

test('distingeix un registre buit, incompatible i un emmagatzematge bloquejat', () => {
  const storage = memoryStorage();
  const saved = session(newGame(catalog, 'partida-prova'));
  const blocked = () => { throw new Error('Emmagatzematge bloquejat'); };

  assert.equal(readSession(catalog, () => storage).status, 'empty');
  storage.setItem(SAVE_KEY, '{"save":');
  assert.equal(readSession(catalog, () => storage).status, 'incompatible');
  assert.equal(readSession(catalog, blocked).status, 'unavailable');
  assert.equal(readSession(catalog, () => ({ getItem: blocked })).status, 'unavailable');
  assert.equal(writeSession(saved, blocked), false);
  assert.equal(writeSession(saved, () => ({ setItem: blocked })), false);
});

test('conserva proposalSource options i accepta partides anteriors sense el camp', () => {
  const storage = memoryStorage();
  const save = newGame(catalog, 'partida-proposta');
  const withOptions: SavedSession = {
    save,
    reading: null,
    proposalActionId: 'pactar_pas',
    proposalSource: 'options',
  };
  assert.deepEqual(reload(storage, withOptions).session, withOptions);

  const legacy: SavedSession = { save, reading: null, proposalActionId: 'pactar_pas' };
  assert.deepEqual(reload(storage, legacy).session, legacy);
});

test('rebutja versions incompatibles, decisions il·legals, fases i estats de lectura invàlids', () => {
  const storage = memoryStorage();
  const start = newGame(catalog, 'partida-prova');
  const first = decide(start, 'pactar_pas');
  const concert = continueAfterConsequences(catalog, first.save);
  const second = decide(concert, 'escoltar');

  const invalid = {
    'versió del format': { ...session(start), save: { ...start, schemaVersion: 2 } },
    'versió del catàleg': session({ ...start, contentVersion: 'anterior' }),
    'versió d’un esdeveniment': session({
      ...first.save,
      decisions: [{ ...first.event, contentVersion: 'anterior' }],
    }),
    'acció aliena a l’escena': session({
      ...first.save,
      decisions: [{ ...first.event, actionId: second.event.actionId }],
    }),
    'decisió duplicada': session({ ...first.save, decisions: [first.event, first.event] }),
    'esdeveniments desordenats': session({ ...second.save, decisions: [second.event, first.event] }),
    'escena omesa': session({ ...concert, decisions: [] }),
    'conseqüències sense decisió': session({ ...start, phase: 'consequences' }),
    'epíleg abans de l’última escena': session({ ...first.save, phase: 'ended' }),
    'rèplica inexistent': session(start, { beat: 99, paragraphs: 1 }),
    'paràgraf inexistent': session(concert, { beat: 0, paragraphs: 3 }),
    'paràgraf no visible': session(start, { beat: 0, paragraphs: 0 }),
    'lectura durant les conseqüències': session(first.save, { beat: 0, paragraphs: 1 }),
    'proposta d’una altra escena': session(start, null, 'escoltar'),
    'proposta durant la lectura': session(start, { beat: 0, paragraphs: 1 }, 'pactar_pas'),
    'proposta durant les conseqüències': session(first.save, null, 'pactar_pas'),
  };
  for (const [description, saved] of Object.entries(invalid)) {
    storage.setItem(SAVE_KEY, JSON.stringify(saved));
    assert.equal(readSession(catalog, () => storage).status, 'incompatible', description);
  }
});
