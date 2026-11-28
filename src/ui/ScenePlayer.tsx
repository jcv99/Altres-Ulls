import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildSceneBeats,
  speakerLabel,
  unlockedParagraphs,
  type ScriptBeat,
} from '../content/scene-audio.ts';
import type { Catalog, Locale } from '../content/catalog.ts';

type Props = {
  sceneId: string;
  locale: Locale;
  script: string;
  catalog: Catalog;
  onComplete: () => void;
};

// Revela cada rèplica amb el seu clip. Al narrador inicial (varis paràgrafs, un sol mp3),
// el segon paràgraf apareix a mesura que avança l'àudio — important al dia 2 / concert.
export function ScenePlayer({ sceneId, locale, script, catalog, onComplete }: Props) {
  const beats = useMemo(
    () => buildSceneBeats(sceneId, locale, script),
    [sceneId, locale, script],
  );
  const [visibleCount, setVisibleCount] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeParagraphs, setActiveParagraphs] = useState(1);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused' | 'done'>('idle');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const completedRef = useRef(false);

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
    if (completedRef.current) return;
    completedRef.current = true;
    stopAudio();
    setVisibleCount(beats.length);
    setActiveParagraphs(beats.at(-1)?.paragraphs.length ?? 1);
    setStatus('done');
    onComplete();
  }

  function playFrom(index: number) {
    if (index >= beats.length) {
      finish();
      return;
    }
    stopAudio();
    const beat = beats[index]!;
    setActiveIndex(index);
    setVisibleCount(index + 1);
    setActiveParagraphs(1);
    setStatus('playing');

    const audio = new Audio(beat.src);
    audioRef.current = audio;
    audio.ontimeupdate = () => {
      setActiveParagraphs(
        unlockedParagraphs(beat.paragraphs.length, audio.currentTime, audio.duration),
      );
    };
    audio.onended = () => {
      setActiveParagraphs(beat.paragraphs.length);
      playFrom(index + 1);
    };
    audio.onerror = () => {
      setActiveParagraphs(beat.paragraphs.length);
      playFrom(index + 1);
    };
    void audio.play().catch(() => {
      // Autoplay bloquejat: cal un clic a «Escoltar».
      setStatus('idle');
    });
  }

  function start() {
    completedRef.current = false;
    playFrom(0);
  }

  function togglePause() {
    const audio = audioRef.current;
    if (!audio || status === 'done') return;
    if (status === 'playing') {
      audio.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      void audio.play().then(() => setStatus('playing')).catch(() => setStatus('idle'));
    }
  }

  function skip() {
    finish();
  }

  useEffect(() => {
    completedRef.current = false;
    setVisibleCount(0);
    setActiveIndex(0);
    setActiveParagraphs(1);
    setStatus('idle');
    playFrom(0);
    return () => stopAudio();
    // Només en canviar d'escena o idioma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId, locale, script]);

  if (beats.length === 0) {
    return null;
  }

  return (
    <section aria-label="Escena parlada">
      <ol style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem' }}>
        {beats.slice(0, visibleCount).map((beat, index) => {
          const done = status === 'done' || index < activeIndex;
          const paragraphLimit = done
            ? beat.paragraphs.length
            : index === activeIndex
              ? activeParagraphs
              : beat.paragraphs.length;
          return (
            <BeatLine
              key={`${sceneId}-${beat.speaker}-${index}`}
              beat={beat}
              paragraphLimit={paragraphLimit}
              active={status !== 'done' && index === activeIndex}
              label={speakerLabel(beat.speaker, locale, characterName)}
            />
          );
        })}
      </ol>

      {status !== 'done' && (
        <p>
          {status === 'idle' && (
            <button type="button" onClick={start}>Escoltar</button>
          )}
          {(status === 'playing' || status === 'paused') && (
            <button type="button" onClick={togglePause}>
              {status === 'playing' ? 'Pausa' : 'Continuar àudio'}
            </button>
          )}
          {' '}
          <button type="button" onClick={skip}>Saltar</button>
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
