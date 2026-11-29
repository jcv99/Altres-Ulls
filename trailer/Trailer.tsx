import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Access, City, Consequences, Decision, ShortAccess, ShortConsequences, ShortDecision } from './Gameplay.tsx';
import { Conflict, Hook, Reveal, ShortHook, ShortReveal } from './Illustrated.tsx';
import { ScoreExcerpt } from './ScoreExcerpt.tsx';
import timing from './audio-timing.json';
import edit from './short-edit.json';

const shortDialogueEnd = edit.dialogue.sourceStart + edit.dialogue.to - edit.dialogue.from;
const shortCues = timing.cues
  .filter(({ startFrame, endFrame }) => startFrame >= edit.dialogue.sourceStart && endFrame <= shortDialogueEnd)
  .map((cue) => ({
    ...cue,
    startFrame: cue.startFrame - edit.dialogue.sourceStart + edit.dialogue.from,
    endFrame: cue.endFrame - edit.dialogue.sourceStart + edit.dialogue.from,
  }));

function TerraceConflict({ sourceStart, short = false }: { sourceStart: number; short?: boolean }) {
  const sourceFrame = useCurrentFrame() + sourceStart;
  const cue = timing.cues.findLast(({ startFrame }) => startFrame <= sourceFrame);
  const speaker = cue?.speaker;

  return (
    <Conflict
      speaker={speaker === 'Laia' || speaker === 'Ferran' || speaker === 'Mar' ? speaker : null}
      short={short}
      speakerElapsedFrames={cue && sourceFrame - cue.startFrame}
    />
  );
}

function Subtitles({ cues }: { cues: typeof timing.cues }) {
  const frame = useCurrentFrame();
  const cue = cues.find(({ startFrame, endFrame }) => frame >= startFrame && frame < endFrame);
  if (!cue) return null;

  return (
    <div lang="ca" style={{
      position: 'absolute',
      bottom: 47,
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'max-content',
      maxWidth: 1510,
      borderRadius: 9,
      boxSizing: 'border-box',
      padding: '17px 27px 19px',
      color: '#fff7e9',
      background: '#111b18',
      font: '500 45px/1.17 Arial, sans-serif',
      textAlign: 'center',
      textWrap: 'balance',
    }}>
      <strong style={{ color: '#ffcc9f' }}>{cue.speaker}</strong> · {cue.text}
    </div>
  );
}

export function LongTrailer() {
  const { fps } = useVideoConfig();
  const dialogueStart = 7 * fps;

  return (
    <AbsoluteFill lang="ca" style={{ backgroundColor: '#152623' }}>
      <Sequence name="Una mateixa ciutat" durationInFrames={dialogueStart}><Hook /></Sequence>
      <Sequence name="Tres mirades" from={dialogueStart} durationInFrames={12 * fps}>
        <TerraceConflict sourceStart={dialogueStart} />
      </Sequence>
      <Sequence name="Les teves paraules" from={19 * fps} durationInFrames={13 * fps}><Decision /></Sequence>
      <Sequence name="Dues conseqüències" from={32 * fps} durationInFrames={12 * fps}><Consequences /></Sequence>
      <Sequence name="Una ciutat viva" from={44 * fps} durationInFrames={10 * fps}><City /></Sequence>
      <Sequence name="Una història per a tothom" from={54 * fps} durationInFrames={9 * fps}><Access /></Sequence>
      <Sequence name="Altres Ulls" from={63 * fps} durationInFrames={9 * fps}><Reveal /></Sequence>
      <Audio name="Música i diàlegs" src={staticFile('sound/mix.mp3')} />
      <Subtitles cues={timing.cues} />
    </AbsoluteFill>
  );
}

export function Trailer() {
  const { opening, dialogue, decision, outcomes, access, reveal } = edit;

  return (
    <AbsoluteFill lang="ca" style={{ backgroundColor: '#152623' }}>
      <Sequence name="Una mateixa ciutat" durationInFrames={opening.to}>
        <ShortHook />
        <ScoreExcerpt sourceStart={0} duration={opening.to} />
      </Sequence>
      <Sequence name="Tres mirades" from={dialogue.from} durationInFrames={dialogue.to - dialogue.from}>
        <TerraceConflict sourceStart={dialogue.sourceStart} short />
        <ScoreExcerpt sourceStart={dialogue.sourceStart} duration={dialogue.to - dialogue.from} />
      </Sequence>
      <Sequence name="Les teves paraules" from={decision.from} durationInFrames={decision.to - decision.from}>
        <ShortDecision />
      </Sequence>
      <Sequence name="Dues conseqüències" from={outcomes.from} durationInFrames={outcomes.to - outcomes.from}>
        <ShortConsequences />
      </Sequence>
      <Sequence name="Una història per a tothom" from={access.from} durationInFrames={access.to - access.from}>
        <ShortAccess />
      </Sequence>
      <Sequence name="Música · Partida i conseqüències" from={decision.from} durationInFrames={reveal.from - decision.from} layout="none">
        <ScoreExcerpt sourceStart={decision.scoreStart} duration={reveal.from - decision.from} />
      </Sequence>
      <Sequence name="Altres Ulls" from={reveal.from} durationInFrames={reveal.to - reveal.from}>
        <ShortReveal />
        <ScoreExcerpt sourceStart={reveal.scoreStart} duration={reveal.to - reveal.from} fadeOut={14} />
      </Sequence>
      <Subtitles cues={shortCues} />
    </AbsoluteFill>
  );
}
