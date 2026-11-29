import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Locale } from '../../content/catalog.ts';
import {
  defaultAccessibilityPreferences,
  readAccessibilityPreferences,
  writeAccessibilityPreferences,
  type AccessibilityPreference,
  type AccessibilityPreferencesV1,
} from './preferences.ts';

type AccessibilityContext = {
  preferences: AccessibilityPreferencesV1;
  updatePreference: <Key extends AccessibilityPreference>(
    key: Key,
    value: AccessibilityPreferencesV1[Key],
  ) => void;
  resetPreferences: () => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  storageUnavailable: boolean;
};

const Context = createContext<AccessibilityContext | null>(null);
const browserStorage = () => window.localStorage;

function applyPreferences(preferences: AccessibilityPreferencesV1): void {
  const root = document.documentElement;
  Object.assign(root.dataset, {
    reader: String(preferences.readerMode),
    theme: preferences.theme,
    motion: preferences.motion,
    font: preferences.font,
    lineSpacing: preferences.lineSpacing,
    letterSpacing: preferences.letterSpacing,
    wordSpacing: preferences.wordSpacing,
    paragraphSpacing: preferences.paragraphSpacing,
    contentWidth: preferences.contentWidth,
    decorativeImages: preferences.decorativeImages,
    reducedTransparency: String(preferences.reducedTransparency),
    readingGuide: preferences.readingGuide,
  });
  root.style.setProperty('--text-scale', String(preferences.textScale / 100));
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => readAccessibilityPreferences(browserStorage));
  const [preferences, setPreferences] = useState(initial.preferences);
  const [storageUnavailable, setStorageUnavailable] = useState(initial.storageUnavailable);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useLayoutEffect(() => {
    applyPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (preferences !== initial.preferences) {
      setStorageUnavailable(!writeAccessibilityPreferences(browserStorage, preferences));
    }
  }, [initial, preferences]);

  function updatePreference<Key extends AccessibilityPreference>(
    key: Key,
    value: AccessibilityPreferencesV1[Key],
  ): void {
    setPreferences((current) => ({ ...current, [key]: value }));
  }

  return <Context.Provider value={{
    preferences,
    updatePreference,
    resetPreferences: () => setPreferences({ ...defaultAccessibilityPreferences }),
    settingsOpen,
    setSettingsOpen,
    storageUnavailable,
  }}>{children}</Context.Provider>;
}

export function useAccessibility(): AccessibilityContext {
  const context = useContext(Context);
  if (!context) throw new Error('AccessibilityProvider is required');
  return context;
}

export function DocumentPresentation({ locale, title }: { locale: Locale; title: string }) {
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = title;
  }, [locale, title]);
  return null;
}
