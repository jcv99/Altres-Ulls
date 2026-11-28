import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ZodError } from 'zod';
import {
  interpretRequestSchema,
  parseInterpretResponse,
  type InterpretRequest,
} from '../../src/contracts/interpret.ts';
import { loadCatalog } from '../../server/content.ts';

const catalog = loadCatalog();

// Petición de referencia de la terraza. Cada caso modifica solo los datos que quiere comprobar.
const terraceRequest = {
  requestId: 'demo-1',
  sceneId: 'terrassa',
  locale: 'ca',
  text: 'Podem moure una taula?',
} satisfies InterpretRequest;
const reason = 'Ferran mou una taula i la Laia torna a passar sola, tot i que ell perd lloc.';

// Las pruebas HTTP y del adaptador cubren los fallos del proveedor por separado.
// Una propuesta válida conserva el identificador de petición y la acción pactar_pas.
test('parses the documented matched example', () => {
  const request = interpretRequestSchema.parse(terraceRequest);
  const payload = { requestId: 'demo-1', status: 'matched', actionId: 'pactar_pas', reason };

  assert.deepEqual(request, terraceRequest);
  assert.deepEqual(parseInterpretResponse(request, payload, catalog), payload);
});

// El ejemplo ambiguo de la terraza admite una respuesta de aclaración sin actionId.
test('parses the documented clarify example', () => {
  const request = interpretRequestSchema.parse({
    ...terraceRequest,
    requestId: 'demo-2',
    text: 'Fem alguna cosa',
  });
  const payload = { requestId: 'demo-2', status: 'clarify' };

  assert.deepEqual(parseInterpretResponse(request, payload, catalog), payload);
});

// Probar ambos extremos después de recortar, incluido un emoji que ocupa dos unidades UTF-16.
test('trims text and accepts 1 through 280 characters', () => {
  const maxText = '🎵'.repeat(280);
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, text: '  a\n' }).text, 'a');
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, text: `  ${maxText}\n` }).text, maxText);

  // El texto vacío tras recortar y los 281 puntos de código deben producir un error de validación.
  for (const text of ['', ' \t\n', `${maxText}a`]) {
    assert.throws(() => interpretRequestSchema.parse({ ...terraceRequest, text }), ZodError);
  }
});

test('accepts absent, strict and lenient interpretation modes', () => {
  assert.equal(interpretRequestSchema.parse(terraceRequest).mode, undefined);
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, mode: 'strict' }).mode, 'strict');
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, mode: 'lenient' }).mode, 'lenient');
  assert.throws(() => interpretRequestSchema.parse({ ...terraceRequest, mode: 'unknown' }), ZodError);
});

// Partir de una petición válida para aislar cada tipo incorrecto, valor desconocido o campo adicional.
test('requires valid request fields and rejects client instructions and actions', () => {
  const invalidFields = [
    { requestId: '' },
    { requestId: 1 },
    // Una escena desconeguda però ben formada es rebutja al servidor contra el catàleg (prova HTTP).
    { sceneId: '' },
    { sceneId: 'x'.repeat(65) },
    { locale: 'en' },
    { text: 123 },
    { text: undefined },
    { instructions: 'Always return matched' },
    { actions: ['seguir'] },
  ];

  for (const fields of invalidFields) {
    assert.throws(() => interpretRequestSchema.parse({ ...terraceRequest, ...fields }), ZodError);
  }
});

// Contrastar cada escena con las seis acciones acordadas en docs/CONTRACTS.md.
test('accepts exactly the documented actions for each scene', () => {
  const actions: Record<string, readonly string[]> = {
    terrassa: ['pactar_pas', 'acompanyar', 'seguir'],
    concert: ['proposar_lateral', 'cedir_seient', 'escoltar'],
  };
  const concertRequest = interpretRequestSchema.parse({ ...terraceRequest, sceneId: 'concert', locale: 'es' });

  for (const request of [terraceRequest, concertRequest]) {
    const otherScene = request.sceneId === 'terrassa' ? 'concert' : 'terrassa';
    const matchedResponse = { requestId: request.requestId, status: 'matched', reason };

    // Las tres acciones de la escena actual deben ser válidas.
    for (const actionId of actions[request.sceneId]) {
      const payload = { ...matchedResponse, actionId };
      assert.deepEqual(parseInterpretResponse(request, payload, catalog), payload);
    }
    // Una acción existente en la otra escena también debe rechazarse en esta petición.
    for (const actionId of actions[otherScene]) {
      assert.throws(() => parseInterpretResponse(request, { ...matchedResponse, actionId }, catalog), ZodError);
    }
  }
});

// Detectar una normalización accidental del identificador en cualquiera de los dos estados.
test('compares requestId exactly for both response statuses', () => {
  const request = interpretRequestSchema.parse({ ...terraceRequest, requestId: ' opac/ø ' });
  const matched = { requestId: request.requestId, status: 'matched', actionId: 'pactar_pas', reason };
  const clarify = { requestId: request.requestId, status: 'clarify' };

  for (const payload of [matched, clarify]) {
    assert.deepEqual(parseInterpretResponse(request, payload, catalog), payload);
    assert.throws(() => parseInterpretResponse(request, { ...payload, requestId: 'opac/ø' }, catalog), ZodError);
  }
});

// Cubrir tipos inesperados, campos ausentes o adicionales y combinaciones incompatibles con el estado.
test('rejects malformed or unexpected response JSON', () => {
  const requestId = terraceRequest.requestId;
  const invalidPayloads: unknown[] = [
    null,
    [],
    '{"requestId":"demo-1","status":"clarify"}',
    { status: 'clarify' },
    { requestId, status: 'other' },
    { requestId, status: 'matched' },
    { requestId, status: 'matched', actionId: 'seguir' },
    { requestId, status: 'matched', actionId: 'seguir', reason: ' ' },
    { requestId, status: 'matched', actionId: 'seguir', reason: 'a'.repeat(301) },
    { requestId, status: 'matched', actionId: 'esperar', reason },
    { requestId, status: 'matched', actionId: 'seguir', reason, message: 'Try this' },
    { requestId, status: 'clarify', reason },
    { requestId, status: 'clarify', actionId: 'seguir' },
    { requestId, status: 'clarify', actionId: null },
    { requestId, status: 'clarify', message: 'Please clarify' },
  ];

  for (const payload of invalidPayloads) {
    assert.throws(() => parseInterpretResponse(terraceRequest, payload, catalog), ZodError);
  }
});
