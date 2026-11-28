import assert from 'node:assert/strict';
import test from 'node:test';
import { SAVE_KEY } from '../../src/engine/session.ts';
import {
  accessibilityStorageKey,
  defaultAccessibilityPreferences,
  readAccessibilityPreferences,
  writeAccessibilityPreferences,
  type AccessibilityPreferencesV1,
} from '../../src/ui/accessibility/preferences.ts';

function createStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getStorage: () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    }),
  };
}

test('accessibility settings round-trip separately from game data', () => {
  const { getStorage, values } = createStorage();
  const preferences: AccessibilityPreferencesV1 = {
    schemaVersion: 1,
    readerMode: true,
    textScale: 200,
    font: 'serif',
    lineSpacing: 'large',
    letterSpacing: 'wider',
    wordSpacing: 'wide',
    paragraphSpacing: 'large',
    contentWidth: 'narrow',
    theme: 'high-contrast',
    motion: 'reduced',
    decorativeImages: 'hidden',
    reducedTransparency: true,
    readingGuide: 'paragraph',
    narrationRate: 0.75,
    narrationVoiceURI: 'local-voice',
    narrationHighlight: true,
  };
  getStorage().setItem(SAVE_KEY, 'saved game');
  const input = { ...preferences, proposal: 'A private draft' };
  assert.equal(writeAccessibilityPreferences(getStorage, input), true);
  assert.deepEqual(readAccessibilityPreferences(getStorage), { preferences, storageUnavailable: false });
  assert.equal(values.get(SAVE_KEY), 'saved game');
  assert.equal(values.get(accessibilityStorageKey), JSON.stringify(preferences));
});

test('unsupported preference data and storage failures fall back independently', () => {
  const { getStorage, values } = createStorage();
  const preferences = defaultAccessibilityPreferences;

  for (const stored of [
    '{',
    JSON.stringify({ ...preferences, schemaVersion: 2 }),
    JSON.stringify({ ...preferences, textScale: 128 }),
    JSON.stringify({ ...preferences, narrationVoiceURI: '' }),
  ]) {
    values.set(accessibilityStorageKey, stored);
    assert.deepEqual(readAccessibilityPreferences(getStorage), { preferences, storageUnavailable: false });
  }

  const denied = () => { throw new Error('blocked storage'); };
  assert.deepEqual(readAccessibilityPreferences(denied), { preferences, storageUnavailable: true });
  assert.equal(writeAccessibilityPreferences(denied, preferences), false);
  const readOnly = () => ({ getItem: () => null, setItem: denied });
  assert.deepEqual(readAccessibilityPreferences(readOnly), { preferences, storageUnavailable: false });
  assert.equal(writeAccessibilityPreferences(readOnly, preferences), false);
});
