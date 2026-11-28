import assert from 'node:assert/strict';
import test from 'node:test';
import { interpretationHttpFailure } from '../../src/ui/interpretation-failure.ts';

const now = Date.UTC(2026, 10, 28, 12);

test('429 respects Retry-After in seconds or as an HTTP date', () => {
  const deadline = now + 5000;
  for (const retryAfter of ['5', new Date(deadline).toUTCString()]) {
    const response = new Response(null, { status: 429, headers: { 'Retry-After': retryAfter } });
    assert.equal(interpretationHttpFailure(response, now).retryAt, deadline);
  }
});

test('429 without a usable Retry-After still allows a manual retry', () => {
  for (const retryAfter of [undefined, '-3', 'soon']) {
    const headers = retryAfter === undefined ? undefined : { 'Retry-After': retryAfter };
    const response = new Response(null, { status: 429, headers });
    const failure = interpretationHttpFailure(response, now);
    assert.equal(failure.retryAt, undefined);
    assert.match(failure.message, /límit de peticions/);
  }
});

test('503 and 504 explain the failure and offer a manual retry', () => {
  const unavailable = interpretationHttpFailure(new Response(null, { status: 503 }), now);
  const timeout = interpretationHttpFailure(new Response(null, { status: 504 }), now);
  assert.match(unavailable.message, /no està disponible/);
  assert.match(timeout.message, /ha trigat massa/);
  assert.equal(unavailable.retryAt, undefined);
  assert.equal(timeout.retryAt, undefined);
});
