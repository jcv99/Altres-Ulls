import { Composition, Folder, registerRoot } from 'remotion';
import { Teaser } from './Teaser.tsx';
import { LongTrailer, Trailer } from './Trailer.tsx';
import edit from './short-edit.json';

function RemotionRoot() {
  return (
    <>
      <Composition
        id="AltresUllsTrailer"
        component={Trailer}
        durationInFrames={edit.reveal.to}
        fps={edit.fps}
        width={1920}
        height={1080}
      />
      <Composition
        id="AltresUllsTeaser"
        component={Teaser}
        durationInFrames={15 * 30}
        fps={30}
        width={1920}
        height={1080}
      />
      <Folder name="Arxiu">
        <Composition
          id="AltresUllsTrailer72s"
          component={LongTrailer}
          durationInFrames={72 * 30}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
    </>
  );
}

registerRoot(RemotionRoot);
