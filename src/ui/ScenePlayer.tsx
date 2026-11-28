import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildSceneBeats,
  speakerLabel,
  unlockedParagraphs,
  type ScriptBeat,
} from '../content/scene-audio.ts';
import { findSceneMemory, type Catalog, type Locale } from '../content/catalog.ts';
import type { ReadingCursor } from '../engine/session.ts';

type Props = {
  sceneId: string;
  locale: Locale;
  script: string;
  catalog: Catalog;
  facts: readonly string[];
  reading: ReadingCursor | null;
  autoPlay: boolean;
  runSignal: AbortSignal;
  onReadingChange: (reading: ReadingCursor | null) => void;
};

// Revela cada rèplica amb el seu clip. Els paràgrafs d'un mateix beat (p. ex. narrador
// inicial del dia 1) es mostren tots de cop quan comença la lectura o l'àudio.
export function ScenePlayer({
  sceneId, locale, script, catalog, facts, reading, autoPlay, runSignal, onReadingChange,
}: Props) {
  const memory = findSceneMemory(catalog, sceneId, facts);
  const beats = useMemo(
    () => buildSceneBeats(sceneId, locale, script, memory),
    [sceneId, locale, script, memory],
  );
  const startingReading = useRef(reading);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeBeat = reading && beats[reading.beat];
  const characterName = (id: string) =>
    catalog.characters.find((character) => character.id === id)?.name;

  function stopAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.onended = null;
    audio.onerror = null;
    audio.ontimeupdate = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audioRef.current = null;
  }

  function finish() {
    stopAudio();
    onReadingChange(null);
  }

  function playFrom(index: number) {
    if (runSignal.aborted) return;
    const beat = beats[index];
    if (!beat) {
      finish();
      return;
    }
    stopAudio();
    const visible = unlockedParagraphs(beat.paragraphs.length);
    onReadingChange({ beat: index, paragraphs: visible });
    if (beat.src === null) {
      setStatus('idle');
      return;
    }
    setStatus('playing');

    const audio = new Audio(beat.src);
    audioRef.current = audio;
    const advance = () => {
      if (audioRef.current === audio) playFrom(index + 1);
    };
    audio.onended = advance;
    audio.onerror = advance;
    void audio.play().catch(() => {
      // Autoplay bloquejat: cal un clic a «Escoltar».
      if (audioRef.current === audio) setStatus('idle');
    });
  }

  function advanceReading() {
    if (!reading || !activeBeat) return;
    playFrom(reading.paragraphs < activeBeat.paragraphs.length ? reading.beat : reading.beat + 1);
  }

  function togglePause() {
    const audio = audioRef.current;
    if (!audio) return;
    if (status === 'playing') {
      audio.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      void audio.play().then(() => {
        if (audioRef.current === audio) setStatus('playing');
      }).catch(() => {
        if (audioRef.current === audio) setStatus('idle');
      });
    }
  }

  useEffect(() => {
    const initial = startingReading.current;
    runSignal.addEventListener('abort', stopAudio);
    if (autoPlay && initial) playFrom(initial.beat);
    return () => {
      runSignal.removeEventListener('abort', stopAudio);
      stopAudio();
    };
    // Cada instància, identificada per escena i idioma, prepara la lectura una vegada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats, autoPlay, runSignal]);

  if (beats.length === 0) {
    return null;
  }

  return (
    <section aria-label="Escena parlada">
      <ol style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem' }}>
        {beats.slice(0, reading ? reading.beat + 1 : beats.length).map((beat, index) => {
          const active = reading?.beat === index;
          return (
            <BeatLine
              key={`${sceneId}-${beat.speaker}-${index}`}
              beat={beat}
              paragraphLimit={active ? reading.paragraphs : beat.paragraphs.length}
              active={active}
              label={speakerLabel(beat.speaker, locale, characterName)}
            />
          );
        })}
      </ol>

      {reading && activeBeat && (
        <p>
          {activeBeat.src !== null && status === 'idle' && (
            <button type="button" onClick={() => playFrom(reading.beat)}>Escoltar</button>
          )}
          {activeBeat.src === null && (
            <button type="button" onClick={advanceReading}>
              {locale === 'es' ? 'Continuar' : 'Continua'}
            </button>
          )}
          {(status === 'playing' || status === 'paused') && (
            <button type="button" onClick={togglePause}>
              {status === 'playing' ? 'Pausa' : 'Continuar àudio'}
            </button>
          )}
          {' '}
          <button type="button" onClick={finish}>Saltar</button>
        </p>
      )}
    </section>
  );
}

function BeatLine({
  beat,
  paragraphLimit,
  active,
  label,
}: {
  beat: ScriptBeat;
  paragraphLimit: number;
  active: boolean;
  label: string;
}) {
  return (
    <li
      style={{
        marginBottom: '1rem',
        opacity: active ? 1 : 0.85,
        borderLeft: active ? '3px solid currentColor' : '3px solid transparent',
        paddingLeft: '0.75rem',
      }}
    >
      {beat.speaker !== 'narrator' && (
        <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>{label}</p>
      )}
      {beat.paragraphs.slice(0, paragraphLimit).map((paragraph, index) => (
        <p key={index} style={{ margin: '0 0 0.5rem', whiteSpace: 'pre-wrap' }}>
          {paragraph}
        </p>
      ))}
    </li>
  );
}
