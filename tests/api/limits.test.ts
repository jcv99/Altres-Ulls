import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRateLimiter } from '../../server/limits.ts';

test('each IP has a fixed window and the retry time rounds up', () => {
  const reserve = createRateLimiter({ perIp: 2, perSession: 10, windowMs: 1_500 });

  // La segunda reserva y los rechazos no desplazan el vencimiento inicial.
  assert.deepEqual(reserve('192.0.2.1', 100), { allowed: true });
  assert.deepEqual(reserve('192.0.2.1', 200), { allowed: true });
  assert.deepEqual(reserve('192.0.2.1', 300), { allowed: false, retryAfterSeconds: 2 });
  assert.deepEqual(reserve('192.0.2.2', 300), { allowed: true });
  assert.deepEqual(reserve('192.0.2.1', 1_599), { allowed: false, retryAfterSeconds: 1 });
  assert.deepEqual(reserve('192.0.2.1', 1_600), { allowed: true });
});

test('only accepted reservations use the session budget, which has no retry time', () => {
  const reserve = createRateLimiter({ perIp: 1, perSession: 2, windowMs: 1_000 });

  // Una denegación por IP deja disponible la última plaza para otra dirección.
  assert.deepEqual(reserve('192.0.2.1', 100), { allowed: true });
  assert.deepEqual(reserve('192.0.2.1', 200), { allowed: false, retryAfterSeconds: 1 });
  assert.deepEqual(reserve('192.0.2.2', 200), { allowed: true });

  // Agotar el presupuesto global impide reservar incluso después de renovar la ventana.
  assert.deepEqual(reserve('192.0.2.1', 300), { allowed: false });
  assert.deepEqual(reserve('192.0.2.1', 1_100), { allowed: false });
  assert.deepEqual(reserve('192.0.2.3', 1_200), { allowed: false });
});

test('a quota of zero rejects the first reservation without a retry time', () => {
  // Cualquiera de los dos presupuestos puede desactivar las llamadas.
  const zeroPerIp = createRateLimiter({ perIp: 0, perSession: 10, windowMs: 1_000 });
  const zeroPerSession = createRateLimiter({ perIp: 1, perSession: 0, windowMs: 1_000 });

  assert.deepEqual(zeroPerIp('192.0.2.1', 100), { allowed: false });
  assert.deepEqual(zeroPerSession('192.0.2.1', 100), { allowed: false });
});
