import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ZodError } from 'zod';
import {
  interpretRequestSchema,
  parseInterpretResponse,
  type InterpretRequest,
} from '../../src/contracts/interpret.ts';

const terraceRequest = {
  requestId: 'demo-1',
  sceneId: 'terrassa',
  locale: 'ca',
  text: 'Podem moure una taula?',
} satisfies InterpretRequest;

test('parses the documented matched example', () => {
  const request = interpretRequestSchema.parse(terraceRequest);
  const payload = { requestId: 'demo-1', status: 'matched', actionId: 'pactar_pas' };

  assert.deepEqual(request, terraceRequest);
  assert.deepEqual(parseInterpretResponse(request, payload), payload);
});

test('parses the documented clarify example', () => {
  const request = interpretRequestSchema.parse({
    ...terraceRequest,
    requestId: 'demo-2',
    text: 'Fem alguna cosa',
  });
  const payload = { requestId: 'demo-2', status: 'clarify' };

  assert.deepEqual(parseInterpretResponse(request, payload), payload);
});

test('trims text and accepts 1 through 280 characters', () => {
  const maxText = '🎵'.repeat(280);
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, text: '  a\n' }).text, 'a');
  assert.equal(interpretRequestSchema.parse({ ...terraceRequest, text: `  ${maxText}\n` }).text, maxText);

  for (const text of ['', ' \t\n', `${maxText}a`]) {
    assert.throws(() => interpretRequestSchema.parse({ ...terraceRequest, text }), ZodError);
  }
});

test('requires valid request fields and rejects client instructions and actions', () => {
  const invalidFields = [
    { requestId: '' },
    { requestId: 1 },
    { sceneId: 'placa' },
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

test('accepts exactly the documented actions for each scene', () => {
  const actions = {
    terrassa: ['pactar_pas', 'acompanyar', 'seguir'],
    concert: ['proposar_lateral', 'cedir_seient', 'escoltar'],
  } as const;
  const concertRequest = interpretRequestSchema.parse({ ...terraceRequest, sceneId: 'concert', locale: 'es' });

  for (const request of [terraceRequest, concertRequest]) {
    const otherScene = request.sceneId === 'terrassa' ? 'concert' : 'terrassa';
    const matchedResponse = { requestId: request.requestId, status: 'matched' };

    for (const actionId of actions[request.sceneId]) {
      const payload = { ...matchedResponse, actionId };
      assert.deepEqual(parseInterpretResponse(request, payload), payload);
    }
    for (const actionId of actions[otherScene]) {
      assert.throws(() => parseInterpretResponse(request, { ...matchedResponse, actionId }), ZodError);
    }
  }
});

test('compares requestId exactly for both response statuses', () => {
  const request = interpretRequestSchema.parse({ ...terraceRequest, requestId: ' opac/ø ' });
  const matched = { requestId: request.requestId, status: 'matched', actionId: 'pactar_pas' };
  const clarify = { requestId: request.requestId, status: 'clarify' };

  for (const payload of [matched, clarify]) {
    assert.deepEqual(parseInterpretResponse(request, payload), payload);
    assert.throws(() => parseInterpretResponse(request, { ...payload, requestId: 'opac/ø' }), ZodError);
  }
});

test('rejects malformed or unexpected response JSON', () => {
  const requestId = terraceRequest.requestId;
  const invalidPayloads: unknown[] = [
    null,
    [],
    '{"requestId":"demo-1","status":"clarify"}',
    { status: 'clarify' },
    { requestId, status: 'other' },
    { requestId, status: 'matched' },
    { requestId, status: 'matched', actionId: 'esperar' },
    { requestId, status: 'matched', actionId: 'seguir', message: 'Try this' },
    { requestId, status: 'clarify', actionId: 'seguir' },
    { requestId, status: 'clarify', actionId: null },
    { requestId, status: 'clarify', message: 'Please clarify' },
  ];

  for (const payload of invalidPayloads) {
    assert.throws(() => parseInterpretResponse(terraceRequest, payload), ZodError);
  }
});
