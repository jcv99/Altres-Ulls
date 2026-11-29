import { Audio } from '@remotion/media';
import { interpolate, staticFile, useCurrentFrame } from 'remotion';

export function ScoreExcerpt({ sourceStart, duration, fadeOut = 5 }: {
  sourceStart: number;
  duration: number;
  fadeOut?: number;
}) {
  const frame = useCurrentFrame();

  return (
    <Audio
      src={staticFile('sound/mix.mp3')}
      trimBefore={sourceStart}
      volume={interpolate(frame, [0, 5, duration - 1 - fadeOut, duration - 1], [0, 1, 1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })}
    />
  );
}
