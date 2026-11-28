import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../server/content.ts';
import { selectEndingBend, type EndingId, type FactId } from '../../src/engine/ending/bend.ts';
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

test('Bend selectEnding no depèn de l’ordre dels fets', () => {
  assert.equal(selectEndingBend(['seient_cedit', 'pas_obert']), 'placa_deixa_pas');
  assert.equal(selectEndingBend([]), 'acaba_musica');
});

// La demostració Bend cobreix els tres finals actuals. Si endings.csv canvia aquestes regles,
// aquesta prova falla: cal actualitzar ending.bend o acceptar que la prova ja no s'hi aplica.
test('endings.csv dona el mateix final que la versió demostrada amb Bend', () => {
  const catalog = loadCatalog();
  for (const [route, facts] of routes) {
    assert.equal(selectEnding(catalog, facts).id, selectEndingBend(facts), route);
  }
});
