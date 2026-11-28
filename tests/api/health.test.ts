import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../../server/app.ts';

// La salud refleja la configuración local, incluso si la cuota de llamadas es cero.
test('health requires both non-empty Gemini settings without calling the provider', async (context) => {
  const cases = [
    { name: 'missing settings', env: {}, aiConfigured: false },
    { name: 'blank key', env: { GEMINI_API_KEY: ' ', GEMINI_MODEL: 'demo-model' }, aiConfigured: false },
    { name: 'blank model', env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: ' ' }, aiConfigured: false },
    {
      name: 'configured with zero quota',
      env: { GEMINI_API_KEY: ' test-key ', GEMINI_MODEL: ' demo-model ', INTERPRET_SESSION_LIMIT: '0' },
      aiConfigured: true,
      model: 'demo-model',
    },
  ];

  for (const { name, env, aiConfigured, model } of cases) {
    await context.test(name, async (subtest) => {
      const interpret = subtest.mock.fn(async () => ({ status: 'clarify' }));
      const server = createApp({ env, interpret }).listen(0, '127.0.0.1');
      subtest.after(() => server.close());
      await once(server, 'listening');

      const address = server.address();
      assert.ok(address && typeof address !== 'string');
      const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), model ? { status: 'ok', aiConfigured, model } : { status: 'ok', aiConfigured });
      assert.equal(interpret.mock.callCount(), 0);
    });
  }
});
