import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get, type OutgoingHttpHeaders } from 'node:http';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { createApp } from '../../server/app.ts';
import { loadCatalog } from '../../server/content.ts';

test('negotiates catalog encodings and revalidates the current catalog', async (context) => {
  let catalog = loadCatalog();
  const server = createApp({ env: {}, getCatalog: () => catalog }).listen(0, '127.0.0.1');
  context.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/catalog`;

  function request(headers: OutgoingHttpHeaders = {}) {
    const req = get(url, { headers });
    return once(req, 'response').then(async ([response]) => {
      const chunks: Buffer[] = [];
      for await (const chunk of response) chunks.push(chunk);
      return { status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) };
    });
  }

  const identity = await request();
  assert.equal(identity.status, 200);
  assert.equal(identity.headers['content-encoding'], undefined);
  assert.ok(identity.body.equals(Buffer.from(JSON.stringify(catalog))));

  const gzip = await request({ 'accept-encoding': 'gzip, deflate, br' });
  assert.equal(gzip.status, 200);
  assert.equal(gzip.headers['content-encoding'], 'gzip');
  assert.equal(gzip.headers['cache-control'], 'private, no-cache');
  assert.equal(gzip.headers.vary, 'Accept-Encoding');
  assert.equal(gzip.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(Number(gzip.headers['content-length']), gzip.body.length);
  assert.ok(gzip.body.length < identity.body.length);
  assert.deepEqual(gunzipSync(gzip.body), identity.body);
  assert.ok(gzip.headers.etag && identity.headers.etag);
  assert.notEqual(gzip.headers.etag, identity.headers.etag);

  const revalidated = await request({ 'accept-encoding': 'gzip', 'if-none-match': gzip.headers.etag });
  assert.equal(revalidated.status, 304);
  assert.equal(revalidated.body.length, 0);
  assert.equal(revalidated.headers.etag, gzip.headers.etag);
  assert.equal(revalidated.headers['cache-control'], 'private, no-cache');
  assert.equal(revalidated.headers.vary, 'Accept-Encoding');

  const fallback = await request({ 'accept-encoding': 'gzip;q=0, identity', 'if-none-match': gzip.headers.etag });
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.etag, identity.headers.etag);
  assert.deepEqual(fallback.body, identity.body);
  assert.equal((await request({ 'accept-encoding': '*;q=0' })).status, 406);

  catalog = { ...catalog, version: 'updated-for-test' };
  const updated = await request({ 'accept-encoding': 'gzip', 'if-none-match': gzip.headers.etag });
  assert.equal(updated.status, 200);
  assert.notEqual(updated.headers.etag, gzip.headers.etag);
  assert.ok(gunzipSync(updated.body).equals(Buffer.from(JSON.stringify(catalog))));
});
