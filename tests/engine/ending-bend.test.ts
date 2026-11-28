import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../server/content.ts';
import { factIds, selectEndingBend, type EndingId, type FactId } from '../../src/engine/ending/bend.ts';
import { selectEnding } from '../../src/engine/turn.ts';

// Fets acumulats als nou recorreguts de la taula canònica (dia 1 → dia 2).
const routes: Array<[string, FactId[], EndingId]> = [
  ['pactar_pas → proposar_lateral', ['pas_obert', 'public_lateral'], 'placa_deixa_pas'],
  ['pactar_pas → cedir_seient', ['pas_obert', 'seient_cedit'], 'placa_deixa_pas'],
  ['pactar_pas → escoltar', ['pas_obert', 'concert_segueix'], 'placa_deixa_pas'],
  ['acompanyar → proposar_lateral', ['volta_compartida', 'public_lateral'], 'placa_deixa_pas'],
  ['acompanyar → cedir_seient', ['volta_compartida', 'seient_cedit'], 'primera_fila'],
  ['acompanyar → escoltar', ['volta_compartida', 'concert_segueix'], 'acaba_musica'],
  ['seguir → proposar_lateral', ['pas_pendent', 'public_lateral'], 'placa_deixa_pas'],
  ['seguir → cedir_seient', ['pas_pendent', 'seient_cedit'], 'primera_fila'],
  ['seguir → escoltar', ['pas_pendent', 'concert_segueix'], 'acaba_musica'],
];

for (const [route, facts, expected] of routes) {
  test(`Bend selectEnding: ${route}`, () => {
    assert.equal(selectEndingBend(facts), expected);
  });
}

const factSubsets = Array.from({ length: 2 ** factIds.length }, (_, mask) =>
  factIds.filter((_, index) => (mask & (1 << index)) !== 0));

function expectedEnding(facts: readonly FactId[]): EndingId {
  if (facts.includes('pas_obert') || facts.includes('public_lateral')) return 'placa_deixa_pas';
  if (facts.includes('seient_cedit')) return 'primera_fila';
  return 'acaba_musica';
}

test('Bend selectEnding cobreix tots els 64 subconjunts de fets', () => {
  for (const facts of factSubsets) {
    assert.equal(selectEndingBend(facts), expectedEnding(facts), facts.join(', ') || 'cap fet');
  }
});

test('Bend selectEnding no depèn de l’ordre dels fets', () => {
  for (const facts of factSubsets) {
    const expected = expectedEnding(facts);
    assert.equal(selectEndingBend([...facts].reverse()), expected, `ordre invers: ${facts.join(', ')}`);
    if (facts.length > 1) {
      const rotated = [...facts.slice(1), facts[0]];
      assert.equal(selectEndingBend(rotated), expected, `rotació: ${facts.join(', ')}`);
    }
  }
});

test('Bend selectEnding ignora els fets repetits', () => {
  for (const fact of factIds) {
    assert.equal(selectEndingBend([fact, fact, fact]), selectEndingBend([fact]), fact);
  }
  const facts: FactId[] = ['seient_cedit', 'volta_compartida', 'pas_obert', 'seient_cedit'];
  assert.equal(selectEndingBend(facts), 'placa_deixa_pas');
});

// La demostració Bend cobreix els tres finals actuals. Si endings.csv canvia aquestes regles,
// aquesta prova falla: cal actualitzar ending.bend o acceptar que la prova ja no s'hi aplica.
test('endings.csv dona el mateix final que la versió demostrada amb Bend', () => {
  const catalog = loadCatalog();
  for (const facts of factSubsets) {
    assert.equal(selectEnding(catalog, facts, 'placa').id, selectEndingBend(facts), facts.join(', ') || 'cap fet');
  }
});
