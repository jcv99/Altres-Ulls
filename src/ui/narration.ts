import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Locale } from '../content/catalog.ts';
import type { ScriptBeat } from '../content/scene-audio.ts';
import { speechLang } from './dictation.ts';

export type NarrationMode = 'recorded' | 'synthetic';
export type NarrationStatus = 'starting' | 'playing' | 'paused' | 'failed' | 'ended';

type PlaybackState = {
  mode: NarrationMode;
  target: number | null;
  beat: number;
  paragraph: number;
  status: NarrationStatus;
};

type Playback = {
  state: PlaybackState;
  remaining: number[];
  utterance?: SpeechSynthesisUtterance;
  attempt: number;
};

function speechEngine() {
  if (typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function') {
    return window.speechSynthesis;
  }
}

export function useNarrationVoices(locale: Locale): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useLayoutEffect(() => {
    const engine = speechEngine();
    if (!engine) return;
    const refresh = () => setVoices(engine.getVoices());
    refresh();
    engine.addEventListener('voiceschanged', refresh);
    return () => engine.removeEventListener('voiceschanged', refresh);
  }, []);

  return useMemo(() => {
    const language = speechLang(locale).toLowerCase();
    return voices
      .filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === locale)
      .sort((a, b) => Number(b.lang.toLowerCase() === language) - Number(a.lang.toLowerCase() === language)
        || Number(b.default) - Number(a.default));
  }, [locale, voices]);
}

type NarrationOptions = {
  beats: ScriptBeat[];
  originalBeats?: ScriptBeat[];
  locale: Locale;
  rate: number;
  voiceURI: string | null;
  settingsOpen: boolean;
  scenePhase: string;
  signal: AbortSignal;
};

// Both playback modes use text offsets. Synthetic speech counts the separators between paragraphs.
function paragraphAtOffset(paragraphs: string[], offset: number, separatorLength = 0): number {
  let nextStart = 0;
  for (let index = 0; index < paragraphs.length - 1; index++) {
    nextStart += paragraphs[index].length + separatorLength;
    if (offset < nextStart) return index;
  }
  return Math.max(0, paragraphs.length - 1);
}

export function useNarration({ beats, originalBeats, locale, rate, voiceURI, settingsOpen, scenePhase, signal }: NarrationOptions) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const active = useRef<Playback | null>(null);
  const [state, setState] = useState<PlaybackState>();
  const [error, setError] = useState<NarrationMode>();
  const voices = useNarrationVoices(locale);
  const voice = voices.find((candidate) => candidate.voiceURI === voiceURI) ?? voices[0];
  const settings = useRef({ rate, voice });

  function publish(item: Playback, status: NarrationStatus, paragraph = item.state.paragraph) {
    item.state = { ...item.state, status, paragraph };
    setState(item.state);
  }

  function trackParagraph(item: Playback, paragraph: number) {
    if (item.state.paragraph !== paragraph) publish(item, item.state.status, paragraph);
  }

  function clear(audio: HTMLAudioElement | null) {
    const item = active.current;
    active.current = null;
    if (item?.state.mode === 'synthetic') {
      const engine = speechEngine();
      if (item.utterance) engine?.cancel();
      if (engine?.paused) engine.resume();
    }
    if (audio?.hasAttribute('src')) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
  }

  function stop() {
    clear(audioRef.current);
    setState(undefined);
    setError(undefined);
  }

  function fail(item: Playback) {
    if (active.current !== item) return;
    stop();
    setError(item.state.mode);
  }

  function recordingFailed(item: Playback) {
    item.attempt++;
    publish(item, 'failed');
    setError('recorded');
  }

  function pause() {
    const item = active.current;
    if (!item || (item.state.status !== 'starting' && item.state.status !== 'playing')) return;
    item.attempt++;
    publish(item, 'paused');
    if (item.state.mode === 'recorded') audioRef.current?.pause();
    else speechEngine()?.pause();
  }

  useLayoutEffect(() => {
    const audio = audioRef.current;
    setState(undefined);
    setError(undefined);
    const abort = () => clear(audio);
    signal.addEventListener('abort', abort);
    return () => {
      signal.removeEventListener('abort', abort);
      abort();
    };
  }, [beats, locale, scenePhase, signal]);

  useLayoutEffect(() => {
    settings.current = { rate, voice };
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate, voice, scenePhase]);

  useLayoutEffect(() => {
    if (settingsOpen) pause();
  }, [settingsOpen]);

  function playRecording(item: Playback, resume: boolean) {
    const audio = audioRef.current;
    const source = beats[item.state.beat]?.src;
    if (!audio || !source) return fail(item);

    if (!resume) audio.src = source;
    audio.playbackRate = settings.current.rate;
    setError(undefined);
    publish(item, 'starting', resume ? item.state.paragraph : 0);
    const attempt = ++item.attempt;
    const isCurrent = () => active.current === item && item.attempt === attempt;
    void audio.play().then(() => {
      if (isCurrent()) publish(item, 'playing');
    }).catch(() => {
      if (isCurrent()) recordingFailed(item);
    });
  }

  function speak(item: Playback) {
    const engine = speechEngine();
    const { rate, voice } = settings.current;
    if (!engine || !voice) return fail(item);
    const paragraphs = beats[item.state.beat].paragraphs;
    const separator = '\n\n';
    const utterance = new SpeechSynthesisUtterance(paragraphs.join(separator));
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = rate;
    const replacing = Boolean(item.utterance);
    item.utterance = utterance;
    if (replacing) engine.cancel();
    if (engine.paused) engine.resume();
    const isCurrent = () => active.current === item && item.utterance === utterance;
    utterance.onstart = () => {
      if (isCurrent() && item.state.status !== 'paused') publish(item, 'playing');
    };
    utterance.onboundary = ({ charIndex }) => {
      if (isCurrent() && item.state.status === 'playing' && Number.isFinite(charIndex)) {
        trackParagraph(item, paragraphAtOffset(paragraphs, charIndex, separator.length));
      }
    };
    utterance.onend = () => {
      if (isCurrent()) advance(item);
    };
    utterance.onerror = () => {
      if (isCurrent()) fail(item);
    };
    publish(item, 'starting', 0);
    engine.speak(utterance);
  }

  function advance(item: Playback) {
    const next = item.remaining.shift();
    if (next === undefined) {
      item.utterance = undefined;
      publish(item, 'ended');
      return;
    }
    item.state = { ...item.state, beat: next, paragraph: 0 };
    item.utterance = undefined;
    if (item.state.status === 'paused') {
      publish(item, 'paused');
    } else if (item.state.mode === 'recorded') {
      playRecording(item, false);
    } else {
      speak(item);
    }
  }

  function toggle(mode: NarrationMode, target: number | null) {
    if (settingsOpen || signal.aborted) return;
    const item = active.current;
    if (item?.state.mode === mode && item.state.target === target && item.state.status !== 'ended') {
      if (item.state.status === 'starting' || item.state.status === 'playing') {
        pause();
      } else if (mode === 'recorded') {
        const audio = audioRef.current;
        playRecording(item, !audio?.error && audio?.getAttribute('src') === beats[item.state.beat]?.src);
      } else if (item.utterance && item.utterance.rate === rate && item.utterance.voice?.voiceURI === voice?.voiceURI) {
        speechEngine()?.resume();
        publish(item, 'playing');
      } else {
        speak(item);
      }
      return;
    }

    const indices = target === null ? beats.map((_, index) => index) : [target];
    const [beat, ...remaining] = indices.filter((index) => {
      return mode === 'recorded' ? Boolean(beats[index]?.src) : Boolean(beats[index]?.paragraphs.length);
    });
    if (beat === undefined) return;
    stop();
    const next: Playback = { state: { mode, target, beat, paragraph: 0, status: 'starting' }, remaining, attempt: 0 };
    active.current = next;
    if (mode === 'recorded') playRecording(next, false);
    else speak(next);
  }

  function onAudioEnded() {
    const item = active.current;
    if (item?.state.mode === 'recorded' && item.state.status !== 'ended' && item.state.status !== 'failed' && audioRef.current?.ended) {
      advance(item);
    }
  }

  function onAudioTimeUpdate() {
    const item = active.current;
    const audio = audioRef.current;
    if (item?.state.mode !== 'recorded' || item.state.status !== 'playing' || !audio) return;
    const beat = beats[item.state.beat];
    if (audio.getAttribute('src') !== beat.src) return;
    const { currentTime, duration } = audio;
    if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return;

    const paragraphs = originalBeats?.[item.state.beat]?.paragraphs ?? beat.paragraphs;
    if (paragraphs.length < 2) return;
    const totalLength = paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);
    if (totalLength > 0) trackParagraph(item, paragraphAtOffset(paragraphs, currentTime / duration * totalLength));
  }

  function onAudioError() {
    const item = active.current;
    if (item?.state.mode === 'recorded' && audioRef.current?.error) recordingFailed(item);
  }

  return { audioRef, state, error, toggle, stop, onAudioEnded, onAudioError, onAudioTimeUpdate, synthesisSupported: Boolean(speechEngine()), voiceAvailable: Boolean(voice) };
}
