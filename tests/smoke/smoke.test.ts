import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { cases, runSmoke, summarize } from '../../scripts/smoke.ts';
import { createApp } from '../../server/app.ts';
import { ProviderError } from '../../server/gemini.ts';
import type { Interpret } from '../../server/interpret.ts';
import type { InterpretRequest } from '../../src/contracts/interpret.ts';

const env = { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'model-simulat' };

async function start(context: TestContext, interpret: Interpret, overrides: NodeJS.ProcessEnv = {}) {
  const server = createApp({ env: { ...env, ...overrides }, interpret }).listen(0, '127.0.0.1');
  context.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return `http://127.0.0.1:${address.port}`;
}

function simulateCase(input: InterpretRequest) {
  // El substitut determinista prova el recorregut HTTP sense classificar cap frase.
  const testCase = cases.find(({ text, sceneId, locale }) =>
    input.text === text && input.sceneId === sceneId && input.locale === locale);
  assert.ok(testCase);
  return testCase.expected === 'clarify' ? { status: 'clarify' } : {
    status: 'matched', actionId: testCase.expected, reason: 'Motiu simulat per a la prova.',
  };
}

test('covers two paraphrases per scene and language and all four controls', () => {
  for (const scene of ['terrassa', 'concert']) {
    for (const locale of ['ca', 'es']) {
      assert.equal(cases.filter((entry) => entry.kind === 'paràfrasi' && entry.sceneId === scene && entry.locale === locale).length, 2);
    }
  }
  assert.deepEqual(cases.slice(8).map(({ kind }) => kind), ['negació', 'doble intenció', 'inviable', 'fora de tema']);
  assert.equal(new Set(cases.map(({ text }) => text)).size, 12);
});

test('evaluates correctness, complete execution, and the strict latency threshold offline', () => {
  const results = cases.map((testCase, index) => ({
    testCase, got: testCase.expected, durationMs: 2_995 + index, valid: true,
  })).reverse();
  assert.deepEqual(summarize(results), { correctParaphrases: 8, correctControls: 4, medianMs: 3_000.5, accepted: false });

  const faster = results.map((result) => ({ ...result, durationMs: result.durationMs - 1 }));
  assert.equal(summarize(faster).medianMs, 2_999.5);
  assert.equal(summarize(faster).accepted, true);
  assert.equal(summarize(results.map((result) => ({ ...result, durationMs: 3_000 }))).accepted, false);
  assert.equal(summarize(faster.slice(1)).accepted, false);
  assert.equal(summarize([]).medianMs, null);

  const [firstControl, ...remaining] = faster;
  assert.equal(summarize([{ ...firstControl, got: 'escoltar' }, ...remaining]).accepted, false);
  const oneWrong = faster.map((result) => result.testCase === cases[0] ? { ...result, got: 'clarify' } : result);
  assert.equal(summarize(oneWrong).correctParaphrases, 7);
  assert.equal(summarize(oneWrong).accepted, true);
  const twoWrong = oneWrong.map((result) => result.testCase === cases[1] ? { ...result, got: 'clarify' } : result);
  assert.equal(summarize(twoWrong).accepted, false);
  const invalid = oneWrong.map((result) => result.testCase === cases[0] ? { ...result, valid: false } : result);
  assert.equal(summarize(invalid).accepted, false);
});

test('sends one phrase by default and reports the configured model and outcome', async (context) => {
  const interpret = context.mock.fn(async (input: InterpretRequest) => simulateCase(input));
  const baseUrl = await start(context, interpret);
  const lines: string[] = [];

  assert.equal(await runSmoke({ baseUrl, all: false, write: (line) => lines.push(line) }), 0);
  assert.equal(interpret.mock.callCount(), 1);
  assert.match(lines.join('\n'), /model=model-simulat mode=strict latència=[\d.]+ ms esperat=pactar_pas obtingut=pactar_pas/);
});

test('paces twelve cases alongside browser calls on the default limit and keeps the process cap', async (context) => {
  context.mock.timers.enable({ apis: ['Date'] });
  const interpret = context.mock.fn(async (input: InterpretRequest) => simulateCase(input));
  const baseUrl = await start(context, interpret, { INTERPRET_SESSION_LIMIT: '14' });
  const { sceneId, locale, text } = cases[0];
  const browserTurn = (requestId: string) => fetch(`${baseUrl}/api/interpret`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId, sceneId, locale, text }),
  });
  for (const requestId of ['browser-1', 'browser-2']) {
    const response = await browserTurn(requestId);
    assert.equal(response.status, 200);
    await response.json();
  }

  const lines: string[] = [];
  const waits: number[] = [];
  assert.equal(await runSmoke({
    baseUrl, all: true, write: (line) => lines.push(line),
    async wait(ms) {
      assert.equal(interpret.mock.callCount(), 10);
      waits.push(ms);
      context.mock.timers.tick(ms);
    },
  }), 0);
  assert.deepEqual(waits, [60_000]);
  assert.equal(interpret.mock.callCount(), 14);
  assert.match(lines.at(-1) ?? '', /^ACCEPTADA · 12\/12 frases · paràfrasis 8\/8 .*controls 4\/4/);

  const blocked = await browserTurn('browser-3');
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), null);
  assert.equal(interpret.mock.callCount(), 14);
});

test('reports an upstream 429 with its wait and makes no automatic retry', async (context) => {
  const interpret = context.mock.fn(async () => { throw new ProviderError(429, '17'); });
  const baseUrl = await start(context, interpret);
  const lines: string[] = [];

  assert.equal(await runSmoke({ baseUrl, all: true, write: (line) => lines.push(line) }), 1);
  assert.equal(interpret.mock.callCount(), 1);
  assert.ok(lines.some((line) => line.includes('obtingut=HTTP 429 RATE_LIMITED')));
  assert.ok(lines.includes('    Retry-After: 17'));
  assert.match(lines.at(-1) ?? '', /^NO ACCEPTADA · 1\/12 frases/);
});
