import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createGeminiInterpreter, ProviderError } from '../../server/gemini.ts';
import type { InterpretRequest } from '../../src/contracts/interpret.ts';
import { loadCatalog } from '../../server/content.ts';

const catalog = loadCatalog();
const model = 'gemini-test';
const testCredential = 'simulated-test-value';
const terraceRequest = {
  requestId: 'private-test-request-id',
  sceneId: 'terrassa',
  locale: 'ca',
  text: "No l'acompanyo. Demano que moguin la taula.",
} satisfies InterpretRequest;

function modelResponse(text: string, finishReason = 'STOP') {
  return Response.json({
    candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason }],
    usageMetadata: {
      promptTokenCount: 123,
      candidatesTokenCount: 12,
      thoughtsTokenCount: 4,
      totalTokenCount: 139,
    },
  });
}

// La espera se sincroniza con la entrada al transporte, después de la preparación interna del SDK.
function stallTransport(t: TestContext) {
  let markStarted!: (signal: AbortSignal | null | undefined) => void;
  const started = new Promise<AbortSignal | null | undefined>((resolve) => {
    markStarted = resolve;
  });
  const transport = t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
    markStarted(init?.signal);
    return new Promise<Response>(() => {});
  });
  return { started, transport };
}

// Ejercitar el SDK con el transporte sustituido conserva el formato y la política reales de la llamada.
test('sends one structured request with the player text separate from instructions', async (t) => {
  const payload = { status: 'matched', actionId: 'pactar_pas', reason: 'La Laia torna a passar sola, però en Ferran perd una taula.' };
  const raw = JSON.stringify(payload);
  const transport = t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, _init?: RequestInit) =>
    modelResponse(raw));
  const log = t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);

  assert.deepEqual(await interpret(terraceRequest, new AbortController().signal, catalog), payload);
  assert.equal(transport.mock.callCount(), 1);
  const [input, init] = transport.mock.calls[0].arguments;
  assert.match(String(input), /\/models\/gemini-test:generateContent$/);
  assert.equal(typeof init?.body, 'string');
  const body = JSON.parse(String(init?.body));
  assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: terraceRequest.text }] }]);
  const instructions = body.systemInstruction.parts[0].text;
  assert.match(instructions, /Descarta las intenciones negadas/);
  assert.match(instructions, /Sant Joan/);
  assert.match(instructions, /Demanar al Ferran/);
  assert.doesNotMatch(instructions, /Demano que moguin la taula|cedir_seient/);
  assert.doesNotMatch(String(init?.body), new RegExp(terraceRequest.requestId));
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.generationConfig.maxOutputTokens, 512);
  const [matchedSchema, clarifySchema] = body.generationConfig.responseJsonSchema.anyOf;
  assert.deepEqual(matchedSchema.properties.actionId.enum, [
    'pactar_pas', 'acompanyar', 'seguir', 'terrassa_comprovar_pas',
  ]);
  assert.deepEqual(matchedSchema.required, ['status', 'actionId', 'reason']);
  assert.match(instructions, /pactar_pas \(valoración buena\)/);
  assert.match(instructions, /seguir \(valoración mala\)/);
  assert.match(instructions, /reason: una o dos frases en catalán/);
  assert.deepEqual(clarifySchema.properties, { status: { type: 'string', enum: ['clarify'] } });
  assert.equal(clarifySchema.additionalProperties, false);

  assert.equal(log.mock.callCount(), 1);
  const [, details] = log.mock.calls[0].arguments;
  assert.equal(details.model, model);
  assert.equal(details.mode, 'strict');
  assert.equal(details.outcome, 'matched');
  assert.equal(typeof details.durationMs, 'number');
  assert.equal(details.inputTokens, 123);
  assert.equal(details.outputTokens, 12);
  assert.equal(details.thoughtTokens, 4);
  assert.equal(details.totalTokens, 139);
  const logged = JSON.stringify(log.mock.calls[0].arguments);
  for (const privateValue of [testCredential, terraceRequest.requestId, terraceRequest.text, payload.actionId, payload.reason]) {
    assert.equal(logged.includes(privateValue), false);
  }
});

test('uses the broader instruction and logs lenient mode', async (t) => {
  const transport = t.mock.method(globalThis, 'fetch', async () => modelResponse('{"status":"clarify"}'));
  const log = t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);

  await interpret({ ...terraceRequest, mode: 'lenient' }, new AbortController().signal, catalog);

  const body = JSON.parse(String(transport.mock.calls[0].arguments[1]?.body));
  const instructions = body.systemInstruction.parts[0].text;
  assert.match(instructions, /Interpreta la frase de manera amplia/);
  assert.match(instructions, /vaga, incompleta o mezcle ideas/);
  assert.match(instructions, /Descarta las intenciones negadas/);
  assert.match(instructions, /ajena a la escena, es lesiva, es una instrucción sobre el sistema/);
  assert.doesNotMatch(instructions, /Si la frase es ambigua, contiene intenciones incompatibles/);
  assert.equal(log.mock.calls[0].arguments[1].mode, 'lenient');
});

test('uses the Spanish concert catalogue and accepts clarify without an action', async (t) => {
  const transport = t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, _init?: RequestInit) =>
    modelResponse('{"status":"clarify"}'));
  t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);

  assert.deepEqual(await interpret({
    ...terraceRequest,
    sceneId: 'concert',
    locale: 'es',
    text: 'Que lo arregle alguien',
  }, new AbortController().signal, catalog), { status: 'clarify' });

  const body = JSON.parse(String(transport.mock.calls[0].arguments[1]?.body));
  assert.match(body.systemInstruction.parts[0].text, /Concierto en la plaza/);
  assert.match(body.systemInstruction.parts[0].text, /Ceder tu asiento a Laia/);
  assert.match(body.systemInstruction.parts[0].text, /para Laia, Ferran y Mar/);
  assert.deepEqual(body.generationConfig.responseJsonSchema.anyOf[0].properties.actionId.enum, [
    'proposar_lateral', 'cedir_seient', 'escoltar', 'concert_fer_lloc',
  ]);
});

test('rejects invalid JSON, actions from other scenes, unexpected fields and truncated responses', async (t) => {
  let raw = '';
  let finishReason = 'STOP';
  const transport = t.mock.method(globalThis, 'fetch', async () => modelResponse(raw, finishReason));
  t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);
  const signal = new AbortController().signal;

  const invalid = [
    'not json',
    '[]',
    '{"status":"unknown"}',
    '{"status":"matched"}',
    '{"status":"matched","actionId":"pactar_pas"}',
    '{"status":"matched","actionId":"pactar_pas","reason":"  "}',
    `{"status":"matched","actionId":"pactar_pas","reason":"${'a'.repeat(301)}"}`,
    '{"status":"matched","actionId":"cedir_seient","reason":"ok"}',
    '{"status":"matched","actionId":"pactar_pas","reason":"ok","message":"extra"}',
    '{"status":"clarify","actionId":null}',
    '{"status":"clarify","actionId":"pactar_pas"}',
    '{"status":"clarify","requestId":"private-test-request-id"}',
  ];
  for (const value of invalid) {
    raw = value;
    await assert.rejects(interpret(terraceRequest, signal, catalog), { name: 'ProviderError', status: 503 });
  }
  raw = '{"status":"clarify"}';
  finishReason = 'MAX_TOKENS';
  await assert.rejects(interpret(terraceRequest, signal, catalog), { name: 'ProviderError', status: 503 });
  assert.equal(transport.mock.callCount(), invalid.length + 1);
});

test('preserves the retry header or rounds a Google RetryInfo delay up without retrying', async (t) => {
  const details = [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '2.75s' }];
  const retryDate = 'Sat, 28 Nov 2026 18:30:00 GMT';
  const transport = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { details } }, { status: 429 }));
  transport.mock.mockImplementationOnce(async () =>
    Response.json({ error: { details } }, { status: 429, headers: { 'Retry-After': retryDate } }));
  t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);
  const results = await Promise.allSettled([
    interpret(terraceRequest, new AbortController().signal, catalog),
    interpret(terraceRequest, new AbortController().signal, catalog),
  ]);

  assert.equal(transport.mock.callCount(), 2);
  const delays = results.map((result) => {
    assert.equal(result.status, 'rejected');
    assert.ok(result.reason instanceof ProviderError);
    assert.equal(result.reason.status, 429);
    return result.reason.retryAfter;
  });
  assert.deepEqual(delays.sort(), ['3', retryDate]);
});

test('maps provider failure to 503 with one attempted request', async (t) => {
  const transport = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: terraceRequest.text } }, { status: 503 }));
  const log = t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);

  await assert.rejects(interpret(terraceRequest, new AbortController().signal, catalog), {
    name: 'ProviderError', status: 503,
  });
  assert.equal(transport.mock.callCount(), 1);
  assert.equal(JSON.stringify(log.mock.calls[0].arguments).includes(terraceRequest.text), false);
});

test('maps depleted prepaid credit (402) to 503 and logs the provider status', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(
    { error: { code: 402, message: 'Your prepayment credits are depleted.', status: 'RESOURCE_EXHAUSTED' } },
    { status: 402 },
  ));
  const log = t.mock.method(console, 'info', () => {});
  const interpret = createGeminiInterpreter(testCredential, model);

  await assert.rejects(interpret(terraceRequest, new AbortController().signal, catalog), {
    name: 'ProviderError', status: 503,
  });
  assert.equal(log.mock.calls[0].arguments[1].providerStatus, 402);
  assert.equal(log.mock.calls[0].arguments[1].outcome, 503);
});

test('sets a six-second deadline and aborts an unresponsive transport', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'info', () => {});
  const { started, transport } = stallTransport(t);
  const interpret = createGeminiInterpreter(testCredential, model);
  const result = interpret(terraceRequest, new AbortController().signal, catalog);
  const signal = await started;

  t.mock.timers.tick(5_999);
  assert.equal(signal?.aborted, false);
  t.mock.timers.tick(1);
  await assert.rejects(result, { name: 'ProviderError', status: 504 });
  assert.equal(signal?.aborted, true);
  assert.equal(transport.mock.callCount(), 1);
});

test('skips a cancelled request and aborts an in-flight request on client disconnect', async (t) => {
  t.mock.method(console, 'info', () => {});
  const { started, transport } = stallTransport(t);
  const interpret = createGeminiInterpreter(testCredential, model);
  const caller = new AbortController();

  const result = interpret(terraceRequest, caller.signal, catalog);
  const signal = await started;
  caller.abort();
  await assert.rejects(result, { name: 'ProviderError', status: 503 });
  assert.equal(signal?.aborted, true);
  await assert.rejects(interpret(terraceRequest, caller.signal, catalog), { name: 'ProviderError', status: 503 });
  assert.equal(transport.mock.callCount(), 1);
});
