import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDictationSupported, mergeDictation, speechLang, startDictation } from '../../src/ui/dictation.ts';

test('dictated text is appended to the existing proposal with one space', () => {
  assert.equal(mergeDictation('', ' parlaria amb el Ferran ', 280), 'parlaria amb el Ferran');
  assert.equal(mergeDictation('Jo', 'parlaria  amb\nell', 280), 'Jo parlaria amb ell');
  assert.equal(mergeDictation('Jo ', 'parlaria', 280), 'Jo parlaria');
  assert.equal(mergeDictation('Jo', '   ', 280), 'Jo');
});

test('dictated text never exceeds the proposal limit', () => {
  assert.equal(mergeDictation('abc', 'defgh', 6), 'abc de');
  assert.equal(mergeDictation('abcdefgh', '', 6), 'abcdef');
});

test('each game locale maps to a recognition language', () => {
  assert.equal(speechLang('ca'), 'ca-ES');
  assert.equal(speechLang('es'), 'es-ES');
});

test('without a browser speech API the microphone is unavailable', async () => {
  assert.equal(isDictationSupported(), false);
  const noop = () => {};
  assert.equal(await startDictation('ca-ES', { onText: noop, onError: noop, onEnd: noop }), null);
});
