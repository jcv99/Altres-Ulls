import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interpretationStage } from '../../src/ui/interpretation-retry.ts';

test('canvia a interpretació oberta i després mostra opcions', () => {
  assert.deepEqual(interpretationStage(0), { mode: 'strict', showOptions: false });
  assert.deepEqual(interpretationStage(2), { mode: 'strict', showOptions: false });
  assert.deepEqual(interpretationStage(3), { mode: 'lenient', showOptions: false });
  assert.deepEqual(interpretationStage(4), { mode: 'lenient', showOptions: true });
  assert.deepEqual(interpretationStage(7), { mode: 'lenient', showOptions: true });
});
