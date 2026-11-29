import {AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import ferranStory from '../docs/ilustracio/imatges/characters-reference-style/ferran1.png';
import laiaStory from '../docs/ilustracio/imatges/characters-reference-style/laia1.png';
import marStory from '../docs/ilustracio/imatges/characters-reference-style/mar1.png';
import laiaFigure from '../docs/ilustracio/imatges/Vell/laia-figura-sans-fons.png';
import blockedPlaza from '../docs/ilustracio/imatges/Vell/placa-terrassa-estret-cadira.jpg';
import paintedPlaza from '../docs/ilustracio/imatges/Vell/placa-terrassa-mestra-2304x1296.jpg';
import masterPlaza from '../docs/ilustracio/imatges/Vell/placa-terrassa-mestra.jpg';
import concert from '../docs/ilustracio/imatges/Vell/concert.svg';
import timing from './audio-timing.json';
import edit from './short-edit.json';

const ink = '#152623';
const paper = '#f9edcf';
const ember = '#eeb27f';
const serif = 'Georgia, "Liberation Serif", serif';
const sans = 'Arial, "Liberation Sans", sans-serif';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const settle = {...clamp, easing: Easing.out(Easing.cubic)};

function Plaza({src, scale, x = 0, y = 0, filter, foreground = false}: {
  src: string;
  scale: number;
  x?: number;
  y?: number;
  filter?: string;
  foreground?: boolean;
}) {
  return (
    <Img
      src={src}
      alt=""
      style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        translate: `${x}px ${y}px`, scale, filter,
        maskImage: foreground ? 'linear-gradient(transparent 65%, #000 94%)' : undefined,
      }}
    />
  );
}

function LaiaFigure({left, top, height, slide, opacity = 1}: {
  left: number;
  top: number;
  height: number;
  slide: number;
  opacity?: number;
}) {
  return (
    <div style={{position: 'absolute', left, top, height, opacity, translate: `${slide}px 0`}}>
      <div style={{
        position: 'absolute', top: '85%', left: 78, width: height * 0.46, height: height * 0.057,
        borderRadius: '50%', backgroundColor: '#3228208c', filter: 'blur(15px)', rotate: '-4deg',
      }} />
      <Img src={laiaFigure} alt="" style={{position: 'relative', height: '100%', filter: 'drop-shadow(12px 9px 12px #271d2e36)'}} />
    </div>
  );
}

const storyFigures = {
  Laia: {src: laiaStory, height: 760, feet: 0.94, shadowWidth: 290, approach: -64},
  Ferran: {src: ferranStory, height: 735, feet: 0.98, shadowWidth: 176, approach: 48},
  Mar: {src: marStory, height: 735, feet: 0.965, shadowWidth: 182, approach: 42},
};

type Speaker = keyof typeof storyFigures;

function StoryFigure({name, seconds, opening = false}: {name: Speaker; seconds: number; opening?: boolean}) {
  const illustration = storyFigures[name];
  const height = opening ? 678 : illustration.height;
  const entrance = interpolate(seconds, [0, opening ? 1.35 : 0.48], [0, 1], settle);
  const drift = interpolate(seconds, [0.5, 3], [0, 12], clamp);
  const x = illustration.approach * (1 - entrance) + drift;

  return (
    <div style={{
      position: 'absolute',
      right: opening ? 247 : 227,
      top: (opening ? 867 : 853) - height * illustration.feet,
      width: height * 2 / 3,
      height,
      translate: `${x}px 0`,
    }}>
      <div style={{
        position: 'absolute', left: '50%', top: `${illustration.feet * 100}%`,
        translate: '-50% -36%', width: illustration.shadowWidth, height: 29,
        borderRadius: '50%', backgroundColor: '#372a2190', filter: 'blur(11px)',
      }} />
      <Img src={illustration.src} alt="" style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'contain',
        transformOrigin: `50% ${illustration.feet * 100}%`,
        scale: 0.97 + 0.03 * entrance,
        filter: 'drop-shadow(8px 10px 8px #30231c44)',
      }} />
    </div>
  );
}

function Opening({short}: {short: boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const seconds = frame / fps;
  const animationTime = short ? seconds * 2.8 : seconds;
  const drift = interpolate(animationTime, [0, 7], [0, 1], clamp);
  const plaza = short ? masterPlaza : paintedPlaza;
  const firstLine = interpolate(seconds, [0, 0.7, 3.02, 3.34], [0, 1, 1, 0], clamp);
  const secondLine = interpolate(seconds, [3.39, 3.86], [0, 1], clamp);

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: ink, color: paper, fontFamily: serif}}>
      <Plaza src={plaza} x={18 - 45 * drift} y={-6 + 15 * drift} scale={1.045 + 0.056 * drift} />
      <Plaza src={plaza} x={18 - 64 * drift} y={-6 + 25 * drift} scale={1.045 + 0.07 * drift} foreground />
      {!short && (
        <LaiaFigure
          left={1192}
          top={320}
          height={643}
          slide={interpolate(animationTime, [2.85, 5], [145, 0], settle)}
          opacity={interpolate(animationTime, [2.82, 3.55], [0, 1], clamp)}
        />
      )}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 79% 12%, #f8cd863b 0%, transparent 55%), linear-gradient(90deg, #152623f7 2%, #152623ec 24%, #1526239e 49%, transparent 80%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(0deg, #1526236b 0%, transparent 25%)'}} />
      {short && <StoryFigure name="Laia" seconds={seconds} opening />}
      <div style={{position: 'absolute', left: 152, top: 240}}>
        <p style={{margin: 0, color: ember, fontFamily: sans, fontSize: 26, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase'}}>
          Plaça de Sant Joan · Lleida
        </p>
        <div style={{marginTop: 35, width: 72, height: 2, backgroundColor: ember}} />
      </div>
      {short ? (
        <div style={{position: 'absolute', left: 145, top: 365,
          opacity: interpolate(seconds, [0, 0.27], [0, 1], clamp),
          translate: `0 ${interpolate(seconds, [0, 0.4], [19, 0], settle)}px`}}>
          <p style={{margin: '0 0 20px', fontSize: 106, lineHeight: 1, letterSpacing: '-0.055em'}}>Una mateixa ciutat.</p>
          <p style={{margin: 0, fontSize: 87, lineHeight: 1, letterSpacing: '-0.05em'}}>Moltes maneres de veure-la.</p>
        </div>
      ) : (
        <>
          <p style={{position: 'absolute', left: 145, top: 365, margin: 0, fontSize: 136, lineHeight: 0.94, letterSpacing: '-0.062em', opacity: firstLine,
            translate: `0 ${interpolate(seconds, [0, 0.8], [24, 0], settle)}px`}}>
            Una mateixa<br />ciutat.
          </p>
          <p style={{position: 'absolute', left: 145, top: 365, margin: 0, fontSize: 132, lineHeight: 0.94, letterSpacing: '-0.062em', opacity: secondLine,
            translate: `0 ${interpolate(seconds, [3.39, 4], [24, 0], settle)}px`}}>
            Moltes maneres<br />de veure-la.
          </p>
        </>
      )}
    </AbsoluteFill>
  );
}

export function Hook() {
  return <Opening short={false} />;
}

export function ShortHook() {
  return <Opening short />;
}

const portrait = {
  Ferran: {src: ferranStory, mat: '#ecd5bf', edge: '#c67d59'},
  Mar: {src: marStory, mat: '#d2e0db', edge: '#89aaa4'},
};

function Portrait({name, scale}: {name: 'Ferran' | 'Mar'; scale: number}) {
  const art = portrait[name];
  return (
    <div style={{
      position: 'absolute', top: 203, left: name === 'Ferran' ? 1085 : 1120,
      width: 552, height: 552, padding: 14, boxSizing: 'border-box',
      backgroundColor: art.mat, rotate: name === 'Ferran' ? '-2.6deg' : '2.2deg',
      boxShadow: '22px 30px 75px #091b18a0',
    }}>
      <div style={{width: '100%', height: '100%', border: `1px solid ${art.edge}`, boxSizing: 'border-box', overflow: 'hidden'}}>
        <Img src={art.src} alt="" style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 15%', scale, transformOrigin: '50% 32%'}} />
      </div>
    </div>
  );
}

export function Conflict({speaker, short = false}: {speaker: Speaker | null; short?: boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const seconds = frame / fps;
  const question = interpolate(seconds, [9.8, 10.13], [0, 1], clamp);
  const isMar = speaker === 'Mar';
  const isFerran = speaker === 'Ferran';
  const backdrop = isMar ? (short ? masterPlaza : concert) : blockedPlaza;
  const drift = interpolate(seconds, [0, 10], [0, 1], clamp);
  const cueStart = timing.cues.find((cue) => cue.speaker === speaker)?.startFrame ?? edit.dialogue.sourceStart;

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: ink, color: paper, fontFamily: serif}}>
      <AbsoluteFill style={{opacity: 1 - question}}>
        <Plaza
          src={backdrop}
          scale={isMar ? 1.13 + 0.055 * drift : isFerran ? 1.23 + 0.045 * drift : 1.06 + 0.07 * drift}
          x={isFerran ? -145 - 35 * drift : -31 * drift}
          y={isMar ? -16 : 0}
          filter={isMar ? 'brightness(0.87) saturate(0.83)' : undefined}
        />
        {!short && speaker === 'Laia' && <LaiaFigure left={1150} top={67} height={884} slide={34 - 52 * drift} />}
        <AbsoluteFill style={{background: 'linear-gradient(90deg, #152623f5 1%, #152623e0 23%, #15262350 54%, transparent 76%), linear-gradient(0deg, #152623ed 0%, #1526237a 15%, transparent 37%)'}} />
        {short && speaker && <StoryFigure name={speaker} seconds={(frame + edit.dialogue.sourceStart - cueStart) / fps} />}
        {!short && speaker === 'Ferran' && <Portrait name="Ferran" scale={1 + 0.08 * drift} />}
        {!short && speaker === 'Mar' && <Portrait name="Mar" scale={1 + 0.08 * drift} />}
        {speaker && (
          <div style={{position: 'absolute', top: 380, left: 148}}>
            <div style={{width: 65, height: 2, backgroundColor: ember, marginBottom: 28}} />
            <p style={{margin: 0, fontSize: 142, lineHeight: 0.95, letterSpacing: '-0.06em'}}>{speaker}</p>
          </div>
        )}
      </AbsoluteFill>
      {question > 0 && (
        <AbsoluteFill style={{opacity: question}}>
          <Plaza src={blockedPlaza} scale={1.12} x={-30} filter="brightness(0.75) saturate(0.83)" />
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, #152623f0 2%, #152623dc 41%, #1526238a 80%), linear-gradient(0deg, #152623cc, transparent 47%)'}} />
          <div style={{position: 'absolute', top: 315, left: 110, right: 110, textAlign: 'center',
            translate: `0 ${interpolate(seconds, [9.8, 10.27], [20, 0], settle)}px`}}>
            <div style={{width: 74, height: 2, backgroundColor: ember, margin: '0 auto 41px'}} />
            <p style={{margin: 0, fontSize: 111, lineHeight: 1.02, letterSpacing: '-0.055em'}}>
              I si poguessis veure el món<br />amb uns altres ulls?
            </p>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

function Closing({short}: {short: boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const seconds = frame / fps;
  const drift = interpolate(seconds, [0, short ? 4.3 : 9], [0, 1], clamp);
  const plaza = short ? masterPlaza : paintedPlaza;
  const titleTime = short ? seconds * 2.25 : seconds;
  const titleIn = interpolate(titleTime, [0.36, 1.42], [0, 1], clamp);
  const taglineIn = interpolate(titleTime, [1.22, 2], [0, 1], clamp);
  const creditsIn = interpolate(seconds, short ? [0.75, 1.12] : [4.52, 5.16], [0, 1], clamp);

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: ink, color: paper}}>
      <Plaza src={plaza} x={-18 + 28 * drift} y={9 - 15 * drift} scale={1.07 - 0.035 * drift} filter="brightness(0.68) saturate(0.76)" />
      <Plaza src={plaza} x={-18 + 37 * drift} y={9 - 10 * drift} scale={1.07 - 0.035 * drift} filter="brightness(0.68) saturate(0.76)" foreground />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 83% 14%, #e1935b65 0%, transparent 47%), linear-gradient(148deg, #182e37b8 0%, #172c3199 44%, #342b339e 100%)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 47%, #152623ec 2%, #152623d6 23%, #15262345 62%, transparent 83%), linear-gradient(0deg, #152623f2 0%, #152623a5 18%, transparent 45%)'}} />
      <div style={{position: 'absolute', left: 100, right: 100, top: 292, textAlign: 'center', fontFamily: serif}}>
        <h1 style={{
          margin: 0, fontSize: 182, lineHeight: 1, fontWeight: 400, opacity: titleIn,
          letterSpacing: `${interpolate(titleTime, [0.36, 1.72], [0.12, 0.026], settle)}em`,
          translate: `0 ${interpolate(titleTime, [0.36, 1.72], [28, 0], settle)}px`,
          textShadow: '0 6px 38px #0f1e1be6',
        }}>
          ALTRES ULLS
        </h1>
        <div style={{margin: '35px auto 32px', height: 2, backgroundColor: ember, opacity: titleIn,
          width: interpolate(titleTime, [0.85, 1.72], [0, 96], settle)}} />
        <p style={{margin: 0, color: ember, opacity: taglineIn, fontSize: 57, letterSpacing: '-0.029em'}}>
          Canvia la mirada. Canvia la convivència.
        </p>
      </div>
      <div style={{position: 'absolute', bottom: 115, left: 100, right: 100, color: paper, textAlign: 'center', fontFamily: sans, opacity: creditsIn}}>
        <p style={{fontSize: 29, fontWeight: 700, margin: '0 0 13px'}}>HackEPS 2026 · Repte de la Paeria de Lleida</p>
        <p style={{fontSize: 24, margin: 0}}>Amb Gemini i ElevenLabs</p>
      </div>
    </AbsoluteFill>
  );
}

export function Reveal() {
  return <Closing short={false} />;
}

export function ShortReveal() {
  return <Closing short />;
}
