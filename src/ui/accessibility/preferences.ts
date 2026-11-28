import { z } from 'zod';

export const accessibilityStorageKey = 'altres-ulls.accessibility.v1';

export const textScales = [100, 112, 125, 150, 175, 200] as const;
export const narrationRates = [0.75, 1, 1.25, 1.5, 2] as const;

export const accessibilityPreferencesSchema = z.object({
  schemaVersion: z.literal(1),
  readerMode: z.boolean(),
  textScale: z.literal(textScales),
  font: z.enum(['default', 'sans', 'serif']),
  lineSpacing: z.enum(['normal', 'relaxed', 'large']),
  letterSpacing: z.enum(['normal', 'wide', 'wider']),
  wordSpacing: z.enum(['normal', 'wide']),
  paragraphSpacing: z.enum(['normal', 'large']),
  contentWidth: z.enum(['normal', 'narrow', 'wide']),
  theme: z.enum(['system', 'light', 'dark', 'sepia', 'high-contrast']),
  motion: z.enum(['system', 'reduced']),
  decorativeImages: z.enum(['shown', 'hidden']),
  reducedTransparency: z.boolean(),
  readingGuide: z.enum(['off', 'paragraph']),
  narrationRate: z.literal(narrationRates),
  narrationVoiceURI: z.string().min(1).nullable(),
  narrationHighlight: z.boolean(),
});

export type AccessibilityPreferencesV1 = z.infer<typeof accessibilityPreferencesSchema>;
export type AccessibilityPreference = Exclude<keyof AccessibilityPreferencesV1, 'schemaVersion'>;

export const defaultAccessibilityPreferences: Readonly<AccessibilityPreferencesV1> = Object.freeze({
  schemaVersion: 1,
  readerMode: false,
  textScale: 100,
  font: 'default',
  lineSpacing: 'normal',
  letterSpacing: 'normal',
  wordSpacing: 'normal',
  paragraphSpacing: 'normal',
  contentWidth: 'normal',
  theme: 'system',
  motion: 'system',
  decorativeImages: 'shown',
  reducedTransparency: false,
  readingGuide: 'off',
  narrationRate: 1,
  narrationVoiceURI: null,
  narrationHighlight: false,
});

type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

export function readAccessibilityPreferences(getStorage: GetStorage): {
  preferences: AccessibilityPreferencesV1;
  storageUnavailable: boolean;
} {
  let stored: string | null;
  try {
    stored = getStorage().getItem(accessibilityStorageKey);
  } catch {
    return { preferences: { ...defaultAccessibilityPreferences }, storageUnavailable: true };
  }
  if (stored !== null) {
    try {
      return {
        preferences: accessibilityPreferencesSchema.parse(JSON.parse(stored)),
        storageUnavailable: false,
      };
    } catch {
      // A malformed or unsupported record can be replaced on the next edit.
    }
  }
  return { preferences: { ...defaultAccessibilityPreferences }, storageUnavailable: false };
}

export function writeAccessibilityPreferences(
  getStorage: GetStorage,
  preferences: AccessibilityPreferencesV1,
): boolean {
  try {
    const validated = accessibilityPreferencesSchema.parse(preferences);
    getStorage().setItem(accessibilityStorageKey, JSON.stringify(validated));
    return true;
  } catch {
    return false;
  }
}
