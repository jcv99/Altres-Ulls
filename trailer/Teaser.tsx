import {AbsoluteFill, Freeze, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {Conflict, Hook, Reveal} from './Illustrated.tsx';
import {ScoreExcerpt} from './ScoreExcerpt.tsx';
import timing from './audio-timing.json';

const laia = timing.cues.find(({speaker}) => speaker === 'Laia');

function HookExcerpt() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return <Freeze frame={Math.min(frame, 3 * fps)}><Hook /></Freeze>;
}

export function Teaser() {
  const {fps} = useVideoConfig();
  const opening = Math.round(3.5 * fps);
  const conflict = Math.round(4.5 * fps);
  const closing = 15 * fps - opening - conflict;

  if (!laia) throw new Error('Falta el subtítol de la Laia.');

  const dialogueStart = Math.round(0.5 * fps);
  const sourceStart = laia.startFrame - dialogueStart;
  const dialogueDuration = laia.endFrame - laia.startFrame;

  return (
    <AbsoluteFill lang="ca" style={{backgroundColor: '#152623'}}>
      <Sequence name="Una mateixa ciutat" durationInFrames={opening}>
        <HookExcerpt />
        <ScoreExcerpt sourceStart={0} duration={opening} />
      </Sequence>
      <Sequence name="Laia" from={opening} durationInFrames={conflict}>
        <Conflict speaker="Laia" />
        <ScoreExcerpt sourceStart={sourceStart} duration={conflict} />
        <Sequence name="Subtítol · Laia" from={dialogueStart} durationInFrames={dialogueDuration} layout="none">
          <div style={{
            position: 'absolute', bottom: 47, left: '50%', transform: 'translateX(-50%)',
            width: 'max-content', maxWidth: 1510, borderRadius: 9, boxSizing: 'border-box',
            padding: '17px 27px 19px', color: '#fff7e9', background: '#111b18',
            font: '500 45px/1.17 Arial, sans-serif', textAlign: 'center', textWrap: 'balance',
          }}>
            {laia.text}
          </div>
        </Sequence>
      </Sequence>
      <Sequence name="Altres Ulls" from={opening + conflict} durationInFrames={closing}>
        <Reveal />
        <ScoreExcerpt sourceStart={72 * fps - closing} duration={closing} fadeOut={14} />
      </Sequence>
    </AbsoluteFill>
  );
}
