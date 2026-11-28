import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  parseInterpretResponse,
  type ActionId,
  type InterpretRequest,
} from './contracts/interpret.ts';
import {
  catalogSchema,
  factLabel,
  findAction,
  findScene,
  findSceneMemory,
  type Catalog,
  type Locale,
} from './content/catalog.ts';
import { buildSceneBeats } from './content/scene-audio.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  selectEnding,
} from './engine/turn.ts';
import { readSession, writeSession, type Outcome, type SavedSession } from './engine/session.ts';
import { verdictLabels } from './provisional-text.ts';
import { interpretationHttpFailure, type InterpretationFailure } from './ui/interpretation-failure.ts';
import { artFor, cast, castMember } from './ui/presentation.ts';
import './styles.css';

// Pantalla del jugador: text lliure → interpretació (Gemini) → confirmació → efectes.
// Només applyDecision confirma. Una resposta de Gemini mai consumeix el torn per si sola i
// es descarta si arriba després d'una nova partida o d'una altra petició.
// El contingut ve de content/*.csv via /api/catalog. Cada partida conserva el catàleg amb què
// va començar; «Nova partida» en demana la versió actual.
// Totes les rèpliques de l'escena són visibles alhora (reading: null); cada targeta té el seu clip.

type GameSnapshot = { catalog: Catalog; session: SavedSession; outcome: Outcome | null };
type GameRun = { initial: GameSnapshot; controller: AbortController };
type Screen = 'welcome' | 'characters' | 'game';

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);
const localStorage = () => window.localStorage;
const t = (locale: Locale, ca: string, es: string) => (locale === 'es' ? es : ca);

async function fetchCatalog(signal: AbortSignal): Promise<Catalog> {
  const response = await fetch('/api/catalog', { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  return catalogSchema.parse(await response.json());
}

function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [run, setRun] = useState<GameRun | null>(null);
  const [available, setAvailable] = useState<GameSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [incompatible, setIncompatible] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [activeCharacter, setActiveCharacter] = useState<string | null>(null);
  const activeRun = useRef<AbortController | null>(null);
  const catalogRequest = useRef<AbortController | null>(null);

  function persist(snapshot: GameSnapshot) {
    setAvailable(snapshot);
    setStorageUnavailable(!writeSession(snapshot.session, localStorage));
  }

  function launch(initial: GameSnapshot) {
    activeRun.current?.abort();
    const controller = new AbortController();
    activeRun.current = controller;
    setRun({ initial, controller });
    setLoadError(null);
    setScreen('game');
  }

  async function loadCatalog(startFresh: boolean) {
    if (catalogRequest.current) return;
    const request = new AbortController();
    catalogRequest.current = request;
    if (startFresh) {
      activeRun.current?.abort();
      activeRun.current = null;
      setRun(null);
    }
    setLoading(true);
    setLoadError(null);
    try {
      const catalog = await fetchCatalog(request.signal);
      if (request.signal.aborted) return;
      if (startFresh) {
        const save = newGame(catalog, crypto.randomUUID(), available?.session.save.locale ?? 'ca');
        const snapshot = { catalog, session: { save, reading: null, proposalActionId: null }, outcome: null };
        persist(snapshot);
        setIncompatible(false);
        launch(snapshot);
      } else {
        const result = readSession(catalog, localStorage);
        setIncompatible(result.status === 'incompatible');
        setStorageUnavailable(result.status === 'unavailable');
        if (result.status === 'ready') {
          setAvailable({ catalog, session: result.session, outcome: result.outcome });
        }
      }
    } catch (error) {
      if (!request.signal.aborted) setLoadError((error as Error).message);
    } finally {
      if (catalogRequest.current === request) {
        catalogRequest.current = null;
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadCatalog(false);
    return () => {
      catalogRequest.current?.abort();
      catalogRequest.current = null;
      activeRun.current?.abort();
    };
  }, []);

  function resumeGame() {
    if (!available || catalogRequest.current) return;
    if (run && !run.controller.signal.aborted) setScreen('game');
    else launch(available);
  }

  const startNew = () => void loadCatalog(true);
  const character = castMember(activeCharacter ?? '');
  const characterName = (id: string) => available?.catalog.characters.find((c) => c.id === id)?.name
    ?? id.charAt(0).toUpperCase() + id.slice(1);

  return <div className="app-shell">
    {screen !== 'game' && <Topbar />}

    {screen === 'welcome' && <main className="welcome-page">
      <section className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> UNA HISTÒRIA DE PLAÇA I CONVIVÈNCIA</p>
        <h1>La plaça és<br /><em>de tothom.</em></h1>
        <p className="hero-lead">Dues jornades. Tres veus. Les teves paraules poden canviar com compartim un mateix espai.</p>
        <div className="hero-actions">
          <button className="button button-primary" disabled={loading} onClick={startNew}>{loading ? 'Carregant…' : 'Començar la història'} <span>→</span></button>
          {available && <button className="button button-secondary" disabled={loading} onClick={resumeGame}>Continuar partida</button>}
        </div>
        {incompatible && <p className="form-error" role="alert">La partida desada no és compatible amb el contingut actual. Comença’n una de nova.</p>}
        {loadError && <p className="form-error" role="alert">No s’ha pogut carregar el contingut ({loadError}).</p>}
        <button className="cast-link" onClick={() => setScreen('characters')}><span className="cast-icon">✳</span> Coneix els protagonistes <span>↗</span></button>
        <div className="hero-note"><span className="note-line" /> Una experiència narrativa ambientada a Lleida</div>
      </section>
      <section className="hero-art" aria-label="Il·lustració de la Plaça de Sant Joan">
        <img src="/art/terrassa.svg" alt="Il·lustració de la plaça amb terrassa, arbres i campanar" />
        <div className="art-stamp"><span>PLAÇA DE</span><strong>Sant Joan</strong><span>LLEIDA · 41°37′ N</span></div>
        <div className="art-caption"><span className="caption-number">01</span><span><b>Un lloc compartit</b><small>Una plaça. Moltes maneres de viure-la.</small></span></div>
        <span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✳</span>
      </section>
    </main>}

    {screen === 'characters' && <main className="subpage character-page">
      <div className="subpage-heading"><button className="back-link" onClick={() => setScreen('welcome')}>← Inici</button><p className="eyebrow">LES VEUS DE LA PLAÇA</p><h1>Abans de començar,<br /><em>coneix-los.</em></h1><p className="subhead">Tres persones, tres necessitats legítimes. La plaça és prou gran per escoltar-les totes?</p></div>
      <div className="character-grid">{cast.map((person, index) => <button key={person.id} className={`character-card ${person.color} ${activeCharacter === person.id ? 'selected' : ''}`} onClick={() => setActiveCharacter(activeCharacter === person.id ? null : person.id)} aria-expanded={activeCharacter === person.id}>
        <div className="character-art"><img src={person.portrait} alt="" /><span className="character-index">0{index + 1}</span><span className="open-card">{activeCharacter === person.id ? '−' : '+'}</span></div>
        <div className="character-body"><span className="character-role">{person.role}</span><h2>{characterName(person.id)}</h2><p>{person.intro}</p>
          {activeCharacter === person.id ? <div className="character-detail"><div><small>LI IMPORTA</small><p>{person.need}</p></div><div><small>ESPERA</small><p>{person.hope}</p></div><blockquote>“{person.quote}”</blockquote></div> : <span className="card-more">Obre per conèixer-la millor <span>↗</span></span>}
        </div>
      </button>)}</div>
      <div className="character-footer"><span>✳</span> No hi ha una única resposta correcta.</div>
      <button className="button button-primary" disabled={loading} onClick={startNew}>Ja els conec, comencem <span>→</span></button>
    </main>}

    {screen === 'game' && run && <Game
      key={run.initial.session.save.runId}
      run={run}
      onNewGame={startNew}
      onShowCharacters={() => setScreen('characters')}
      onSessionChange={(session, outcome) => {
        if (!run.controller.signal.aborted) persist({ catalog: run.initial.catalog, session, outcome });
      }}
    />}

    {screen === 'game' && !run && loading && <main className="subpage"><p role="status">Carregant…</p></main>}

    {character && <div className="modal-backdrop" role="presentation" onClick={() => setActiveCharacter(null)}><section className="character-modal" role="dialog" aria-modal="true" aria-label={`Coneix ${characterName(character.id)}`} onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setActiveCharacter(null)} aria-label="Tanca">×</button><img src={character.portrait} alt="" /><p className="eyebrow">{character.role}</p><h2>{characterName(character.id)}</h2><p>{character.intro}</p><div><small>LI IMPORTA</small><p>{character.need}</p></div><div><small>ESPERA DE LA PLAÇA</small><p>{character.hope}</p></div><blockquote>“{character.quote}”</blockquote><button className="button button-primary" onClick={() => { setActiveCharacter(null); startNew(); }}>Començar la història <span>→</span></button></section></div>}
    {storageUnavailable && <div className="storage-toast" role="status">La partida continua en aquesta pestanya, però el navegador no permet reprendre-la més tard.</div>}
  </div>;
}

function Topbar({ onNewGame, location = false }: { onNewGame?: () => void; location?: boolean }) {
  return <header className="topbar">
    <div className="brand" aria-label="Convivència en joc">
      <span className="brand-mark">C</span><span>Convivència <i>en joc</i></span>
    </div>
    <div className="topbar-right">
      {location && <span className="header-location"><span className="pin">⌖</span> Lleida · Plaça de Sant Joan</span>}
      {onNewGame && <button className="text-button" onClick={onNewGame}>Nova partida <span aria-hidden="true">↺</span></button>}
    </div>
  </header>;
}

function Game({
  run,
  onNewGame,
  onShowCharacters,
  onSessionChange,
}: {
  run: GameRun;
  onNewGame: () => void;
  onShowCharacters: () => void;
  onSessionChange: (session: SavedSession, outcome: Outcome | null) => void;
}) {
  const { initial, controller: runController } = run;
  const { catalog } = initial;
  const runSignal = runController.signal;
  const [session, setSession] = useState<SavedSession>({ ...initial.session, reading: null });
  const sessionRef = useRef(session);
  const { save, proposalActionId } = session;
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<InterpretationFailure | null>(null);
  const [now, setNow] = useState(Date.now);
  const [proposalReason, setProposalReason] = useState<string | null>(null);
  const [outcome, setOutcome] = useState(initial.outcome);
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const [expandedDialogue, setExpandedDialogue] = useState<string | null>(null);
  const [audioError, setAudioError] = useState('');
  const latestRequest = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<string[]>([]);

  const { locale } = save;
  const scene = findScene(catalog, save.sceneId)!;
  const art = artFor(scene.id);
  const actionOf = (id: ActionId) => findAction(catalog, id)!;
  const characterName = (id: string) => catalog.characters.find((c) => c.id === id)?.name ?? id;
  const world = deriveWorld(catalog, save.decisions);
  const memory = findSceneMemory(catalog, scene.id, world.facts);
  const beats = useMemo(
    () => buildSceneBeats(scene.id, locale, scene.script[locale], memory),
    [scene.id, locale, scene.script, memory],
  );
  const retryAt = failure?.retryAt;
  const retrySeconds = retryAt === undefined ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000));
  const sceneIndex = catalog.scenes.findIndex((candidate) => candidate.id === save.sceneId);
  const hasNextScene = sceneIndex + 1 < catalog.scenes.length;
  const ending = save.phase === 'ended' ? selectEnding(catalog, world.facts) : null;

  useEffect(() => {
    const abort = () => {
      controllerRef.current?.abort();
      stopAudio();
    };
    runSignal.addEventListener('abort', abort);
    return () => {
      runSignal.removeEventListener('abort', abort);
      abort();
    };
  }, [runSignal]);

  useEffect(() => {
    stopAudio();
    setAudioError('');
    setExpandedDialogue(null);
  }, [save.sceneId, locale, save.phase]);

  useEffect(() => {
    if (retryAt === undefined) return;
    const startedAt = Date.now();
    if (startedAt >= retryAt) {
      setNow(startedAt);
      return;
    }
    const timer = window.setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= retryAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  function commit(next: SavedSession, nextOutcome: Outcome | null = null) {
    if (runSignal.aborted) return;
    sessionRef.current = next;
    onSessionChange(next, nextOutcome);
    setSession(next);
    setOutcome(nextOutcome);
  }

  function stopAudio() {
    queueRef.current = [];
    audioRef.current?.pause();
    setPlayingAudio(null);
    setPlayingAll(false);
  }

  function startClip(source: string) {
    const audio = audioRef.current;
    if (!audio || runSignal.aborted) return;
    setAudioError('');
    audio.src = source;
    audio.currentTime = 0;
    void audio.play().then(() => setPlayingAudio(source)).catch(() => {
      queueRef.current = [];
      setPlayingAudio(null);
      setPlayingAll(false);
      setAudioError(t(locale, 'No s’ha pogut reproduir aquest àudio.', 'No se ha podido reproducir este audio.'));
    });
  }

  function playAudio(source: string) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingAudio === source && !audio.paused) {
      stopAudio();
      return;
    }
    queueRef.current = [];
    setPlayingAll(false);
    startClip(source);
  }

  function playScene() {
    if (playingAll) {
      stopAudio();
      return;
    }
    const sources = beats.map((beat) => beat.src).filter((src): src is string => src !== null);
    const [first, ...rest] = sources;
    if (!first) return;
    queueRef.current = rest;
    setPlayingAll(true);
    startClip(first);
  }

  function onClipEnded() {
    const [next, ...rest] = queueRef.current;
    if (next) {
      queueRef.current = rest;
      startClip(next);
    } else {
      setPlayingAudio(null);
      setPlayingAll(false);
    }
  }

  function setLocale(next: Locale) {
    const current = sessionRef.current;
    if (current.save.locale === next || controllerRef.current) return;
    commit({ ...current, save: { ...current.save, locale: next } }, outcome);
  }

  function cancelInterpretation() {
    latestRequest.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSending(false);
  }

  function confirmProposal(actionId: ActionId) {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || current.proposalActionId !== actionId) return;
    cancelInterpretation();
    const result = applyDecision(catalog, current.save, save.sceneId, actionId, 'gemini');
    if (!result.ok) {
      setMessage(`Decisió rebutjada pel motor: ${result.reason}`);
      return;
    }
    stopAudio();
    commit(
      { save: result.save, reading: null, proposalActionId: null },
      { event: result.event, effects: result.effects },
    );
    setProposalReason(null);
    setMessage(null);
    setFailure(null);
    setText('');
  }

  function writeSomethingElse() {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || current.proposalActionId === null) return;
    commit({ ...current, proposalActionId: null });
    setProposalReason(null);
    setMessage(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function continueGame() {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || save.phase !== 'consequences') return;
    commit({ save: continueAfterConsequences(catalog, save), reading: null, proposalActionId: null });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || save.phase !== 'decision'
      || current.proposalActionId !== null || controllerRef.current
      || (retryAt !== undefined && retryAt > Date.now())) return;

    const trimmedText = text.trim();
    if (!trimmedText) {
      setMessage(t(locale, 'Escriu una proposta abans d’enviar-la.', 'Escribe una propuesta antes de enviarla.'));
      setFailure(null);
      return;
    }

    const sequence = ++latestRequest.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    const request: InterpretRequest = {
      requestId: crypto.randomUUID(),
      sceneId: save.sceneId,
      locale,
      text: trimmedText,
    };

    setSending(true);
    setMessage(null);
    setFailure(null);

    const isCurrent = () => sequence === latestRequest.current && !controller.signal.aborted
      && !runSignal.aborted && sessionRef.current.save === save;

    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      if (!isCurrent()) return;

      if (!response.ok) {
        const receivedAt = Date.now();
        setNow(receivedAt);
        setFailure(interpretationHttpFailure(response, receivedAt));
        return;
      }

      try {
        const payload: unknown = await response.json();
        if (!isCurrent()) return;
        const interpretation = parseInterpretResponse(request, payload, catalog);
        if (interpretation.status === 'matched') {
          commit({ ...sessionRef.current, proposalActionId: interpretation.actionId });
          setProposalReason(interpretation.reason);
        } else {
          setMessage(t(locale,
            'No s’ha identificat una acció concreta. Reformula la proposta amb altres paraules.',
            'No se ha identificado una acción concreta. Reformula la propuesta con otras palabras.'));
        }
      } catch {
        if (isCurrent()) setFailure({ message: 'La resposta de Gemini no és vàlida. Pots tornar-ho a provar.' });
      }
    } catch {
      if (isCurrent()) setFailure({ message: 'S’ha perdut la connexió. Pots tornar-ho a provar.' });
    } finally {
      if (isCurrent()) {
        controllerRef.current = null;
        setSending(false);
      }
    }
  }

  function cancelRequest() {
    cancelInterpretation();
    setMessage(t(locale, 'Sol·licitud cancel·lada. No s’ha aplicat cap decisió.', 'Solicitud cancelada. No se ha aplicado ninguna decisión.'));
  }

  const status = sending ? null : failure?.message ?? message;

  if (save.phase === 'consequences' && outcome) {
    const action = actionOf(outcome.event.actionId);
    return <>
      <Topbar onNewGame={onNewGame} location />
      <main className="consequence-page">
        <div className="consequence-heading"><span className="day-pill">{t(locale, `DIA ${scene.day} · CONSEQÜÈNCIES`, `DÍA ${scene.day} · CONSECUENCIAS`)}</span><p className="eyebrow">{action.label[locale]}</p><h1>{t(locale, 'Què ha canviat', 'Qué ha cambiado')}<br /><em>{t(locale, 'a la plaça?', 'en la plaza?')}</em></h1><p className="consequence-lead">{action.observation[locale]}</p>{outcome.effects.fact && <p className="simulation-note">{t(locale, 'La plaça recordarà', 'La plaza recordará')}: {factLabel(catalog, outcome.effects.fact, locale)}</p>}</div>
        <div className="consequence-art"><img src={art.image} alt="" /><span className="art-caption"><span className="caption-number">✳</span><span><b>{t(locale, 'La plaça continua', 'La plaza continúa')}</b><small>{t(locale, 'Cada gest deixa una empremta diferent.', 'Cada gesto deja una huella distinta.')}</small></span></span></div>
        <section className="reaction-section"><div className="section-title"><p className="eyebrow">{t(locale, 'LES SEVES VEUS', 'SUS VOCES')}</p><h2>{t(locale, 'Com ho han viscut?', '¿Cómo lo han vivido?')}</h2></div><div className="reaction-grid">{catalog.characters.map((person) => {
          const look = castMember(person.id);
          const delta = outcome.effects.deltas[person.id] ?? 0;
          return <article className={`reaction-card ${look?.color ?? ''}`} key={person.id}><div className="reaction-person">{look && <img src={look.portrait} alt="" />}<div><b>{person.name}</b><small>{look?.role ?? ''}</small></div><span className={`effect ${delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}`}>{signed(delta)}</span></div><p>{person.need[locale]}</p><p><small>{t(locale, 'Total acumulat', 'Total acumulado')}: {signed(outcome.effects.satisfaction[person.id] ?? 0)}</small></p></article>;
        })}</div><p className="effects-footnote">{t(locale, 'Indicador de satisfacció del personatge (de −3 a +3). No hi ha una puntuació global.', 'Indicador de satisfacción del personaje (de −3 a +3). No hay una puntuación global.')}</p></section>
        <div className="consequence-next"><span className="next-note">{hasNextScene ? t(locale, 'DEMÀ, A LA MATEIXA PLAÇA', 'MAÑANA, EN LA MISMA PLAZA') : t(locale, 'FI DE LA HISTÒRIA', 'FIN DE LA HISTORIA')}</span><button className="button button-primary" onClick={continueGame}>{hasNextScene ? t(locale, 'Veure què passa demà', 'Ver qué pasa mañana') : t(locale, 'Descobrir el final', 'Descubrir el final')} <span>→</span></button></div>
      </main>
    </>;
  }

  if (ending) {
    return <>
      <Topbar onNewGame={onNewGame} />
      <main className="ending-page">
        <div className="ending-art"><img src="/art/final.svg" alt={t(locale, 'Il·lustració de la plaça al capvespre', 'Ilustración de la plaza al atardecer')} /><span className="ending-seal">UNA PLAÇA<br />MOLTES VEUS</span></div>
        <div className="ending-copy"><p className="eyebrow">{t(locale, 'EPÍLEG · PLAÇA DE SANT JOAN', 'EPÍLOGO · PLAZA DE SANT JOAN')}</p><h1>{ending.title[locale]}</h1>{ending.text[locale] && <p>{ending.text[locale]}</p>}
          <div className="ending-recap"><span>{t(locale, 'EL QUE S’ENDUEN', 'LO QUE SE LLEVAN')}</span>{catalog.characters.map((person) => <div key={person.id}><b>{person.name} · {signed(world.satisfaction[person.id] ?? 0)}</b><small>{person.need[locale]}</small></div>)}</div>
          <p className="simulation-note">{t(locale, 'Fets de la partida', 'Hechos de la partida')}: {world.facts.map((fact) => factLabel(catalog, fact, locale)).join(' · ')}</p>
          <button className="button button-primary" onClick={onNewGame}>{t(locale, 'Tornar a jugar', 'Volver a jugar')} <span>↺</span></button>
          <button className="text-button" onClick={onShowCharacters}>{t(locale, 'Tornar a conèixer els protagonistes', 'Volver a conocer a los protagonistas')}</button>
        </div>
      </main>
    </>;
  }

  return <main className="story-stage">
    <img className="story-backdrop" src={art.image} alt="" />
    <div className="story-shade" />
    <header className="story-hud">
      <div className="story-brand"><span className="brand-mark">C</span><span>CONVIVÈNCIA<br /><i>EN JOC</i></span></div>
      <div className="story-progress"><span>{t(locale, 'JORNADA', 'JORNADA')} {String(scene.day).padStart(2, '0')}</span><i /><span>PLAÇA DE SANT JOAN</span></div>
      <div className="story-tools"><div className="language-switch" role="group" aria-label={t(locale, 'Idioma del relat i les veus', 'Idioma del relato y las voces')}><span>RELAT</span><button className={locale === 'ca' ? 'active' : ''} aria-pressed={locale === 'ca'} disabled={sending} onClick={() => setLocale('ca')}>CA</button><button className={locale === 'es' ? 'active' : ''} aria-pressed={locale === 'es'} disabled={sending} onClick={() => setLocale('es')}>ES</button></div><button className="story-new-game" onClick={onNewGame} aria-label={t(locale, 'Començar una nova partida', 'Empezar una nueva partida')}>↻ <span>{t(locale, 'Nova partida', 'Nueva partida')}</span></button></div>
    </header>
    <div className="story-heading">
      <span className="story-kicker">{art.kicker[locale]}</span>
      <h1>{scene.title[locale]}</h1>
      {world.facts.length > 0 && <div className="story-memory"><span>✳</span><p><b>{t(locale, 'EL QUE LA PLAÇA RECORDA', 'LO QUE RECUERDA LA PLAZA')}</b>{world.facts.map((fact) => factLabel(catalog, fact, locale)).join(' · ')}</p></div>}
    </div>
    <section className="dialogue-dock" aria-label={t(locale, 'Diàlegs i decisió', 'Diálogos y decisión')}>
      <div className="dock-heading"><span className="dock-index">{String(scene.day).padStart(2, '0')}</span><div><b>{t(locale, 'LES VEUS D’AQUEST MOMENT', 'LAS VOCES DE ESTE MOMENTO')}</b><small>{t(locale, 'Escolta’ls o llegeix-los abans de decidir.', 'Escúchales o léelos antes de decidir.')}</small></div><button className="text-button" onClick={playScene} aria-pressed={playingAll}>{playingAll ? t(locale, 'Atura', 'Detener') : t(locale, 'Escolta l’escena', 'Escucha la escena')} <span aria-hidden="true">{playingAll ? 'Ⅱ' : '▶'}</span></button></div>
      <div className="dialogue-rail">{beats.map((beat, index) => {
        const look = beat.speaker === 'narrator' ? undefined : castMember(beat.speaker);
        const label = beat.speaker === 'narrator' ? t(locale, 'Narració', 'Narración') : characterName(beat.speaker);
        const key = `${beat.speaker}-${index}`;
        const expanded = expandedDialogue === key;
        const playing = beat.src !== null && playingAudio === beat.src;
        return <article className={`dialogue-card ${look?.color ?? 'narrator-card'} ${playing ? 'audio-playing' : ''} ${expanded ? 'dialogue-expanded' : ''}`} key={key}>
          <div className="dialogue-card-head">{look ? <img src={look.portrait} alt="" /> : <span className="narrator-mark">✳</span>}<div><b>{label}</b><small>{look ? look.role.toLocaleUpperCase() : t(locale, 'VEU NARRADORA', 'VOZ NARRADORA')}</small></div>{beat.src && <button className="audio-button" onClick={() => playAudio(beat.src!)} aria-label={`${playing ? t(locale, 'Pausa', 'Pausar') : t(locale, 'Reproduir', 'Reproducir')} ${label}`} aria-pressed={playing}>{playing ? 'Ⅱ' : '▶'}</button>}</div>
          <button className="dialogue-text-button" onClick={() => setExpandedDialogue(expanded ? null : key)} aria-expanded={expanded}><span className="dialogue-text">{beat.paragraphs.join('\n\n')}</span><small>{expanded ? t(locale, 'Tanca el text', 'Cerrar texto') : t(locale, 'Llegeix el diàleg', 'Leer diálogo')} <span>{expanded ? '−' : '＋'}</span></small></button>
        </article>;
      })}</div>
      {audioError && <p className="audio-error" role="alert">{audioError}</p>}
      <div className="player-prompt"><span className="prompt-mark">?</span><div><b>{t(locale, 'LA SITUACIÓ', 'LA SITUACIÓN')}</b><p>{scene.aiContext[locale]}</p></div></div>

      {proposalActionId ? <div className="matched-confirm" aria-live="polite">
        <div>
          <span className="match-kicker">{t(locale, 'HO HEM ENTÈS AIXÍ', 'LO HEMOS ENTENDIDO ASÍ')}</span>
          <strong>{actionOf(proposalActionId).label[locale]}</strong>
          <small>{actionOf(proposalActionId).observation[locale]}</small>
          <small><b>{verdictLabels[actionOf(proposalActionId).verdict]}</b></small>
          {proposalReason !== null && <small>{t(locale, 'Per què (explicació de Gemini)', 'Por qué (explicación de Gemini)')}: {proposalReason}</small>}
        </div>
        <button className="button button-primary" onClick={() => confirmProposal(proposalActionId)}>{t(locale, 'Confirmar decisió', 'Confirmar decisión')} <span>→</span></button>
        <button className="text-button" onClick={writeSomethingElse}>{t(locale, 'Escriure una altra cosa', 'Escribir otra cosa')}</button>
      </div> : <form className="story-response" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="proposal">{t(locale, 'Escriu la teva proposta', 'Escribe tu propuesta')}</label>
        <textarea id="proposal" ref={textareaRef} value={text} onChange={(event) => setText(event.target.value)} maxLength={280} placeholder={t(locale, 'Amb les teves paraules, què proposaries?', 'Con tus palabras, ¿qué propondrías?')} disabled={sending} aria-describedby="proposal-meta proposal-status" />
        <div className="response-actions"><span id="proposal-meta">{text.length} / 280</span><button type="button" className="response-clear" onClick={() => { setText(''); setMessage(null); }} disabled={!text || sending}>{t(locale, 'Esborra', 'Borrar')}</button>{sending && <button type="button" className="response-clear" onClick={cancelRequest}>{t(locale, 'Cancel·la', 'Cancelar')}</button>}<button type="submit" className="button button-primary response-send" disabled={sending || retrySeconds > 0}>{sending ? <><span className="spinner" /> {t(locale, 'Interpretant…', 'Interpretando…')}</> : <>{failure ? t(locale, 'Torna-ho a provar', 'Vuelve a intentarlo') : t(locale, 'Enviar proposta', 'Enviar propuesta')} <span>↑</span></>}</button></div>
        {retrySeconds > 0 && <p className="form-notice" role="status">{t(locale, `Espera ${retrySeconds} s abans de tornar-ho a provar.`, `Espera ${retrySeconds} s antes de volver a intentarlo.`)}</p>}
      </form>}
      {status && <p id="proposal-status" className={failure ? 'form-error' : 'form-notice'} role={failure ? 'alert' : 'status'}>{status}</p>}
      <p className="story-privacy">{t(locale, 'Gemini interpreta la proposta; no s’aplica fins que la confirmes. El text no es desa a la partida.', 'Gemini interpreta la propuesta; no se aplica hasta que la confirmas. El texto no se guarda en la partida.')}</p>
    </section>
    <audio ref={audioRef} className="sr-only" onEnded={onClipEnded} />
    <span className="sr-only" aria-live="polite">{sending ? t(locale, 'Enviant la proposta al servei d’interpretació.', 'Enviando la propuesta al servicio de interpretación.') : ''}</span>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
