import { useId, useRef, useState, type ReactNode } from 'react';
import type { Locale } from '../../content/catalog.ts';
import { isDictationSupported } from '../dictation.ts';
import { useNarrationVoices } from '../narration.ts';
import { AccessibleDialog } from './AccessibleDialog.tsx';
import { useAccessibility } from './AccessibilityProvider.tsx';
import { accessibilityMessages } from './messages.ts';
import { narrationRates, textScales } from './preferences.ts';

type Choice<Value> = readonly [value: Value, label: string];

function SelectSetting<Value extends string | number>({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: Value;
  choices: readonly Choice<Value>[];
  onChange: (value: Value) => void;
}) {
  const id = useId();
  return <div className="accessibility-select">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={(event) => {
      const option = choices.find(([choice]) => String(choice) === event.currentTarget.value);
      if (option) onChange(option[0]);
    }}>
      {choices.map(([choice, name]) => <option key={choice} value={choice}>{name}</option>)}
    </select>
  </div>;
}

function CheckSetting({
  label,
  checked,
  onChange,
  describedBy,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  describedBy?: string;
}) {
  return <label className="accessibility-check">
    <input type="checkbox" checked={checked} aria-describedby={describedBy}
      onChange={(event) => onChange(event.currentTarget.checked)} />
    <span>{label}</span>
  </label>;
}

export function AccessibilityControls({ locale }: { locale: Locale }) {
  const copy = accessibilityMessages[locale];
  const { preferences, updatePreference, setSettingsOpen } = useAccessibility();
  return <div className="accessibility-controls">
    <button type="button" aria-haspopup="dialog" onClick={(event) => {
      event.currentTarget.focus({ preventScroll: true });
      setSettingsOpen(true);
    }}>{copy.title}</button>
    <button type="button" aria-pressed={preferences.readerMode}
      onClick={() => updatePreference('readerMode', !preferences.readerMode)}>
      {copy.readerMode}
    </button>
  </div>;
}

export function AccessibilitySettings({ locale, history }: { locale: Locale; history?: ReactNode }) {
  const copy = accessibilityMessages[locale];
  const { preferences, updatePreference, resetPreferences, settingsOpen, setSettingsOpen, storageUnavailable } = useAccessibility();
  const [resetCount, setResetCount] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const guideDescriptionId = useId();
  const motionName = useId();
  const velocities = new Intl.NumberFormat(locale);
  const voices = useNarrationVoices(locale);
  const synthesisSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const voiceChoices: Choice<string>[] = [
    ['', copy.defaultVoice],
    ...voices.map((voice): Choice<string> => [voice.voiceURI, `${voice.name} (${voice.lang})`]),
  ];
  if (preferences.narrationVoiceURI && !voiceChoices.some(([uri]) => uri === preferences.narrationVoiceURI)) {
    voiceChoices.push([preferences.narrationVoiceURI, copy.voiceUnavailable]);
  }
  const close = () => {
    setResetCount(0);
    setSettingsOpen(false);
  };

  return <AccessibleDialog open={settingsOpen} onDismiss={close} labelledBy={titleId}
    initialFocusRef={closeRef} className="accessibility-settings">
    <header className="accessibility-settings-heading">
      <h2 id={titleId}>{copy.title}</h2>
      <button ref={closeRef} type="button" className="button button-secondary" onClick={close}>{copy.close}</button>
    </header>
    <p className="accessibility-settings-notice" role="status" aria-atomic="true">
      {storageUnavailable ? copy.storageUnavailable : ''}
    </p>
    <form className="accessibility-form" onSubmit={(event) => event.preventDefault()}>
      <fieldset data-reading-columns={preferences.textScale === 100 ? 'two' : 'one'}>
        <legend>{copy.reading}</legend>
        <CheckSetting label={copy.readerMode} checked={preferences.readerMode}
          onChange={(value) => updatePreference('readerMode', value)} />
        <SelectSetting label={copy.textSize} value={preferences.textScale}
          choices={textScales.map((value) => [value, `${value}%`])}
          onChange={(value) => updatePreference('textScale', value)} />
        <SelectSetting label={copy.font} value={preferences.font}
          choices={[[ 'default', copy.defaultFont ], [ 'sans', copy.sans ], [ 'serif', copy.serif ]]}
          onChange={(value) => updatePreference('font', value)} />
        <SelectSetting label={copy.lineSpacing} value={preferences.lineSpacing}
          choices={[[ 'normal', copy.normal ], [ 'relaxed', copy.relaxed ], [ 'large', copy.large ]]}
          onChange={(value) => updatePreference('lineSpacing', value)} />
        <SelectSetting label={copy.letterSpacing} value={preferences.letterSpacing}
          choices={[[ 'normal', copy.normal ], [ 'wide', copy.wide ], [ 'wider', copy.wider ]]}
          onChange={(value) => updatePreference('letterSpacing', value)} />
        <SelectSetting label={copy.wordSpacing} value={preferences.wordSpacing}
          choices={[[ 'normal', copy.normal ], [ 'wide', copy.wide ]]}
          onChange={(value) => updatePreference('wordSpacing', value)} />
        <SelectSetting label={copy.paragraphSpacing} value={preferences.paragraphSpacing}
          choices={[[ 'normal', copy.normal ], [ 'large', copy.large ]]}
          onChange={(value) => updatePreference('paragraphSpacing', value)} />
        <SelectSetting label={copy.contentWidth} value={preferences.contentWidth}
          choices={[[ 'normal', copy.normal ], [ 'narrow', copy.narrow ], [ 'wide', copy.wide ]]}
          onChange={(value) => updatePreference('contentWidth', value)} />
        <CheckSetting label={copy.readingGuide} checked={preferences.readingGuide === 'paragraph'}
          onChange={(value) => updatePreference('readingGuide', value ? 'paragraph' : 'off')} describedBy={guideDescriptionId} />
        <p id={guideDescriptionId} className="accessibility-description">{copy.guideHelp}</p>
      </fieldset>
      <fieldset>
        <legend>{copy.appearance}</legend>
        <SelectSetting label={copy.theme} value={preferences.theme}
          choices={[[ 'system', copy.followSystem ], [ 'light', copy.light ], [ 'dark', copy.dark ],
            [ 'sepia', copy.sepia ], [ 'high-contrast', copy.highContrast ]]}
          onChange={(value) => updatePreference('theme', value)} />
        <CheckSetting label={copy.reducedTransparency} checked={preferences.reducedTransparency}
          onChange={(value) => updatePreference('reducedTransparency', value)} />
        <CheckSetting label={copy.hideImages} checked={preferences.decorativeImages === 'hidden'}
          onChange={(value) => updatePreference('decorativeImages', value ? 'hidden' : 'shown')} />
      </fieldset>
      <fieldset>
        <legend>{copy.motion}</legend>
        <label className="accessibility-check">
          <input type="radio" name={motionName} checked={preferences.motion === 'system'}
            onChange={() => updatePreference('motion', 'system')} />
          {copy.followSystem}
        </label>
        <label className="accessibility-check">
          <input type="radio" name={motionName} checked={preferences.motion === 'reduced'}
            onChange={() => updatePreference('motion', 'reduced')} />
          {copy.reduceMotion}
        </label>
      </fieldset>
      <fieldset>
        <legend>{copy.listening}</legend>
        <p>{copy.audioHelp}</p>
        <SelectSetting label={copy.narrationRate} value={preferences.narrationRate}
          choices={narrationRates.map((value) => [value, `${velocities.format(value)}×`])}
          onChange={(value) => updatePreference('narrationRate', value)} />
        {synthesisSupported ? <>
          <p>{voices.length ? copy.voiceHelp : copy.noLocaleVoice}</p>
          <SelectSetting label={copy.narrationVoice} value={preferences.narrationVoiceURI ?? ''}
            choices={voiceChoices} onChange={(value) => updatePreference('narrationVoiceURI', value || null)} />
        </> : <p>{copy.synthesisUnavailable}</p>}
        <CheckSetting label={copy.narrationHighlight} checked={preferences.narrationHighlight}
          onChange={(value) => updatePreference('narrationHighlight', value)} />
        <p>{isDictationSupported() ? copy.dictationAvailable : copy.dictationUnavailable}</p>
      </fieldset>
      <fieldset>
        <legend>{copy.support}</legend>
        <p>{copy.keyboard}</p>
        <p>{copy.decisions}</p>
        {history}
        <button type="button" className="button button-secondary" onClick={() => {
          resetPreferences();
          setResetCount((count) => count + 1);
        }}>{copy.reset}</button>
        <p className="accessibility-settings-notice" role="status" aria-atomic="true">
          {resetCount > 0 && <span key={resetCount}>{copy.resetDone}</span>}
        </p>
      </fieldset>
    </form>
  </AccessibleDialog>;
}
