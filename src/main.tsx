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
  findSituation,
  situationCharacters,
  situationScenes,
  type Catalog,
  type Locale,
} from './content/catalog.ts';
import { buildSceneBeats, type ScriptBeat } from './content/scene-audio.ts';
import {
  applyDecision,
  availableActions,
  blockingDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  nextScene,
  selectEnding,
} from './engine/turn.ts';
import { readSession, writeSession, type Outcome, type SavedSession } from './engine/session.ts';
import { verdictLabels } from './provisional-text.ts';
import {
  isDictationSupported,
  mergeDictation,
  speechLang,
  startDictation,
  type DictationError,
} from './ui/dictation.ts';
import { interpretationHttpFailure, type InterpretationFailure } from './ui/interpretation-failure.ts';
import { interpretationStage, LENIENT_AFTER, OPTIONS_AFTER } from './ui/interpretation-retry.ts';
import { artFor, cast, castMember, lookFor } from './ui/presentation.ts';
import { dictationErrorText, interfaceMessages } from './ui/i18n.ts';
import { NarrationControls } from './ui/NarrationControls.tsx';
import { narrationMessages } from './ui/narration-messages.ts';
import { useNarration } from './ui/narration.ts';
import { AccessibleDialog } from './ui/accessibility/AccessibleDialog.tsx';
import { AccessibilityProvider, DocumentPresentation, useAccessibility } from './ui/accessibility/AccessibilityProvider.tsx';
import { AccessibilityControls, AccessibilitySettings } from './ui/accessibility/AccessibilitySettings.tsx';
import { GuidedParagraph, ReadingGuide } from './ui/accessibility/ReadingGuide.tsx';
import { StoryHistory } from './ui/accessibility/StoryHistory.tsx';
import {
  announce,
  assertiveAnnouncerId,
  politeAnnouncerId,
} from './ui/accessibility/announcer.ts';
import './styles.css';
import './accessibility.css';
import './ui/narration.css';
import './ui/accessibility/support.css';

// Pantalla del jugador: text lliure → interpretació (Gemini) → confirmació → efectes.
// Només applyDecision confirma. Una resposta de Gemini mai consumeix el torn per si sola i
// es descarta si arriba després d'una nova partida o d'una altra petició.
// El contingut ve de content/*.csv via /api/catalog. Cada partida conserva el catàleg amb què
// va començar; «Nova partida» en demana la versió actual.
// Totes les rèpliques de l'escena són visibles alhora (reading: null); cada targeta té el seu clip.

type GameSnapshot = { catalog: Catalog; session: SavedSession; outcome: Outcome | null };
type GameRun = { initial: GameSnapshot; controller: AbortController };
type Screen = 'welcome' | 'characters' | 'situations' | 'game';
type ProposalNotice = 'emptyProposal' | 'clarify' | 'lenientNotice' | 'optionsIntro' | 'cancelled' | 'engineRejected';

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);
const localStorage = () => window.localStorage;
const dictationSupported = isDictationSupported();
const PROPOSAL_MAX = 280;

function SkipLink({ label }: { label: string }) {
  return <a className="skip-link" href="#main-content" onClick={(event) => {
    const main = document.getElementById('main-content');
    if (!main) return;
    event.preventDefault();
    main.focus();
    main.scrollIntoView();
  }}>{label}</a>;
}

// Render the first “Lluna” in Carme’s localized intro as the cursor activation control.
// Its activation lasts for the current page load and follows the artwork preference.
function renderCharacterIntro(intro: string, characterId: string, cursorActive: boolean, activateCursor?: () => void) {
  if (characterId !== 'carme' || !activateCursor) return intro;

  const match = /(?<![\p{L}\p{M}\p{N}_])Lluna(?![\p{L}\p{M}\p{N}_])/u.exec(intro);
  if (!match) return intro;

  const [name] = match;
  return <>
    {intro.slice(0, match.index)}
    <button
      type="button"
      className="lluna-cursor-button"
      aria-pressed={cursorActive}
      aria-disabled={cursorActive || undefined}
      onClick={cursorActive ? undefined : activateCursor}
    >{name}</button>
    {intro.slice(match.index + name.length)}
  </>;
}

type DictationSession = { controller: AbortController; started: boolean; stop?: () => void };

async function fetchCatalog(signal: AbortSignal): Promise<Catalog> {
  const response = await fetch('/api/catalog', { signal });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  return catalogSchema.parse(await response.json());
}

function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [locale, setLocale] = useState<Locale>('ca');
  const [run, setRun] = useState<GameRun | null>(null);
  const [available, setAvailable] = useState<GameSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<'catalog' | 'replacement' | null>(null);
  const [incompatible, setIncompatible] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [activeCharacter, setActiveCharacter] = useState<string | null>(null);
  const [expandedCharacter, setExpandedCharacter] = useState<string | null>(null);
  const [llunaCursor, setLlunaCursor] = useState(false);
  const [menu, setMenu] = useState<Catalog | null>(null);
  const [replacement, setReplacement] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const activeRun = useRef<AbortController | null>(null);
  const catalogRequest = useRef<AbortController | null>(null);
  const catalogRetryRef = useRef<HTMLButtonElement>(null);
  const situationsHeadingRef = useRef<HTMLHeadingElement>(null);
  const dialogCloseRef = useRef<HTMLButtonElement>(null);
  const characterOpenerRef = useRef<HTMLButtonElement>(null);
  const replacementKeepRef = useRef<HTMLButtonElement>(null);
  const replacementOpenerRef = useRef<HTMLButtonElement>(null);
  const historyOpenerRef = useRef<HTMLButtonElement>(null);
  const previousScreen = useRef<Screen>('welcome');
  const copy = interfaceMessages[locale];
  const loadMessage = loading || loadError === null ? null
    : loadError === 'replacement' ? copy.replacement.loadError : copy.welcome.loadError;

  function persist(snapshot: GameSnapshot) {
    setAvailable(snapshot);
    setStorageUnavailable(!writeSession(snapshot.session, localStorage));
  }

  function launch(initial: GameSnapshot) {
    activeRun.current?.abort();
    const controller = new AbortController();
    activeRun.current = controller;
    setRun({ initial, controller });
    setLocale(initial.session.save.locale);
    setLoadError(null);
    setScreen('game');
  }

  // Amb situationId comença una partida nova d'aquella situació amb el catàleg vigent.
  async function loadCatalog(situationId?: string) {
    const startFresh = situationId !== undefined;
    if (catalogRequest.current) return;
    const request = new AbortController();
    catalogRequest.current = request;
    setLoading(true);
    try {
      const catalog = await fetchCatalog(request.signal);
      if (request.signal.aborted) return;
      setLoadError(null);
      setMenu(catalog);
      if (startFresh) {
        if (!findSituation(catalog, situationId)) throw new Error('Selected situation is unavailable');
        const save = newGame(catalog, crypto.randomUUID(), locale, situationId);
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
          setLocale(result.session.save.locale);
        }
        if (document.activeElement === catalogRetryRef.current) {
          situationsHeadingRef.current?.focus();
        }
      }
    } catch {
      if (!request.signal.aborted) setLoadError(startFresh && available ? 'replacement' : 'catalog');
    } finally {
      if (catalogRequest.current === request) {
        catalogRequest.current = null;
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadCatalog();
    return () => {
      catalogRequest.current?.abort();
      catalogRequest.current = null;
      activeRun.current?.abort();
    };
  }, []);

  useEffect(() => {
    const changed = previousScreen.current !== screen;
    previousScreen.current = screen;
    if (!changed || screen === 'game') return;
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('dialog:modal')) document.querySelector<HTMLElement>('#main-content h1')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [screen]);

  useEffect(() => {
    if (loadMessage) announce(loadMessage, 'assertive');
  }, [loadMessage]);

  useEffect(() => {
    if (storageUnavailable) announce(copy.storage, 'assertive');
  }, [storageUnavailable, copy]);

  function resumeGame() {
    if (!available || catalogRequest.current) return;
    setLoadError(null);
    setLocale(available.session.save.locale);
    if (run && !run.controller.signal.aborted) setScreen('game');
    else launch(available);
  }

  // El logotip torna a l'inici, conserva el desament i atura les operacions de la partida activa.
  function goHome() {
    if (screen === 'situations' && menu) catalogRequest.current?.abort();
    activeRun.current?.abort();
    activeRun.current = null;
    setRun(null);
    if (loadError === 'replacement') setLoadError(null);
    setScreen('welcome');
  }

  function startNew(situationId: string, opener: HTMLButtonElement) {
    if (available && available.session.save.phase !== 'ended') {
      replacementOpenerRef.current = opener;
      setReplacement(situationId);
    } else {
      void loadCatalog(situationId);
    }
  }

  function replaceGame() {
    if (replacement === null) return;
    setReplacement(null);
    void loadCatalog(replacement);
  }

  const dismissReplacement = () => setReplacement(null);

  // Conservar reprèn el desament vigent. La X, Esc i el fons només descarten la confirmació.
  function keepGame() {
    dismissReplacement();
    resumeGame();
  }

  function openCharacter(id: string, opener: HTMLButtonElement) {
    characterOpenerRef.current = opener;
    setActiveCharacter(id);
  }

  const chooseSituation = () => {
    setActiveCharacter(null);
    setScreen('situations');
    if (!menu) void loadCatalog();
  };
  const historyControl = screen === 'game' && available ? <button
    ref={historyOpenerRef}
    className="button button-secondary"
    type="button"
    aria-haspopup="dialog"
    onClick={() => setHistoryOpen(true)}
  >{copy.history.title}</button> : undefined;
  const character = castMember(activeCharacter ?? '');
  // Mentre es carrega el catàleg, la galeria pren els noms visibles de les fitxes.
  const gallery = menu?.characters ?? cast.map(({ id, name, need }) => ({ id, name, need }));
  const characterAvatar = character && lookFor(character.id, 0).avatar;
  const characterList = screen === 'game' ? run?.initial.catalog.characters : gallery;
  const { preferences } = useAccessibility();
  // Omet les imatges amagades abans que el navegador en pugui demanar els fitxers.
  const showArtwork = !preferences.readerMode && preferences.decorativeImages === 'shown';
  let title: string = copy.titles.welcome;
  if (screen === 'characters') title = copy.titles.characters;
  if (screen === 'situations') title = copy.titles.situations;
  if (screen === 'game' && available) {
    const save = available.session.save;
    const scene = findScene(available.catalog, save.sceneId);
    title = save.phase === 'ended'
      ? copy.titles.ending
      : save.phase === 'consequences'
        ? copy.titles.consequences
        : scene?.title[locale] ?? copy.common.brand;
  }

  return <div className={`app-shell${showArtwork && llunaCursor ? ' lluna-cursor-active' : ''}`}>
    <DocumentPresentation locale={locale} title={`${title} · ${copy.common.brand}`} />
    {screen !== 'game' && <SkipLink label={copy.common.skip} />}
    {screen !== 'game' && <Topbar locale={locale} onLocaleChange={setLocale} onGoHome={goHome} />}

    {screen === 'welcome' && <main id="main-content" className="welcome-page" tabIndex={-1}>
      <section className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> {copy.welcome.eyebrow}</p>
        <h1 tabIndex={-1}>{copy.welcome.titleFirst}<br /><em>{copy.welcome.titleSecond}</em></h1>
        <p className="hero-lead">{copy.welcome.heroLead(menu?.situations.length ?? null)}</p>
        <div className="hero-actions">
          <button className="button button-primary" disabled={loading} onClick={chooseSituation}>{loading ? copy.common.loading : copy.common.startStory} <span>→</span></button>
          {available && <button className="button button-secondary" disabled={loading} onClick={resumeGame}>{copy.welcome.continue}</button>}
        </div>
        {incompatible && <p className="form-error">{copy.welcome.incompatible}</p>}
        {loadMessage && <p className="form-error">{loadMessage}</p>}
        <button className="cast-link" onClick={() => setScreen('characters')}><span className="cast-icon" aria-hidden="true">✳</span> {copy.welcome.meetCast} <span aria-hidden="true">↗</span></button>
        <div className="hero-note"><span className="note-line" /> {copy.welcome.note}</div>
      </section>
      <section className="hero-art" aria-label={copy.welcome.artLabel}>
        {showArtwork && <img src={artFor('placa').image} alt={copy.welcome.artAlt} />}
        <div className="art-stamp"><span>{copy.welcome.artPlace}</span><strong>Sant Joan</strong><span>LLEIDA · 41°37′ N</span></div>
        <div className="art-caption"><span className="caption-number" aria-hidden="true">01</span><span><b>{copy.welcome.artCaption}</b><small>{copy.welcome.artDescription}</small></span></div>
        <span className="art-sparkle sparkle-one" aria-hidden="true">✳</span><span className="art-sparkle sparkle-two" aria-hidden="true">✳</span>
      </section>
    </main>}

    {screen === 'characters' && <main id="main-content" className="subpage character-page" tabIndex={-1}>
      <div className="subpage-heading"><button className="back-link" onClick={() => setScreen('welcome')}>{copy.common.back}</button><p className="eyebrow">{copy.characters.eyebrow}</p><h1 tabIndex={-1}>{copy.characters.titleFirst} <em>{copy.characters.titleSecond}</em></h1><p className="subhead">{copy.characters.intro}</p></div>
      <div className="character-grid">{gallery.map(({ id, name, need }, index) => {
        const details = castMember(id);
        const { color, portrait } = lookFor(id, index);
        const expanded = expandedCharacter === id;
        const detailsId = `character-details-${id}`;
        return <article key={id} className={`character-card ${color} ${expanded ? 'selected' : ''}`}>
          {showArtwork && portrait && <div className="character-art"><img src={portrait} alt="" loading="lazy" /></div>}
          <div className="character-body">
            {details && <span className="character-role">{details.role[locale]}</span>}
            <h2>{name}</h2><p>{details?.intro[locale] ?? need[locale]}</p>
            {details && <>
              <div id={detailsId} className="character-detail" hidden={!expanded}><div><small>{copy.characters.important}</small><p>{details.need[locale]}</p></div><div><small>{copy.characters.expectation}</small><p>{details.hope[locale]}</p></div><blockquote>“{details.quote[locale]}”</blockquote></div>
              <div className="character-actions">
                <button className="card-more card-expand-button" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedCharacter(expanded ? null : id)}>{expanded ? copy.characters.collapse : copy.characters.expand} <span className="sr-only">· {name}</span><span aria-hidden="true">{expanded ? '−' : '↗'}</span></button>
                <button type="button" className="text-button character-dialog-button" aria-haspopup="dialog" onClick={(event) => openCharacter(id, event.currentTarget)}>{copy.characters.openDialog(name)}</button>
              </div>
            </>}
          </div>
        </article>;
      })}</div>
      <div className="character-footer"><span>✳</span> {copy.characters.footer}</div>
      <button className="button button-primary" disabled={loading} onClick={chooseSituation}>{copy.characters.start} <span>→</span></button>
    </main>}

    {screen === 'situations' && <main id="main-content" className="subpage situation-page" tabIndex={-1}>
      <div className="subpage-heading"><button className="back-link" disabled={loading} onClick={run ? resumeGame : () => setScreen('welcome')}>{run ? copy.replacement.back : copy.common.back}</button><p className="eyebrow">{copy.situations.eyebrow}</p><h1 ref={situationsHeadingRef} tabIndex={-1}>{copy.situations.titleFirst} <em>{copy.situations.titleSecond}</em></h1><p className="subhead">{copy.situations.intro}</p></div>
      {loadMessage && <p className="form-error">{loadMessage}</p>}
      {loading && <p>{copy.common.loading}</p>}
      {!menu && loadError === 'catalog' && <button
        ref={catalogRetryRef}
        className="button button-primary"
        type="button"
        aria-disabled={loading}
        onClick={() => {
          if (loading) return;
          announce(copy.common.loading);
          void loadCatalog();
        }}
      >{copy.situations.retry}</button>}
      {menu && <div className="character-grid situation-grid">{menu.situations.map((situation, index) => {
        const scenes = situationScenes(menu, situation.id);
        const days = new Set(scenes.map((scene) => scene.day)).size;
        return <article key={situation.id} className={`character-card situation-card ${lookFor(situation.id, index).color}`}>
          <div className="character-body"><span className="character-role">{String(index + 1).padStart(2, '0')} · {situation.place[locale]}</span><h2>{situation.title[locale]}</h2><p>{situation.description[locale]}</p>
            <p className="situation-cast">{copy.situations.details(situationCharacters(menu, situation.id).map((person) => person.name).join(' · '), days, scenes.length)}</p>
            <button className="card-more situation-start" disabled={loading} aria-haspopup={available && available.session.save.phase !== 'ended' ? 'dialog' : undefined} onClick={(event) => startNew(situation.id, event.currentTarget)}>{copy.situations.start} <span className="sr-only">· {situation.title[locale]}</span><span aria-hidden="true">→</span></button></div>
        </article>;
      })}</div>}
    </main>}

    {/* Tanca el diàleg abans que el joc reprès mogui el focus al títol. */}
    <AccessibleDialog
      open={replacement !== null}
      labelledBy="replacement-title"
      describedBy="replacement-explanation"
      onDismiss={dismissReplacement}
      className="story-support-dialog"
      initialFocusRef={replacementKeepRef}
      openerRef={replacementOpenerRef}
    >
      <div className="story-support-heading">
        <h2 id="replacement-title">{copy.replacement.title}</h2>
        <button className="modal-close" type="button" onClick={dismissReplacement} aria-label={copy.common.close}><span aria-hidden="true">×</span></button>
      </div>
      <p id="replacement-explanation">{copy.replacement.explanation}</p>
      <div className="story-support-actions">
        <button ref={replacementKeepRef} className="button button-secondary" onClick={keepGame}>{copy.replacement.cancel}</button>
        <button className="button button-primary" onClick={replaceGame}>{copy.replacement.confirm}</button>
      </div>
    </AccessibleDialog>

    {run && <div hidden={screen !== 'game'}><Game
      key={run.initial.session.save.runId}
      run={run}
      visible={screen === 'game'}
      showArtwork={showArtwork && screen === 'game'}
      historyOpen={historyOpen}
      characterProfileOpen={Boolean(character)}
      onGoHome={goHome}
      onNewGame={chooseSituation}
      onShowCharacters={() => setScreen('characters')}
      onOpenCharacter={openCharacter}
      onLocaleChange={setLocale}
      onSessionChange={(session, outcome) => {
        if (!run.controller.signal.aborted) persist({ catalog: run.initial.catalog, session, outcome });
      }}
    /></div>}

    <AccessibilitySettings locale={locale} history={historyControl} />
    {available && <StoryHistory
      open={historyOpen}
      onDismiss={() => setHistoryOpen(false)}
      openerRef={historyOpenerRef}
      catalog={available.catalog}
      locale={locale}
      decisions={available.session.save.decisions}
    />}

    {/* Un toc al fons tanca la fitxa i retorna el focus al botó d’obertura. */}
    <AccessibleDialog
      open={Boolean(character)}
      labelledBy="character-dialog-title"
      onDismiss={() => setActiveCharacter(null)}
      className="character-modal"
      initialFocusRef={dialogCloseRef}
      openerRef={characterOpenerRef}
    >
      {character && <>
        <button ref={dialogCloseRef} className="modal-close" onClick={() => setActiveCharacter(null)} aria-label={copy.common.close}><span aria-hidden="true">×</span></button>
        {showArtwork && characterAvatar && <img src={characterAvatar} alt="" />}
        <p className="eyebrow">{character.role[locale]}</p>
        <h2 id="character-dialog-title">{characterList?.find((person) => person.id === character.id)?.name ?? character.name}</h2>
        <p>{renderCharacterIntro(character.intro[locale], character.id, llunaCursor, showArtwork ? () => setLlunaCursor(true) : undefined)}</p>
        <div><small>{copy.characters.important}</small><p>{character.need[locale]}</p></div>
        <div><small>{copy.characters.expectation}</small><p>{character.hope[locale]}</p></div>
        <blockquote>“{character.quote[locale]}”</blockquote>
        {screen === 'characters' && <button className="button button-primary" onClick={chooseSituation}>{copy.common.startStory} <span>→</span></button>}
      </>}
    </AccessibleDialog>
    {storageUnavailable && <div className="storage-toast">{copy.storage}</div>}
    <div id={politeAnnouncerId} className="sr-only" role="status" aria-atomic="true" />
    <div id={assertiveAnnouncerId} className="sr-only" role="alert" aria-atomic="true" />
  </div>;
}

function Topbar({
  locale,
  onLocaleChange,
  onGoHome,
  onNewGame,
  location,
}: {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onGoHome: () => void;
  onNewGame?: () => void;
  location?: string;
}) {
  const copy = interfaceMessages[locale];
  return <header className="topbar">
    <button className="brand" type="button" onClick={onGoHome}>
      <span className="brand-mark" aria-hidden="true" /><span>{copy.common.brandName} <i>{copy.common.brandSuffix}</i></span>
      <span className="sr-only"> · {copy.common.goHome}</span>
    </button>
    <div className="topbar-right">
      {location && <span className="header-location"><span className="pin" aria-hidden="true">⌖</span> {location}</span>}
      <LanguageSwitch locale={locale} onChange={onLocaleChange} />
      <AccessibilityControls locale={locale} />
      {onNewGame && <button className="text-button" onClick={onNewGame}>{copy.common.newGame} <span aria-hidden="true">↺</span></button>}
    </div>
  </header>;
}

function LanguageSwitch({
  locale,
  onChange,
  story = false,
  disabled = false,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
  story?: boolean;
  disabled?: boolean;
}) {
  const copy = interfaceMessages[locale];
  return <div className={`language-switch${story ? '' : ' language-switch-topbar'}`} role="group" aria-label={story ? copy.common.storyLanguage : copy.common.language}>
    <span>{story ? copy.common.languageLabel : copy.common.interfaceLanguageLabel}</span>
    <button className={locale === 'ca' ? 'active' : ''} aria-pressed={locale === 'ca'} disabled={disabled} onClick={() => onChange('ca')}>CA</button>
    <button className={locale === 'es' ? 'active' : ''} aria-pressed={locale === 'es'} disabled={disabled} onClick={() => onChange('es')}>ES</button>
  </div>;
}

// onOpenCharacter rep l’ID de la fitxa i el botó del diàleg per restaurar-hi el focus quan es tanqui.
function Game({
  run,
  visible,
  showArtwork,
  historyOpen,
  characterProfileOpen,
  onGoHome,
  onNewGame,
  onShowCharacters,
  onOpenCharacter,
  onLocaleChange,
  onSessionChange,
}: {
  run: GameRun;
  visible: boolean;
  showArtwork: boolean;
  historyOpen: boolean;
  // Reflects the native profile dialog so pending proposal focus can retry after dismissal.
  characterProfileOpen: boolean;
  onGoHome: () => void;
  onNewGame: () => void;
  onShowCharacters: () => void;
  onOpenCharacter: (id: string, opener: HTMLButtonElement) => void;
  onLocaleChange: (locale: Locale) => void;
  onSessionChange: (session: SavedSession, outcome: Outcome | null) => void;
}) {
  const { initial, controller: runController } = run;
  const { catalog } = initial;
  const runSignal = runController.signal;
  const [session, setSession] = useState<SavedSession>({ ...initial.session, reading: null });
  const sessionRef = useRef(session);
  const { save, proposalActionId } = session;
  const proposalSource = session.proposalSource ?? 'gemini';
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<ProposalNotice | null>(null);
  const [failure, setFailure] = useState<InterpretationFailure | null>(null);
  const [now, setNow] = useState(Date.now);
  const [proposalReason, setProposalReason] = useState<{ text: string; locale: Locale } | null>(null);
  // Els aclariments i les coincidències bloquejades sumen intents només a l’escena actual.
  const [clarifyStreak, setClarifyStreak] = useState(0);
  const [helpRequested, setHelpRequested] = useState(false);
  const [outcome, setOutcome] = useState(initial.outcome);
  const [expandedDialogue, setExpandedDialogue] = useState<string | null>(null);
  const [dictationState, setDictationState] = useState<'starting' | 'listening' | 'stopping' | null>(null);
  const [dictationNotice, setDictationNotice] = useState<'listening' | 'stopped' | null>(null);
  const [dictationError, setDictationError] = useState<DictationError | null>(null);
  const dictationSession = useRef<DictationSession | null>(null);
  const latestRequest = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionsRef = useRef<HTMLElement>(null);
  const optionsHeadingRef = useRef<HTMLHeadingElement>(null);
  const proposalHeadingRef = useRef<HTMLHeadingElement>(null);
  const proposalFocusPending = useRef(false);
  const announcedRetryRef = useRef<number | undefined>(undefined);

  const { locale } = save;
  const copy = interfaceMessages[locale];
  const narrationCopy = narrationMessages[locale];
  const { preferences, settingsOpen } = useAccessibility();
  const scene = findScene(catalog, save.sceneId)!;
  const situation = findSituation(catalog, scene.situationId)!;
  const scenes = situationScenes(catalog, situation.id);
  const scenePosition = scenes.findIndex((candidate) => candidate.id === scene.id) + 1;
  const people = useMemo(() => situationCharacters(catalog, situation.id), [catalog, situation.id]);
  const look = (id: string) => lookFor(id, people.findIndex((person) => person.id === id));
  const art = artFor(situation.id, scene.id);
  const actionOf = (id: ActionId) => findAction(catalog, id)!;
  const characterName = (id: string) => catalog.characters.find((c) => c.id === id)?.name ?? id;
  const world = deriveWorld(catalog, save.decisions);
  const memory = findSceneMemory(catalog, scene.id, world.facts);
  const beats = useMemo(
    () => buildSceneBeats(scene.id, locale, scene.script[locale], memory, scene.audio),
    [scene.id, locale, scene.script, memory, scene.audio],
  );
  const originalBeats = useMemo(
    () => memory && scene.audio ? buildSceneBeats(scene.id, locale, scene.script[locale], undefined, scene.audio) : undefined,
    [scene.id, locale, scene.script, memory, scene.audio],
  );
  const consequences = useMemo(() => {
    if (save.phase !== 'consequences' || !outcome) return null;
    const action = findAction(catalog, outcome.event.actionId)!;
    const actionLabel = action.label[locale];
    const observation = action.observation[locale];
    const recordingUrl = `/narrator/consequences/${locale}/${action.id}.mp3`;
    const { fact, deltas } = outcome.effects;
    const remembered = fact ? `${copy.consequences.remembered}: ${factLabel(catalog, fact, locale)}` : null;
    const reactions = people.map((person) => {
      const delta = deltas[person.id] ?? 0;
      const changeText = delta > 0 ? copy.consequences.increase
        : delta < 0 ? copy.consequences.decrease : copy.consequences.unchanged;
      return { person, delta, changeText, need: person.need[locale] };
    });
    const remainingParagraphs = [
      ...(remembered ? [[remembered]] : []),
      ...reactions.map(({ person, changeText, need }) => [`${person.name}. ${changeText}.`, need]),
    ];
    const speechBeats: ScriptBeat[] = [
      { speaker: 'narrator', paragraphs: [actionLabel], src: null },
      { speaker: 'narrator', paragraphs: [observation], src: recordingUrl },
      ...remainingParagraphs.map((paragraphs) => ({ speaker: 'narrator', paragraphs, src: null })),
    ];
    return { actionLabel, observation, remembered, reactions, speechBeats, recordingUrl };
  }, [save.phase, outcome, catalog, locale, copy.consequences, people]);
  const recordingUrl = consequences?.recordingUrl;
  const recordingRequest = useMemo(() => visible && recordingUrl ? { url: recordingUrl, sceneId: save.sceneId } : null,
    [visible, recordingUrl, save.sceneId]);
  const [availableRecording, setAvailableRecording] = useState<typeof recordingRequest>(null);
  // Ofereix el clip de l’acció i l’idioma actius quan HEAD confirma que és un MP3 servit.
  // Una resposta pendent, absent o obsoleta conserva només la narració sintètica.
  // La neteja i la cancel·lació de la partida han d’invalidar respostes pendents.
  useEffect(() => {
    if (!recordingRequest || runSignal.aborted) return;
    const controller = new AbortController();
    void fetch(recordingRequest.url, { method: 'HEAD', signal: controller.signal }).then((response) => {
      const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      const length = response.headers.get('content-length');
      if (!controller.signal.aborted && !runSignal.aborted && response.ok && type === 'audio/mpeg' && (length === null || Number(length) > 0)) {
        setAvailableRecording(recordingRequest);
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [recordingRequest, runSignal]);
  const playback = useNarration({
    beats: consequences?.speechBeats ?? beats, originalBeats: consequences ? undefined : originalBeats,
    locale, rate: preferences.narrationRate, voiceURI: preferences.narrationVoiceURI,
    settingsOpen, scenePhase: visible ? save.phase : 'hidden', signal: runSignal,
  });
  const hasAudio = beats.some((beat) => beat.src !== null);
  const retryAt = failure?.retryAt;
  const retrySeconds = retryAt === undefined ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000));
  const upcoming = nextScene(catalog, scene.id);
  const ending = save.phase === 'ended' ? selectEnding(catalog, world.facts, situation.id) : null;
  const blockedBy = proposalActionId ? blockingDecision(catalog, save.decisions, proposalActionId) : undefined;
  const blockedReason = blockedBy === undefined ? undefined
    : blockedBy === proposalActionId ? copy.matched.repeated
    : copy.matched.blocked(actionOf(blockedBy).label[locale]);
  const moment = `${copy.common.day} ${scene.day}${scene.time ? ` · ${copy.time[scene.time]}` : ''}`;
  const { showOptions } = interpretationStage(clarifyStreak);
  const optionIds = availableActions(catalog, save, locale);
  const optionsVisible = !proposalActionId && optionIds.length > 0 && (helpRequested || showOptions);
  const fromOptions = proposalSource === 'options';
  const approxInterpretation = proposalSource === 'gemini-lenient';

  useEffect(() => {
    const abort = () => {
      controllerRef.current?.abort();
      cancelDictation(false);
    };
    runSignal.addEventListener('abort', abort);
    return () => {
      runSignal.removeEventListener('abort', abort);
      abort();
    };
  }, [runSignal]);

  // El comptador i l’ajuda pertanyen a l’escena, independentment de l’idioma.
  useEffect(() => {
    setClarifyStreak(0);
    setHelpRequested(false);
  }, [save.sceneId, save.phase, save.runId]);

  useEffect(() => {
    if (helpRequested) focusSceneOptions();
  }, [helpRequested]);

  useEffect(() => {
    cancelDictation(false);
    setDictationNotice(null);
    setDictationError(null);
    setExpandedDialogue(null);
  }, [visible, save.sceneId, locale, save.phase]);

  useEffect(() => {
    if (settingsOpen) cancelDictation();
  }, [settingsOpen]);

  useEffect(() => {
    if (!visible) {
      proposalFocusPending.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (save.phase === 'ended') announce(copy.announcements.ending);
    else if (save.phase === 'consequences') announce(copy.announcements.consequences);
    else announce(copy.announcements.scene(copy.story.progress(scenePosition, scenes.length)));
  }, [visible, save.sceneId, save.phase]);

  useEffect(() => {
    proposalFocusPending.current = Boolean(proposalActionId && visible);
  }, [proposalActionId]);

  useEffect(() => {
    if (!visible || historyOpen || settingsOpen || characterProfileOpen || !proposalFocusPending.current) return;
    // Let native dialogs restore their opener before moving to a proposal that arrived while open.
    const frame = requestAnimationFrame(() => {
      if (document.querySelector('dialog:modal') || !proposalHeadingRef.current) return;
      proposalFocusPending.current = false;
      announce(blockedReason ?? copy.announcements.matched);
      proposalHeadingRef.current.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, historyOpen, settingsOpen, characterProfileOpen, proposalActionId, blockedReason, copy]);

  useEffect(() => {
    if (retryAt === undefined) {
      announcedRetryRef.current = undefined;
      return;
    }
    if (retrySeconds === 0 && announcedRetryRef.current !== retryAt) {
      announcedRetryRef.current = retryAt;
      announce(copy.announcements.retry);
    }
  }, [retryAt, retrySeconds]);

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

  function updateProposalText(value: string) {
    setText(value);
    setNotice(null);
  }

  // Descarta qualsevol resultat pendent: escena, idioma o partida nous, o proposta enviada.
  function cancelDictation(showNotice = true) {
    const current = dictationSession.current;
    if (!current) return;
    dictationSession.current = null;
    current.controller.abort();
    setDictationState(null);
    if (showNotice && current.started) setDictationNotice('stopped');
  }

  // Aturar des del botó deixa arribar el darrer resultat final del navegador.
  async function toggleDictation() {
    const current = dictationSession.current;
    if (current) {
      if (current.started && current.stop) {
        setDictationState('stopping');
        current.stop();
      } else {
        cancelDictation();
      }
      return;
    }
    playback.stop();
    const next: DictationSession = { controller: new AbortController(), started: false };
    dictationSession.current = next;
    const isCurrent = () => dictationSession.current === next && !runSignal.aborted;
    const base = text;
    setDictationError(null);
    setDictationNotice(null);
    setDictationState('starting');
    const onEnd = () => {
      if (!isCurrent()) return;
      dictationSession.current = null;
      setDictationState(null);
      if (next.started) setDictationNotice('stopped');
    };
    const stop = await startDictation(speechLang(locale), {
      onStart: () => {
        if (!isCurrent()) return;
        next.started = true;
        setDictationState('listening');
        setDictationNotice('listening');
      },
      onText: (final, interim) => {
        if (isCurrent()) updateProposalText(mergeDictation(base, `${final} ${interim}`, PROPOSAL_MAX));
      },
      onError: (error) => {
        if (isCurrent()) setDictationError(error);
      },
      onEnd,
    }, next.controller.signal);
    if (stop) next.stop = stop;
    else onEnd();
  }

  function setLocale(next: Locale) {
    const current = sessionRef.current;
    if (current.save.locale === next || controllerRef.current) return;
    commit({ ...current, save: { ...current.save, locale: next } }, outcome);
    onLocaleChange(next);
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
    const origin = (current.proposalSource ?? 'gemini') === 'options' ? 'preset' : 'gemini';
    const result = applyDecision(catalog, current.save, save.sceneId, actionId, origin);
    if (!result.ok) {
      setNotice('engineRejected');
      announce(copy.story.engineRejected, 'assertive');
      return;
    }
    playback.stop();
    commit(
      { save: result.save, reading: null, proposalActionId: null },
      { event: result.event, effects: result.effects },
    );
    setProposalReason(null);
    setClarifyStreak(0);
    setFailure(null);
    updateProposalText('');
  }

  function writeSomethingElse() {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || current.proposalActionId === null) return;
    commit({ save: current.save, reading: current.reading, proposalActionId: null });
    setProposalReason(null);
    setNotice(null);
    if (blockedReason && showOptions) announce(copy.story.optionsIntro);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function selectOption(actionId: ActionId) {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || save.phase !== 'decision'
      || current.proposalActionId !== null || controllerRef.current) return;
    cancelDictation();
    cancelInterpretation();
    commit({ ...current, proposalActionId: actionId, proposalSource: 'options' });
    setProposalReason(null);
    setNotice(null);
    setFailure(null);
  }

  // Quan s’activa Ajuda, mostra el panell complet si hi cap i posa el focus al títol.
  function focusSceneOptions() {
    const panel = optionsRef.current;
    if (!panel) return;
    optionsHeadingRef.current?.focus({ preventScroll: true });
    panel.scrollIntoView({
      block: panel.offsetHeight > document.documentElement.clientHeight ? 'start' : 'nearest',
      inline: 'nearest',
    });
  }

  function openSceneOptions() {
    if (helpRequested) focusSceneOptions();
    else setHelpRequested(true);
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

    cancelDictation();
    const trimmedText = text.trim();
    if (!trimmedText) {
      setNotice('emptyProposal');
      setFailure(null);
      announce(copy.story.emptyProposal, 'assertive');
      textareaRef.current?.focus();
      return;
    }

    const sequence = ++latestRequest.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    const mode = interpretationStage(clarifyStreak).mode;
    const request: InterpretRequest = {
      requestId: crypto.randomUUID(),
      sceneId: save.sceneId,
      locale,
      text: trimmedText,
      mode,
    };

    setSending(true);
    setNotice(null);
    setFailure(null);
    announce(copy.announcements.interpreting);
    textareaRef.current?.focus();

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
        // 429/503/504 no sumen ni reinicien el comptador d'aclariments.
        const receivedAt = Date.now();
        const nextFailure = interpretationHttpFailure(response, receivedAt);
        setNow(receivedAt);
        setFailure(nextFailure);
        announce(copy.story[nextFailure.messageKey], 'assertive');
        return;
      }

      try {
        const payload: unknown = await response.json();
        if (!isCurrent()) return;
        const interpretation = parseInterpretResponse(request, payload, catalog);
        if (interpretation.status === 'matched') {
          if (blockingDecision(catalog, save.decisions, interpretation.actionId) === undefined) {
            setClarifyStreak(0);
          } else {
            setClarifyStreak((streak) => streak + 1);
          }
          commit({
            ...sessionRef.current,
            proposalActionId: interpretation.actionId,
            proposalSource: mode === 'lenient' ? 'gemini-lenient' : 'gemini',
          });
          setProposalReason({ text: interpretation.reason, locale: request.locale });
        } else {
          const nextStreak = clarifyStreak + 1;
          setClarifyStreak(nextStreak);
          const nextNotice = nextStreak >= OPTIONS_AFTER ? 'optionsIntro'
            : nextStreak >= LENIENT_AFTER ? 'lenientNotice'
            : 'clarify';
          setNotice(nextNotice);
          announce(copy.story[nextNotice]);
        }
      } catch {
        if (isCurrent()) {
          setFailure({ messageKey: 'invalidResponse' });
          announce(copy.story.invalidResponse, 'assertive');
        }
      }
    } catch {
      if (isCurrent()) {
        setFailure({ messageKey: 'connectionError' });
        announce(copy.story.connectionError, 'assertive');
      }
    } finally {
      if (isCurrent()) {
        controllerRef.current = null;
        setSending(false);
      }
    }
  }

  function cancelRequest() {
    cancelInterpretation();
    setNotice('cancelled');
    announce(copy.story.cancelled);
    textareaRef.current?.focus();
  }

  if (consequences) {
    return <>
      <SkipLink label={copy.common.skip} />
      <Topbar locale={locale} onLocaleChange={setLocale} onGoHome={onGoHome} onNewGame={onNewGame} location={situation.place[locale]} />
      <main id={visible ? 'main-content' : undefined} className="consequence-page" tabIndex={-1} hidden={!visible}>
        <div className="consequence-heading">
          <span className="day-pill">{moment} · {copy.consequences.label}</span>
          <p className="eyebrow">{consequences.actionLabel}</p>
          <h1 ref={headingRef} tabIndex={-1}>{copy.consequences.titleFirst} <em>{copy.consequences.titleSecond}</em></h1>
          <p className="consequence-lead">{consequences.observation}</p>
          {consequences.remembered && <p className="simulation-note">{consequences.remembered}</p>}
          <div className="narration-tools">
            {recordingRequest && recordingRequest === availableRecording &&
              <NarrationControls locale={locale} mode="recorded" label={narrationCopy.observation} showLabel playback={playback} />}
            {playback.voiceAvailable && <NarrationControls locale={locale} mode="synthetic" label={copy.titles.consequences} showLabel playback={playback} />}
          </div>
          <p className="narration-note">{!playback.synthesisSupported ? narrationCopy.noSynthesis
            : playback.voiceAvailable ? narrationCopy.available : narrationCopy.noVoice}</p>
          <p className="narration-status" role="status">{playback.state && narrationCopy.status[playback.state.status]}</p>
          <p className="audio-error" role="alert">{playback.error === 'recorded' ? narrationCopy.recordingError
            : playback.error === 'synthetic' ? narrationCopy.synthesisError : ''}</p>
        </div>
        <section className="reaction-section"><div className="section-title"><p className="eyebrow">{copy.consequences.voices}</p><h2>{copy.consequences.reactions}</h2></div><div className="reaction-grid">{consequences.reactions.map(({ person, delta, changeText, need }) => {
          const { color, avatar, role } = look(person.id);
          return <article className={`reaction-card ${color}`} key={person.id}><div className="reaction-person">{showArtwork && avatar && <img src={avatar} alt="" />}<div><b>{person.name}</b><small>{role?.[locale] ?? ''}</small></div><span className={`effect ${delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}`}><span>{changeText}</span></span></div><p>{need}</p></article>;
        })}</div></section>
        <div className="consequence-next"><span className="next-note">{!upcoming ? copy.consequences.end : upcoming.day === scene.day ? copy.consequences.later : copy.consequences.tomorrow}</span><button className="button button-primary" onClick={continueGame}>{!upcoming ? copy.consequences.discoverEnding : upcoming.day === scene.day ? copy.consequences.continue : copy.consequences.seeTomorrow} <span>→</span></button></div>
        <div className="consequence-art">{showArtwork && <img src={art.image} alt="" />}<span className="art-caption"><span className="caption-number" aria-hidden="true">✳</span><span><b>{situation.place[locale]}</b><small>{copy.consequences.artCaption}</small></span></span></div>
        <audio ref={playback.audioRef} hidden preload="none" onEnded={playback.onAudioEnded} onError={playback.onAudioError} onTimeUpdate={playback.onAudioTimeUpdate} />
      </main>
    </>;
  }

  if (ending) {
    return <>
      <SkipLink label={copy.common.skip} />
      <Topbar locale={locale} onLocaleChange={setLocale} onGoHome={onGoHome} onNewGame={onNewGame} />
      <main id={visible ? 'main-content' : undefined} className="ending-page" tabIndex={-1} hidden={!visible}>
        <div className="ending-copy"><p className="eyebrow">{copy.ending.epilogue} · {situation.place[locale].toLocaleUpperCase()}</p><h1 ref={headingRef} tabIndex={-1}>{ending.title[locale]}</h1>{ending.text[locale] && <p>{ending.text[locale]}</p>}
          <div className="ending-recap"><span>{copy.ending.recap}</span>{people.map((person) => <div key={person.id}><b>{person.name} <small>{signed(world.satisfaction[person.id] ?? 0)}</small></b><small>{person.need[locale]}</small></div>)}</div>
          <p className="simulation-note">{copy.ending.facts}: {world.facts.map((fact) => factLabel(catalog, fact, locale)).join(' · ')}</p>
          <button className="button button-primary" onClick={onNewGame}>{copy.ending.playAgain} <span>↺</span></button>
          <button className="text-button" onClick={onShowCharacters}>{copy.ending.meetAgain}</button>
        </div>
        <div className="ending-art">{showArtwork && <img src={art.image} alt="" />}<span className="ending-seal">{copy.ending.sealFirst}<br />{copy.ending.sealSecond}</span></div>
      </main>
    </>;
  }

  return <>
    <SkipLink label={copy.common.skip} />
    <div className="story-stage">
      {showArtwork && <img className="story-backdrop" src={art.image} alt="" />}
      <div className="story-shade" />
      <header className="story-hud">
        <button className="story-brand" type="button" onClick={onGoHome}>
          <span className="brand-mark" aria-hidden="true" /><span>{copy.common.storyBrandName}<br /><i>{copy.common.storyBrandSuffix}</i></span>
          <span className="sr-only"> · {copy.common.goHome}</span>
        </button>
        <div className="story-progress"><span>{moment}</span><span className="story-position">{copy.story.progress(scenePosition, scenes.length)}</span><i aria-hidden="true" /><span>{situation.place[locale].toLocaleUpperCase()}</span></div>
        <div className="story-tools"><LanguageSwitch locale={locale} onChange={setLocale} story disabled={sending} /><AccessibilityControls locale={locale} /><button className="story-new-game" onClick={onNewGame} aria-label={copy.common.startNewGame}>↻ <span>{copy.common.newGame}</span></button></div>
      </header>
      <main id={visible ? 'main-content' : undefined} tabIndex={-1}>
        <div className="story-heading">
          <span className="story-kicker">{art.kicker?.[locale] ?? situation.title[locale].toLocaleUpperCase()}</span>
          <h1 ref={headingRef} tabIndex={-1}>{scene.title[locale]}</h1>
          {world.facts.length > 0 && <div className="story-memory"><span aria-hidden="true">✳</span><GuidedParagraph key={`${scene.id}-${locale}`}><b>{copy.story.remembered}</b>{world.facts.map((fact) => factLabel(catalog, fact, locale)).join(' · ')}</GuidedParagraph></div>}
        </div>
        <section className="dialogue-dock" aria-label={copy.story.dialoguesAndDecision}>
          <div className="dock-dialogues" role="region" aria-labelledby="dock-voices-heading" tabIndex={0}>
            <div className="dock-heading"><span className="dock-index" aria-hidden="true">{String(scene.day).padStart(2, '0')}</span><div><b id="dock-voices-heading">{copy.story.voices}</b><small>{hasAudio || playback.voiceAvailable ? copy.story.listenOrRead : copy.story.readFirst}</small></div></div>
            <div className="narration-tools">
              {hasAudio && <NarrationControls locale={locale} mode="recorded" label={narrationCopy.scene} playback={playback} />}
              {playback.voiceAvailable && <NarrationControls locale={locale} mode="synthetic" label={narrationCopy.scene} playback={playback} />}
            </div>
            <p className="narration-note">{!playback.synthesisSupported ? narrationCopy.noSynthesis : playback.voiceAvailable ? narrationCopy.available : narrationCopy.noVoice}</p>
            <p className="narration-status" role="status">{playback.state && (() => {
              const { mode, beat, status } = playback.state;
              const speaker = beats[beat]?.speaker;
              const name = !speaker || speaker === 'narrator' ? copy.story.narration : characterName(speaker);
              return `${narrationCopy.status[status]} · ${narrationCopy[mode]} · ${narrationCopy.beat(beat, name)}`;
            })()}</p>
            <p className="audio-error" role="alert">{playback.error === 'recorded' ? narrationCopy.recordingError : playback.error === 'synthetic' ? narrationCopy.synthesisError : ''}</p>
            <div className="dialogue-rail">{beats.map((beat, index) => {
              const speaker = beat.speaker === 'narrator' ? undefined : look(beat.speaker);
              const label = beat.speaker === 'narrator' ? copy.story.narration : characterName(beat.speaker);
              const key = `${beat.speaker}-${index}`;
              const dialogueId = `dialogue-${scene.id}-${key}`;
              const role = speaker ? (speaker.role?.[locale] ?? copy.story.neighborhood) : copy.story.narratorRole;
              const active = playback.state?.beat === index && playback.state.status !== 'ended';
              const expanded = expandedDialogue === key || active;
              const narration = playback.state;
              const highlightedParagraph = active && preferences.narrationHighlight
                && (narration?.status === 'playing' || narration?.status === 'paused') ? narration.paragraph : -1;
              const original = originalBeats?.[index];
              const transcript = original?.src && original.paragraphs.join('\n') !== beat.paragraphs.join('\n') ? original.paragraphs : undefined;
              const beatLabel = narrationCopy.beat(index, label);
              const highlightTranscript = Boolean(transcript && narration?.mode === 'recorded');
              const speakerHeading = <>
                {showArtwork && (speaker?.avatar
                  ? <img src={speaker.avatar} alt="" />
                  : <span className="narrator-mark" aria-hidden="true">{speaker ? label.charAt(0) : '✳'}</span>)}
                <span className="dialogue-speaker-label"><b>{label}</b><small>{speaker ? role.toLocaleUpperCase() : role}</small></span>
              </>;
              return <article className={`dialogue-card ${speaker?.color ?? 'narrator-card'} ${expanded ? 'dialogue-expanded' : ''}`} aria-current={active ? 'true' : undefined} key={key}>
                {speaker && castMember(beat.speaker)
                  ? <button
                    type="button"
                    className="dialogue-card-head dialogue-character-button"
                    aria-description={copy.characters.openDialog(label)}
                    aria-haspopup="dialog"
                    onClick={(event) => onOpenCharacter(beat.speaker, event.currentTarget)}
                  >{speakerHeading}</button>
                  : <div className="dialogue-card-head">{speakerHeading}</div>}
                <div id={dialogueId} className="dialogue-text">{transcript && <b>{narrationCopy.currentText}</b>}{beat.paragraphs.map((paragraph, paragraphIndex) => (
                  <GuidedParagraph key={`${scene.id}-${locale}-${paragraphIndex}`}
                    className={!highlightTranscript && highlightedParagraph === paragraphIndex ? 'narration-highlight' : undefined}>
                    {paragraph}
                  </GuidedParagraph>
                ))}</div>
                {beat.paragraphs.length > 1 && <button className="dialogue-toggle" onClick={() => { if (!active) setExpandedDialogue(expanded ? null : key); }} aria-expanded={expanded} aria-disabled={active || undefined} aria-controls={dialogueId}><small>{expanded ? copy.story.closeText : copy.story.readDialogue} <span aria-hidden="true">{expanded ? '−' : '＋'}</span></small></button>}
                {beat.src && <NarrationControls locale={locale} mode="recorded" label={beatLabel} target={index} playback={playback} />}
                {playback.voiceAvailable && <NarrationControls locale={locale} mode="synthetic" label={beatLabel} target={index} playback={playback} />}
                {transcript && <div className="recording-transcript"><b>{narrationCopy.recordingText}</b>{transcript.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex} className={highlightTranscript && highlightedParagraph === paragraphIndex ? 'narration-highlight' : undefined}>{paragraph}</p>
                ))}</div>}
              </article>;
            })}</div>
          </div>
          <div className="dock-decision">
            <div className="player-prompt"><span className="prompt-mark" aria-hidden="true">?</span><div><b>{copy.story.situation}</b><GuidedParagraph key={`${scene.id}-${locale}`}>{scene.aiContext[locale]}</GuidedParagraph></div></div>

            {proposalActionId ? <div className="matched-confirm">
              <div>
                <span className="match-kicker">{copy.matched.kicker}</span>
                <h2 ref={proposalHeadingRef} tabIndex={-1}>{actionOf(proposalActionId).label[locale]}</h2>
                <small>{actionOf(proposalActionId).observation[locale]}</small>
                {approxInterpretation && <small>{copy.matched.approxInterpretation}</small>}
                {!fromOptions && <small><b>{verdictLabels[actionOf(proposalActionId).verdict][locale]}</b></small>}
                {!fromOptions && proposalReason !== null && <small>{copy.matched.reason}: <span lang={proposalReason.locale}>{proposalReason.text}</span></small>}
                {blockedReason && <p className="form-error">{blockedReason}</p>}
              </div>
              {!blockedBy && <button className="button button-primary" onClick={() => confirmProposal(proposalActionId)}>{copy.matched.confirm} <span>→</span></button>}
              <button className="text-button" onClick={writeSomethingElse}>{copy.matched.writeElse}</button>
            </div> : <form className="story-response" onSubmit={handleSubmit} aria-busy={sending}>
              <p id="proposal-instructions" className="proposal-instructions">{copy.story.instructions}</p>
              <label className="sr-only" htmlFor="proposal">{copy.story.proposalLabel(PROPOSAL_MAX)}</label>
              <textarea id="proposal" ref={textareaRef} value={text} onChange={(event) => { cancelDictation(); updateProposalText(event.target.value); }} maxLength={PROPOSAL_MAX} placeholder={copy.story.proposalPlaceholder} readOnly={sending} aria-invalid={notice === 'emptyProposal'} aria-describedby="proposal-instructions proposal-status proposal-error dictation-error" />
              <div className="response-actions">
                <span id="proposal-meta" aria-hidden="true">{text.length} / {PROPOSAL_MAX}</span>
                {dictationSupported && <button type="button" className={`response-mic${dictationState === 'listening' ? ' listening' : ''}`} onClick={() => { if (dictationState !== 'stopping') void toggleDictation(); }} disabled={sending} aria-disabled={dictationState === 'stopping' || undefined} aria-describedby="dictation-help dictation-error">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 6 0Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
                  {dictationState === 'starting' ? narrationCopy.cancelDictation : dictationState === 'stopping' ? narrationCopy.finishingDictation : dictationState === 'listening' ? narrationCopy.stopDictation : copy.story.dictate}
                </button>}
                {optionIds.length > 0 && <button type="button" className="response-help" onClick={openSceneOptions} disabled={sending} aria-controls="scene-options" aria-expanded={optionsVisible}>
                  {copy.story.showOptions}
                </button>}
                <button type="button" className="response-clear" onClick={() => { cancelDictation(); updateProposalText(''); textareaRef.current?.focus(); }} disabled={!text || sending}>{copy.story.clear}</button>
                {sending && <button type="button" className="response-clear" onClick={cancelRequest}>{copy.story.cancel}</button>}
                <button type="submit" className="button button-primary response-send" disabled={sending || retrySeconds > 0}>{sending ? <><span className="spinner" aria-hidden="true" /> {copy.story.interpreting}</> : <>{copy.story.submit} <span aria-hidden="true">↑</span></>}</button>
              </div>
              {retrySeconds > 0 && <p className="form-notice">{copy.story.retryWait(retrySeconds)}</p>}
              <p id="dictation-help" className="dictation-help">{dictationSupported ? narrationCopy.dictationHelp : narrationCopy.noDictation}</p>
              {dictationState === 'starting' && <p className="form-notice">{narrationCopy.startDictation}</p>}
              <p className="dictation-status" role="status">{dictationNotice ? narrationCopy[dictationNotice] : ''}</p>
              <p id="dictation-error" className="form-error" role="alert">{dictationError ? dictationErrorText(locale, dictationError) : ''}</p>
            </form>}
            <section id="scene-options" ref={optionsRef} className="scene-options" aria-labelledby="scene-options-heading" hidden={!optionsVisible}>
              <h2 id="scene-options-heading" ref={optionsHeadingRef} tabIndex={-1}>{copy.story.optionsHeading}</h2>
              <p>{copy.story.optionsIntro}</p>
              <ul className="scene-options-list">
                {optionIds.map((actionId) => (
                  <li key={actionId}>
                    <button type="button" className="scene-option" disabled={sending} onClick={() => selectOption(actionId)}>
                      {actionOf(actionId).label[locale]}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <p id="proposal-status" className="form-notice">{notice ? copy.story[notice] : ''}</p>
            <p id="proposal-error" className="form-error">{failure ? copy.story[failure.messageKey] : ''}</p>
            <p className="story-privacy">{copy.story.privacy}</p>
          </div>
        </section>
      </main>
      <audio ref={playback.audioRef} hidden onEnded={playback.onAudioEnded} onError={playback.onAudioError} onTimeUpdate={playback.onAudioTimeUpdate} />
    </div>
  </>;
}

createRoot(document.getElementById('root')!).render(
  <AccessibilityProvider><ReadingGuide><App /></ReadingGuide></AccessibilityProvider>,
);
