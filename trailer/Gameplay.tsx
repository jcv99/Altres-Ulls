import type { CSSProperties, ReactNode } from 'react';
import { Video } from '@remotion/media';
import { AbsoluteFill, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import narrowSquare from '../docs/ilustracio/imatges/Vell/placa-terrassa-estret.jpg';
import openSquare from '../docs/ilustracio/imatges/Vell/placa-terrassa-obert.jpg';
import { SupportingCast } from './Cast.tsx';

const ink = '#152623';
const paper = '#f9edcf';
const amber = '#eeb27f';
const serif = 'Georgia, "Times New Roman", serif';
const sans = 'Arial, sans-serif';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const capture = (name: string) => staticFile(`capture/${name}`);

const headline: CSSProperties = {
  margin: 0,
  font: `normal 78px/0.99 ${serif}`,
  letterSpacing: '-0.045em',
  textWrap: 'balance',
};

const label: CSSProperties = {
  margin: '0 0 24px',
  color: amber,
  font: `bold 22px/1.1 ${sans}`,
  letterSpacing: '0.13em',
  textTransform: 'uppercase',
};

function Stage({ children }: { children: ReactNode }) {
  return (
    <AbsoluteFill style={{ overflow: 'hidden', color: paper, background: `radial-gradient(ellipse at 78% 15%, #354039 0%, ${ink} 59%, #101b18 100%)` }}>
      {children}
    </AbsoluteFill>
  );
}

function Screen({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 23], [11, 0], { ...clamp, easing: Easing.out(Easing.cubic) });

  return (
    <div style={{
      position: 'absolute',
      overflow: 'hidden',
      backgroundColor: '#101916',
      border: '1px solid #d0bda76b',
      borderRadius: 15,
      boxShadow: '0 22px 88px #0b100fa6',
      transform: `translateY(${drift}px)`,
      ...style,
    }}>
      {children}
    </div>
  );
}

const screenshot: CSSProperties = { width: '100%', height: '100%', objectFit: 'contain', display: 'block' };
const storyBox: CSSProperties = { position: 'absolute', left: 100, top: 316, width: 485 };
const gameScreen: CSSProperties = { left: 622, width: 1195, top: 153, height: 745 };

function DecisionText() {
  const seconds = useCurrentFrame() / useVideoConfig().fps;
  const typing = seconds < 4.36;
  const proposal = seconds >= 4.36 && seconds < 6.76;

  return (
    <div style={storyBox}>
      <p style={label}>{typing ? 'La teva proposta' : proposal ? 'La intel·ligència artificial interpreta' : 'Tu confirmes'}</p>
      <h2 style={headline}>{typing ? 'No tries només una resposta.' : 'Decideixes què vols fer.'}</h2>
      {typing && (
        <p style={{ margin: '33px 0 0', font: `italic 35px/1.25 ${serif}`, maxWidth: 423 }}>
          «Podríem moure una taula perquè la Laia pugui passar?»
        </p>
      )}
      {proposal && (
        <p style={{ margin: '34px 0 0', font: `27px/1.35 ${sans}`, maxWidth: 395 }}>
          Demanar al Ferran que mogui una taula per obrir el pas.
        </p>
      )}
    </div>
  );
}

export function Decision() {
  const { fps } = useVideoConfig();

  return (
    <Stage>
      <DecisionText />
      <Screen style={gameScreen}>
        <Sequence name="Escriptura i confirmació enregistrades" durationInFrames={9 * fps}>
          <Video src={capture('decision.webm')} muted objectFit="contain" style={{ width: '100%', height: '100%' }} />
        </Sequence>
        <Sequence name="Conseqüències a la pantalla" from={9 * fps}>
          <Img src={capture('confirmed.jpg')} alt="" style={screenshot} />
        </Sequence>
      </Screen>
    </Stage>
  );
}

function OutcomePair({ nextDay }: { nextDay: boolean }) {
  return (
    <Stage>
      <div style={{ position: 'absolute', top: 89, left: 100, right: 100, textAlign: 'center' }}>
        <p style={label}>{nextDay ? 'Dia 2 · El concert' : 'Dia 1 · La terrassa'}</p>
        <h2 style={{ ...headline, fontSize: 75 }}>
          {nextDay ? 'I aquestes no desapareixen l’endemà.' : 'Cada decisió té conseqüències.'}
        </h2>
      </div>
      <div style={{ position: 'absolute', left: 102, right: 102, top: 296, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 34 }}>
        <Outcome
          src={nextDay ? capture('concert-detour.jpg') : narrowSquare}
          title="Acompanyar la Laia"
          consequence={nextDay ? 'La Laia recorda el gest. El pas encara és estret.' : 'Fa la volta amb tu.'}
          memory={nextDay ? capture('concert-detour-memory.jpg') : undefined}
        />
        <Outcome
          src={nextDay ? capture('concert-open.jpg') : openSquare}
          title="Acordar moure una taula"
          consequence={nextDay ? 'El pas continua obert. La Laia arriba sola.' : 'El pas queda obert. En Ferran perd una taula.'}
          memory={nextDay ? capture('concert-open-memory.jpg') : undefined}
        />
      </div>
    </Stage>
  );
}

function Outcome({ src, title, consequence, memory }: { src: string; title: string; consequence: string; memory?: string }) {
  const frame = useCurrentFrame();

  return (
    <div>
      <div style={{ position: 'relative', height: 475, overflow: 'hidden', border: '1px solid #d0bda76b', borderRadius: 12, background: '#101916' }}>
        <Img src={src} alt="" style={{
          ...screenshot,
          objectFit: 'cover',
          objectPosition: '52% 53%',
          scale: memory ? 1 : interpolate(frame, [0, 180], [1.01, 1.045], clamp),
        }} />
        {memory && (
          <Img src={memory} alt="" style={{
            position: 'absolute', left: 45, right: 45, bottom: 23, width: 'calc(100% - 90px)',
            border: '1px solid #ecd6af9e', borderRadius: 8, boxShadow: '0 8px 28px #10191680',
          }} />
        )}
      </div>
      <h3 style={{ margin: '30px 0 12px', font: `normal 46px/1.05 ${serif}`, letterSpacing: '-0.033em' }}>{title}</h3>
      <p style={{ margin: 0, font: `27px/1.25 ${sans}`, color: '#f3d8b5' }}>{consequence}</p>
    </div>
  );
}

export function Consequences() {
  return (
    <>
      <Sequence name="Dues decisions" durationInFrames={180}><OutcomePair nextDay={false} /></Sequence>
      <Sequence name="La plaça l’endemà" from={180} durationInFrames={180}><OutcomePair nextDay /></Sequence>
    </>
  );
}

function CityCard({ image, verb, place, scene, direction = 'left' }: {
  image: string;
  verb: string;
  place: string;
  scene: string;
  direction?: 'left' | 'right';
}) {
  const frame = useCurrentFrame();
  const move = interpolate(frame, [0, 105], [1.025, 1.095], clamp);
  const right = direction === 'right';

  return (
    <Stage>
      <Img src={capture(image)} alt="" style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        opacity: 0.18, filter: 'blur(20px)', scale: move,
      }} />
      <AbsoluteFill style={{ background: `linear-gradient(${right ? '270deg' : '90deg'}, #111f1bf2 3%, #152623dd 28%, #15262369 72%)` }} />
      <div style={{ ...storyBox, left: right ? 1322 : 100, width: right ? 500 : 485, top: 331 }}>
        <p style={label}>{place}</p>
        <h2 style={{ ...headline, fontSize: 91 }}>{verb}</h2>
        <p style={{ margin: '35px 0 0', font: `normal 35px/1.16 ${serif}` }}>{scene}</p>
      </div>
      <Screen style={{ ...gameScreen, left: right ? 102 : 622, top: 126, height: 739 }}>
        <Img src={capture(image)} alt="" style={screenshot} />
      </Screen>
    </Stage>
  );
}

export function City() {
  return (
    <>
      <Sequence name="Calor a la biblioteca" durationInFrames={105}>
        <CityCard image="library.jpg" verb="Escolta." place="Biblioteca Pública de Lleida" scene="Calor a la biblioteca" />
      </Sequence>
      <Sequence name="Una gespa per a tothom" from={105} durationInFrames={90}>
        <CityCard image="park.jpg" verb="Comprèn." place="Parc dels Camps Elisis" scene="Una gespa per a tothom" direction="right" />
      </Sequence>
      <Sequence name="Silenci per dormir" from={195} durationInFrames={105}>
        <CityCard image="night-evening.jpg" verb="Decideix." place="Carrer Major" scene="Silenci per dormir" />
      </Sequence>
    </>
  );
}

function AccessCard({ children, detail }: { children: ReactNode; detail: string }) {
  return (
    <Stage>
      <div style={{ ...storyBox, top: 306 }}>
        <h2 style={headline}>Una història per a tothom.</h2>
        <p style={{ ...label, lineHeight: 1.4, margin: '42px 0 0', maxWidth: 430 }}>{detail}</p>
      </div>
      {children}
    </Stage>
  );
}

export function Access() {
  return (
    <>
      <Sequence name="Ajustos d’accessibilitat" durationInFrames={90}>
        <AccessCard detail="Text ajustable i menys moviment">
          <Screen style={{ left: 699, top: 165, width: 1036 }}>
            <Img src={capture('access-text.jpg')} alt="" style={{ width: '100%', display: 'block' }} />
          </Screen>
          <Screen style={{ left: 753, top: 687, width: 982 }}>
            <Img src={capture('access-motion.jpg')} alt="" style={{ width: '100%', display: 'block' }} />
          </Screen>
        </AccessCard>
      </Sequence>
      <Sequence name="Mode de lectura" from={90} durationInFrames={90}>
        <AccessCard detail="Mode de lectura i navegació amb teclat">
          <Screen style={gameScreen}>
            <Img src={capture('reading.jpg')} alt="" style={screenshot} />
          </Screen>
        </AccessCard>
      </Sequence>
      <Sequence name="Selecció de llengua" from={180} durationInFrames={90}>
        <AccessCard detail="Català i castellà · Veus enregistrades">
          <Screen style={{ ...gameScreen, top: 108 }}>
            <Img src={capture('spanish.jpg')} alt="" style={screenshot} />
          </Screen>
          <Screen style={{ width: 432, right: 136, bottom: 108, border: '2px solid #dfc19f' }}>
            <Img src={capture('recorded-playback-detail.jpg')} alt="" style={{ width: '100%', display: 'block' }} />
          </Screen>
        </AccessCard>
      </Sequence>
    </>
  );
}

export function ShortDecision() {
  const { fps } = useVideoConfig();
  const playbackRate = 1.35;
  const sourceTime = useCurrentFrame() / fps * playbackRate;
  const phase = sourceTime < 4.36 ? 0 : sourceTime < 6.76 ? 1 : 2;
  const labels = ['La teva proposta', 'La intel·ligència artificial interpreta', 'Tu confirmes'];
  const titles = ['Què faries?', 'Obrir el pas.', 'Pas obert.'];

  return (
    <Stage>
      <div style={{ ...storyBox, top: 322, width: 415 }}>
        <p style={label}>{labels[phase]}</p>
        <h2 style={{ ...headline, fontSize: 69 }}>{titles[phase]}</h2>
        {phase === 0 && (
          <p style={{ margin: '28px 0 0', font: `italic 38px/1.19 ${serif}` }}>
            «Podríem moure una taula perquè la Laia pugui passar?»
          </p>
        )}
        {phase === 1 && (
          <p style={{ margin: '28px 0 0', font: `31px/1.26 ${sans}` }}>Demanar al Ferran que mogui una taula.</p>
        )}
      </div>
      <Screen style={{ left: 556, right: 94, top: 169, height: 716 }}>
        <Video src={capture('decision.webm')} muted playbackRate={playbackRate} objectFit="contain" style={{ width: '100%', height: '100%' }} />
      </Screen>
    </Stage>
  );
}

export function ShortConsequences() {
  return (
    <>
      <Sequence name="Dues decisions a la terrassa" durationInFrames={36}>
        <OutcomePair nextDay={false} />
      </Sequence>
      <Sequence name="Dues memòries al concert" from={36} durationInFrames={102}>
        <OutcomePair nextDay />
      </Sequence>
    </>
  );
}

export function ShortAccess() {
  return (
    <Stage>
      <div style={{ ...storyBox, top: 213, width: 495 }}>
        <p style={label}>11 situacions a Lleida</p>
        <h2 style={{ ...headline, fontSize: 72 }}>Una història per a tothom.</h2>
      </div>
      <Screen style={{ left: 100, width: 482, top: 524, background: '#fbf8f0' }}>
        <Img src={capture('access-text.jpg')} alt="" style={{ width: '100%', display: 'block' }} />
        <Img src={capture('access-motion.jpg')} alt="" style={{ width: '100%', display: 'block', borderTop: '3px solid #d5d1c5' }} />
      </Screen>
      <div style={{ position: 'absolute', top: 161, left: 706 }}>
        <SupportingCast />
      </div>
    </Stage>
  );
}
