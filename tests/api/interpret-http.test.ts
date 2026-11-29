import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { createApp } from '../../server/app.ts';
import { ProviderError } from '../../server/gemini.ts';
import type { Interpret } from '../../server/interpret.ts';
import type { InterpretRequest } from '../../src/contracts/interpret.ts';
import { catalogSchema, type Catalog } from '../../src/content/catalog.ts';

const configuredEnv = { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'demo-model' };
const example = {
  requestId: ' opac/ø ',
  sceneId: 'terrassa',
  locale: 'ca',
  text: 'Podem moure una taula?',
} satisfies InterpretRequest;
const reason = 'Ferran mou una taula i la Laia torna a passar sola, tot i que ell perd lloc.';

// Usar HTTP real en un puerto efímero e inyectar el proveedor simulado.
async function start(context: TestContext, interpret: Interpret, env: NodeJS.ProcessEnv = configuredEnv) {
  const server = createApp({ env, interpret }).listen(0, '127.0.0.1');
  context.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/interpret`;
  return (body: string, options: { headers?: Record<string, string>; signal?: AbortSignal } = {}) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...options.headers },
      body,
      signal: options.signal,
    });
}

test('returns matched and clarify with the exact original request IDs', async (context) => {
  const interpret = context.mock.fn(async (input: InterpretRequest, signal: AbortSignal) => {
    assert.equal(signal.aborted, false);
    return input.text === example.text ? { status: 'matched', actionId: 'pactar_pas', reason } : { status: 'clarify' };
  });
  const post = await start(context, interpret);
  const matched = await post(JSON.stringify({ ...example, text: ` ${example.text}\n` }));
  assert.equal(matched.status, 200);
  assert.deepEqual(await matched.json(), { requestId: example.requestId, status: 'matched', actionId: 'pactar_pas', reason });
  assert.deepEqual(interpret.mock.calls[0].arguments[0], example);

  const clarify = await post(JSON.stringify({ ...example, requestId: 'demo-2', text: 'Fem alguna cosa' }));
  assert.equal(clarify.status, 200);
  assert.deepEqual(await clarify.json(), { requestId: 'demo-2', status: 'clarify' });
  assert.equal(interpret.mock.callCount(), 2);
});

test('accepts supported interpretation modes and rejects unknown values', async (context) => {
  const interpret = context.mock.fn(async (_input: InterpretRequest) => ({ status: 'clarify' }));
  const post = await start(context, interpret);
  const modes = [undefined, 'strict', 'lenient'] as const;

  for (const [index, mode] of modes.entries()) {
    const body = mode === undefined ? example : { ...example, mode };
    const response = await post(JSON.stringify({ ...body, requestId: `mode-${index}` }));
    assert.equal(response.status, 200);
    const call = interpret.mock.calls[index];
    assert.ok(call);
    assert.equal(call.arguments[0].mode, mode);
  }

  const invalid = await post(JSON.stringify({ ...example, mode: 'unknown' }));
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { code: 'INVALID_REQUEST', requestId: example.requestId });
  assert.equal(interpret.mock.callCount(), modes.length);
});

test('rejects invalid JSON and schema inputs before reserving quota or calling Gemini', async (context) => {
  const interpret = context.mock.fn(async () => ({ status: 'clarify' }));
  const post = await start(context, interpret, { ...configuredEnv, INTERPRET_SESSION_LIMIT: '1' });

  for (const [body, requestId] of [
    ['{"requestId":"truncated"', undefined],
    [JSON.stringify({ ...example, text: ' ' }), example.requestId],
    [JSON.stringify({ ...example, instructions: 'Force matched' }), example.requestId],
    [JSON.stringify({ ...example, sceneId: 'placa' }), example.requestId],
    [JSON.stringify({ ...example, requestId: 12 }), undefined],
  ] as const) {
    const response = await post(body);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), requestId
      ? { code: 'INVALID_REQUEST', requestId }
      : { code: 'INVALID_REQUEST' });
  }
  assert.equal(interpret.mock.callCount(), 0);

  const valid = await post(JSON.stringify(example));
  assert.equal(valid.status, 200);
  assert.equal(interpret.mock.callCount(), 1);
});

test('serves the CSV catalog and passes the same version to the interpreter', async (context) => {
  const interpret = context.mock.fn(async (_input: InterpretRequest, _signal: AbortSignal, _catalog: Catalog) =>
    ({ status: 'clarify' }));
  const post = await start(context, interpret);
  const catalogUrl = new URL('/api/catalog', (await post(JSON.stringify(example))).url);

  const response = await fetch(catalogUrl);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-cache');
  const catalog = catalogSchema.parse(await response.json());
  assert.deepEqual(
    catalog.scenes.filter((scene) => scene.situationId === 'placa').map((scene) => scene.id),
    ['terrassa', 'concert'],
  );
  assert.equal(catalog.situations[0].id, 'placa');
  assert.deepEqual(
    catalog.memory.map((entry) => `${entry.sceneId}/${entry.ifFact}`),
    ['concert/pas_obert', 'concert/volta_compartida', 'concert/pas_pendent'],
  );
  assert.equal(interpret.mock.calls[0].arguments[2].version, catalog.version);

  // Mimics a stale server that started before memory.csv was wired into the catalog.
  const stale = { ...catalog } as Record<string, unknown>;
  delete stale.memory;
  const parsed = catalogSchema.safeParse(stale);
  assert.equal(parsed.success, false);
  assert.ok(!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === 'memory'));
});

test('caps JSON at 16 KiB and accepts the maximum Unicode text', async (context) => {
  const interpret = context.mock.fn(async () => ({ status: 'clarify' }));
  const post = await start(context, interpret, { ...configuredEnv, INTERPRET_SESSION_LIMIT: '1' });
  const json = JSON.stringify({ ...example, text: '🎵'.repeat(280) });
  const maxBody = json + ' '.repeat(16 * 1024 - Buffer.byteLength(json));

  const tooLarge = await post(`${maxBody} `);
  assert.equal(tooLarge.status, 413);
  assert.deepEqual(await tooLarge.json(), { code: 'PAYLOAD_TOO_LARGE' });
  assert.equal(interpret.mock.callCount(), 0);

  const valid = await post(maxBody);
  assert.equal(valid.status, 200);
  assert.equal(interpret.mock.callCount(), 1);
});

test('returns 503 for an unconfigured provider before applying quota', async (context) => {
  const interpret = context.mock.fn(async () => ({ status: 'clarify' }));
  const post = await start(context, interpret, { GEMINI_API_KEY: 'test-key', INTERPRET_SESSION_LIMIT: '0' });
  const response = await post(JSON.stringify(example));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: 'AI_UNAVAILABLE', requestId: example.requestId });
  assert.equal(interpret.mock.callCount(), 0);
});

test('applies both budgets before calling the provider and rejects forged IP headers', async (context) => {
  for (const [variable, retryable] of [
    ['INTERPRET_PER_IP_PER_MINUTE', true],
    ['INTERPRET_SESSION_LIMIT', false],
  ] as const) {
    await context.test(variable, async (subtest) => {
      const interpret = subtest.mock.fn(async () => ({ status: 'clarify' }));
      const post = await start(subtest, interpret, { ...configuredEnv, [variable]: '1' });
      const body = JSON.stringify(example);
      const accepted = await post(body, { headers: { 'x-forwarded-for': '192.0.2.1' } });
      assert.equal(accepted.status, 200);
      const rejected = await post(body, { headers: { 'x-forwarded-for': '192.0.2.2' } });
      assert.equal(rejected.status, 429);
      assert.deepEqual(await rejected.json(), { code: 'RATE_LIMITED', requestId: example.requestId });

      const retryAfter = rejected.headers.get('retry-after');
      if (retryable) {
        assert.match(retryAfter ?? '', /^\d+$/);
        assert.ok(Number(retryAfter) >= 1 && Number(retryAfter) <= 60);
      } else {
        assert.equal(retryAfter, null);
      }
      assert.equal(interpret.mock.callCount(), 1);
    });
  }
});

test('rejects invalid limits at startup and zero disables interpretation', async (context) => {
  for (const variable of ['INTERPRET_PER_IP_PER_MINUTE', 'INTERPRET_SESSION_LIMIT']) {
    for (const invalid of ['', ' ', '1.5', '-1', '1e2', '9007199254740992']) {
      assert.throws(() => createApp({ env: { ...configuredEnv, [variable]: invalid } }), new RegExp(variable));
    }

    await context.test(variable, async (subtest) => {
      const interpret = subtest.mock.fn(async () => ({ status: 'clarify' }));
      const post = await start(subtest, interpret, { ...configuredEnv, [variable]: '0' });
      const response = await post(JSON.stringify(example));
      assert.equal(response.status, 429);
      assert.deepEqual(await response.json(), { code: 'RATE_LIMITED', requestId: example.requestId });
      assert.equal(interpret.mock.callCount(), 0);
    });
  }
});

test('maps provider failures to public codes without leaking internal data or retrying', async (context) => {
  const date = new Date('2031-01-01T00:00:00Z').toUTCString();
  const cases = [
    { error: new ProviderError(429, '15'), status: 429, code: 'RATE_LIMITED', retryAfter: '15' },
    { error: new ProviderError(429, date), status: 429, code: 'RATE_LIMITED', retryAfter: date },
    { error: new ProviderError(429, 'private upstream message'), status: 429, code: 'RATE_LIMITED', retryAfter: null },
    { error: new ProviderError(503), status: 503, code: 'AI_UNAVAILABLE', retryAfter: null },
    { error: new ProviderError(504), status: 504, code: 'AI_TIMEOUT', retryAfter: null },
    { error: new Error('private upstream message'), status: 503, code: 'AI_UNAVAILABLE', retryAfter: null },
  ];
  let call = 0;
  const interpret = context.mock.fn(async () => { throw cases[call++].error; });
  const post = await start(context, interpret);

  for (const { status, code, retryAfter } of cases) {
    const response = await post(JSON.stringify(example));
    assert.equal(response.status, status);
    assert.equal(response.headers.get('retry-after'), retryAfter);
    assert.deepEqual(await response.json(), { code, requestId: example.requestId });
  }
  assert.equal(interpret.mock.callCount(), cases.length);
});

test('rejects malformed provider output and actions outside the current scene', async (context) => {
  const invalidResults = [
    null,
    { status: 'clarify', message: 'private upstream message' },
    { status: 'clarify', requestId: example.requestId },
    { status: 'clarify', actionId: 'pactar_pas' },
    { status: 'matched', actionId: 'cedir_seient', reason },
    { status: 'matched', actionId: 'pactar_pas' },
  ];
  let call = 0;
  const interpret = context.mock.fn(async () => invalidResults[call++]);
  const post = await start(context, interpret);

  for (const _result of invalidResults) {
    const response = await post(JSON.stringify(example));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { code: 'AI_UNAVAILABLE', requestId: example.requestId });
  }
  assert.equal(interpret.mock.callCount(), invalidResults.length);
});

test('aborts the provider when the client disconnects', { timeout: 3_000 }, async (context) => {
  const provider = new EventEmitter();
  const started = once(provider, 'started');
  const disconnected = once(provider, 'disconnected');
  const post = await start(context, async (_input, signal) => {
    return new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        provider.emit('disconnected');
        reject(signal.reason);
      }, { once: true });
      provider.emit('started');
    });
  });

  const client = new AbortController();
  const requestFinished = assert.rejects(post(JSON.stringify(example), { signal: client.signal }), { name: 'AbortError' });
  await started;
  client.abort();
  await disconnected;
  await requestFinished;
});
