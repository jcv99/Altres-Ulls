import { useRef } from 'react';
import type { Locale } from '../content/catalog.ts';
import { narrationMessages } from './narration-messages.ts';
import type { NarrationMode, useNarration } from './narration.ts';

type Props = {
  locale: Locale;
  mode: NarrationMode;
  label: string;
  showLabel?: boolean;
  target?: number;
  playback: ReturnType<typeof useNarration>;
};

export function NarrationControls({ locale, mode, label, showLabel, target, playback }: Props) {
  const copy = narrationMessages[locale];
  const primary = useRef<HTMLButtonElement>(null);
  const scope = target ?? null;
  const active = playback.state?.mode === mode && playback.state.target === scope ? playback.state : undefined;
  const action = !active ? copy.play : active.status === 'ended' ? copy.replay
    : active.status === 'paused' ? copy.resume : active.status === 'failed' ? copy.retry : copy.pause;
  const modeLabel = copy[mode];
  const hasStop = active && active.status !== 'ended';

  return <div className="narration-controls" role="group" aria-label={`${modeLabel} · ${label}`}>
    <span>{showLabel ? `${modeLabel} · ${label}` : modeLabel}</span>
    <button type="button" className="narration-button" ref={primary} aria-label={`${action} · ${modeLabel} · ${label}`} onClick={() => playback.toggle(mode, scope)}>{action}</button>
    {hasStop && <button type="button" className="narration-button" aria-label={`${copy.stop} · ${modeLabel} · ${label}`} onClick={() => {
      playback.stop();
      primary.current?.focus();
    }}>{copy.stop}</button>}
  </div>;
}
