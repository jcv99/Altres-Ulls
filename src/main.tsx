import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { actions, characters, scenes } from './content/game.js';
import { getDialogueCards, getNarrative } from './content/narratives.js';
import { proposalPreviewFixtures } from './content/developmentFixtures.js';
import { AiServiceError, interpretText } from './services/aiService.js';
import { AiOptionsPanel } from './ui/AiOptionsPanel.js';
import { adaptInterpretation } from './types/api.js';
import type { ActionId, Locale, SceneId } from './types/api.js';
import { advanceGame, applyDevelopmentDecision, endingFor, getOutcomeFor, loadGame, newGame, saveGame } from './services/gameService.js';
import type { DecisionResult, GameSave } from './services/gameService.js';
import './styles.css';

type Screen = 'welcome' | 'characters' | 'game' | 'consequence' | 'ending';

function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [save, setSave] = useState<GameSave | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [interpretedAction, setInterpretedAction] = useState<ActionId | null>(null);
  const [activeCharacter, setActiveCharacter] = useState<string | null>(null);
  const [result, setResult] = useState<DecisionResult | null>(null);
  const [offlineChoices, setOfflineChoices] = useState(false);
  const [showProposalFixture, setShowProposalFixture] = useState(false);
  const [locale, setLocale] = useState<Locale>('ca');
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [expandedDialogue, setExpandedDialogue] = useState<string | null>(null);
  const [audioError, setAudioError] = useState('');
  const [storageAvailable, setStorageAvailable] = useState(true);
  const requestNo = useRef(0);
  const requestController = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const character = characters.find((item) => item.id === activeCharacter);
  const currentSceneId: SceneId = save?.phase === 'concert' ? 'concert' : 'terrassa';
  const scene = scenes[currentSceneId];
  const narrative = useMemo(() => getNarrative(currentSceneId, locale), [currentSceneId, locale]);
  const dialogueCards = useMemo(() => getDialogueCards(currentSceneId, locale), [currentSceneId, locale]);
  const currentOptions = actions.filter((action) => action.scene === currentSceneId);
  const previousOutcome = save ? getOutcomeFor(save, 'terrassa') : undefined;
  const ending = save ? endingFor(save) : 'musica';

  useEffect(() => {
    const existing = loadGame();
    if (existing) setSave(existing);
  }, []);

  useEffect(() => {
    audioRef.current?.pause();
    setPlayingAudio(null);
    setAudioError('');
    setExpandedDialogue(null);
  }, [currentSceneId, locale]);

  function persist(next: GameSave) {
    setSave(next);
    setStorageAvailable(saveGame(next));
  }

  function begin(fresh = false) {
    requestNo.current += 1;
    requestController.current?.abort();
    requestController.current = null;
    setBusy(false);
    const next = fresh ? newGame() : save ?? newGame();
    persist(next);
    setResult(null);
    setDraft('');
    setError('');
    setNotice('');
    setOfflineChoices(false);
    setShowProposalFixture(false);
    setScreen(next.phase === 'ending' ? 'ending' : 'game');
  }

  async function submitText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    setError(''); setNotice(''); setInterpretedAction(null);
    setShowProposalFixture(false);
    if (!text) { setError('Escriu una proposta abans d’enviar-la.'); return; }
    if (text.length > 280) { setError('La proposta no pot superar els 280 caràcters.'); return; }
    const runId = save?.runId;
    const thisRequest = ++requestNo.current;
    const controller = new AbortController();
    requestController.current = controller;
    setBusy(true);
    try {
      const response = await interpretText({
        requestId: crypto.randomUUID(), sceneId: currentSceneId, locale, text,
      }, controller.signal);
      if (requestNo.current !== thisRequest || save?.runId !== runId) return;
      const adapted = adaptInterpretation(response);
      if (adapted.kind === 'matched') {
        setShowProposalFixture(false);
        const action = actions.find((item) => item.id === adapted.actionId && item.scene === currentSceneId);
        if (action) setInterpretedAction(action.id);
        else setError('La resposta no correspon a una acció d’aquesta escena.');
      } else {
        setNotice('No s’ha identificat una acció concreta. Pots reformular-la o triar una de les accions disponibles.');
        setOfflineChoices(true);
      }
    } catch (caught) {
      if (requestNo.current !== thisRequest || save?.runId !== runId) return;
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      setError(caught instanceof AiServiceError ? caught.message : 'Hi ha hagut un error. Ho pots tornar a provar.');
      setOfflineChoices(true);
    } finally {
      if (requestNo.current === thisRequest) {
        setBusy(false);
        requestController.current = null;
      }
    }
  }

  function cancelRequest() {
    requestNo.current += 1;
    requestController.current?.abort();
    requestController.current = null;
    setBusy(false);
    setNotice('Sol·licitud cancel·lada. No s’ha aplicat cap decisió.');
  }

  function playAudio(source: string) {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError('');
    if (playingAudio === source && !audio.paused) {
      audio.pause();
      setPlayingAudio(null);
      return;
    }
    audio.src = source;
    audio.currentTime = 0;
    void audio.play().then(() => setPlayingAudio(source)).catch(() => {
      setPlayingAudio(null);
      setAudioError(locale === 'ca' ? 'No s’ha pogut reproduir aquest àudio.' : 'No se ha podido reproducir este audio.');
    });
  }

  function chooseAction(actionId: ActionId, origin: 'preset' | 'interpreted' | 'development' = 'development') {
    if (!save) return;
    const decision = applyDevelopmentDecision(save, currentSceneId, actionId);
    if (!decision) { setError('Aquesta escena ja té una decisió confirmada.'); return; }
    const stamped = { ...decision, event: { ...decision.event, origin } };
    setResult(stamped);
    setDraft(''); setError(''); setNotice(''); setInterpretedAction(null); setOfflineChoices(false);
    setShowProposalFixture(false);
    setScreen('consequence');
  }

  function continueStory() {
    if (!save || !result) return;
    const next = advanceGame(save, result);
    persist(next);
    setResult(null);
    setScreen(next.phase === 'ending' ? 'ending' : 'game');
  }

  const dayTwoMemory = useMemo(() => {
    if (locale === 'es') {
      if (!previousOutcome) return 'Ayer la plaza también puso en juego distintas formas de compartir el espacio.';
      if (previousOutcome.fact === 'pas_obert') return 'Ayer se retiró una mesa. Hoy el paso sigue abierto.';
      if (previousOutcome.fact === 'volta_compartida') return 'Ayer acompañaste a Laia por el rodeo. Hoy te reconoce, pero el paso sigue estrecho.';
      return 'Ayer el paso quedó pendiente. Laia vuelve a buscar un itinerario para llegar a la plaza.';
    }
    if (!previousOutcome) return 'Ahir la plaça també va posar en joc maneres diferents de compartir l’espai.';
    if (previousOutcome.fact === 'pas_obert') return 'Ahir es va retirar una taula. Avui el pas continua obert.';
    if (previousOutcome.fact === 'volta_compartida') return 'Ahir vas acompanyar la Laia per la volta. Avui et reconeix, però el pas continua estret.';
    return 'Ahir el pas va quedar pendent. La Laia torna a buscar un itinerari per arribar a la plaça.';
  }, [previousOutcome, locale]);

  return <div className="app-shell">
    {screen !== 'game' && <header className="topbar">
      <div className="brand" aria-label="Convivència en joc">
        <span className="brand-mark">C</span><span>Convivència <i>en joc</i></span>
      </div>
      <div className="topbar-right">
        {screen === 'consequence' ? <span className="header-location"><span className="pin">⌖</span> Lleida · Plaça de Sant Joan</span> : null}
        {save && screen !== 'welcome' && screen !== 'characters' && <button className="text-button" onClick={() => begin(true)}>Nova partida <span aria-hidden="true">↺</span></button>}
      </div>
    </header>}

    {screen === 'welcome' && <main className="welcome-page">
      <section className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> UNA HISTÒRIA DE PLAÇA I CONVIVÈNCIA</p>
        <h1>La plaça és<br /><em>de tothom.</em></h1>
        <p className="hero-lead">Dues jornades. Tres veus. Les teves paraules poden canviar com compartim un mateix espai.</p>
        <div className="hero-actions">
          <button className="button button-primary" onClick={() => begin(true)}>Començar la història <span>→</span></button>
          {save && <button className="button button-secondary" onClick={() => begin()}>Continuar partida</button>}
        </div>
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
      <div className="character-grid">{characters.map((person, index) => <button key={person.id} className={`character-card ${person.color} ${activeCharacter === person.id ? 'selected' : ''}`} onClick={() => setActiveCharacter(activeCharacter === person.id ? null : person.id)} aria-expanded={activeCharacter === person.id}>
        <div className="character-art"><img src={person.portrait} alt="" /><span className="character-index">0{index + 1}</span><span className="open-card">{activeCharacter === person.id ? '−' : '+'}</span></div>
        <div className="character-body"><span className="character-role">{person.role}</span><h2>{person.name}</h2><p>{person.intro}</p>
          {activeCharacter === person.id ? <div className="character-detail"><div><small>LI IMPORTA</small><p>{person.need}</p></div><div><small>ESPERA</small><p>{person.hope}</p></div><blockquote>“{person.quote}”</blockquote></div> : <span className="card-more">Obre per conèixer-la millor <span>↗</span></span>}
        </div>
      </button>)}</div>
      <div className="character-footer"><span>✳</span> No hi ha una única resposta correcta.</div>
      <button className="button button-primary" onClick={() => begin(true)}>Ja els conec, comencem <span>→</span></button>
    </main>}

    {screen === 'game' && save && <main className="story-stage">
      <img className="story-backdrop" src={scene.image} alt="" />
      <div className="story-shade" />
      <header className="story-hud">
        <div className="story-brand"><span className="brand-mark">C</span><span>CONVIVÈNCIA<br /><i>EN JOC</i></span></div>
        <div className="story-progress"><span>{currentSceneId === 'terrassa' ? 'JORNADA 01' : 'JORNADA 02'}</span><i /><span>PLAÇA DE SANT JOAN</span></div>
        <div className="story-tools"><div className="language-switch" role="group" aria-label="Idioma del relat i les veus"><span>RELAT</span><button className={locale === 'ca' ? 'active' : ''} aria-pressed={locale === 'ca'} onClick={() => setLocale('ca')}>CA</button><button className={locale === 'es' ? 'active' : ''} aria-pressed={locale === 'es'} onClick={() => setLocale('es')}>ES</button></div><button className="story-new-game" onClick={() => begin(true)} aria-label="Començar una nova partida">↻ <span>Nova partida</span></button></div>
      </header>
      <div className="story-heading">
        <span className="story-kicker">{currentSceneId === 'terrassa' ? (locale === 'ca' ? 'UNA TARDA A LLEIDA' : 'UNA TARDE EN LLEIDA') : (locale === 'ca' ? 'L’ENDEMÀ · LA PLAÇA TORNA A TROBAR-SE' : 'AL DÍA SIGUIENTE · LA PLAZA VUELVE A ENCONTRARSE')}</span>
        <h1>{narrative.title}</h1>
        {currentSceneId === 'concert' && <div className="story-memory"><span>✳</span><p><b>{locale === 'ca' ? 'EL QUE LA PLAÇA RECORDA' : 'LO QUE RECUERDA LA PLAZA'}</b>{dayTwoMemory}</p></div>}
      </div>
      <section className="dialogue-dock" aria-label={locale === 'ca' ? 'Diàlegs i decisió' : 'Diálogos y decisión'}>
        <div className="dock-heading"><span className="dock-index">{currentSceneId === 'terrassa' ? '01' : '02'}</span><div><b>{locale === 'ca' ? 'LES VEUS D’AQUEST MOMENT' : 'LAS VOCES DE ESTE MOMENTO'}</b><small>{locale === 'ca' ? 'Escolta’ls o llegeix-los abans de decidir.' : 'Escúchales o léelos antes de decidir.'}</small></div><span className="dock-ornament">✳</span></div>
        <div className="dialogue-rail">{dialogueCards.map((card, index) => {
          const person = card.speaker === 'narrator' ? null : characters.find((item) => item.id === card.speaker)!;
          const label = person?.name ?? (locale === 'ca' ? 'Narració' : 'Narración');
          const key = `${card.speaker}-${index}`;
          const expanded = expandedDialogue === key;
          return <article className={`dialogue-card ${person?.color ?? 'narrator-card'} ${playingAudio === card.audio ? 'audio-playing' : ''} ${expanded ? 'dialogue-expanded' : ''}`} key={key}>
            <div className="dialogue-card-head">{person ? <img src={person.portrait} alt="" /> : <span className="narrator-mark">✳</span>}<div><b>{label}</b><small>{person ? person.role.toLocaleUpperCase() : (locale === 'ca' ? 'VEU NARRADORA' : 'VOZ NARRADORA')}</small></div><button className="audio-button" onClick={() => playAudio(card.audio)} aria-label={`${playingAudio === card.audio ? (locale === 'ca' ? 'Pausa' : 'Pausar') : (locale === 'ca' ? 'Reproduir' : 'Reproducir')} ${label}`} aria-pressed={playingAudio === card.audio}>{playingAudio === card.audio ? 'Ⅱ' : '▶'}</button></div>
            <button className="dialogue-text-button" onClick={() => setExpandedDialogue(expanded ? null : key)} aria-expanded={expanded}><span className="dialogue-text">{card.text}</span><small>{expanded ? (locale === 'ca' ? 'Tanca el text' : 'Cerrar texto') : (locale === 'ca' ? 'Llegeix el diàleg' : 'Leer diálogo')} <span>{expanded ? '−' : '＋'}</span></small></button>
          </article>;
        })}</div>
        {audioError && <p className="audio-error" role="alert">{audioError}</p>}
        <div className="player-prompt"><span className="prompt-mark">?</span><div><b>{locale === 'ca' ? 'LA SITUACIÓ' : 'LA SITUACIÓN'}</b><p>{narrative.context}</p></div></div>
        <form className="story-response" onSubmit={submitText}>
          <label className="sr-only" htmlFor="proposal">{locale === 'ca' ? 'Escriu la teva proposta' : 'Escribe tu propuesta'}</label>
          <textarea id="proposal" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={280} placeholder={locale === 'ca' ? 'Amb les teves paraules, què proposaries?' : 'Con tus palabras, ¿qué propondrías?'} disabled={busy} aria-describedby="proposal-meta proposal-error" />
          <div className="response-actions"><span id="proposal-meta">{draft.length} / 280</span><button type="button" className="response-clear" onClick={() => { setDraft(''); setError(''); }} disabled={!draft || busy}>{locale === 'ca' ? 'Esborra' : 'Borrar'}</button>{busy && <button type="button" className="response-clear" onClick={cancelRequest}>{locale === 'ca' ? 'Cancel·la' : 'Cancelar'}</button>}<button type="submit" className="button button-primary response-send" disabled={busy}>{busy ? <><span className="spinner" /> {locale === 'ca' ? 'Enviant…' : 'Enviando…'}</> : <>{locale === 'ca' ? 'Enviar proposta' : 'Enviar propuesta'} <span>↑</span></>}</button></div>
          {error && <p id="proposal-error" className="form-error" role="alert">{error}</p>}
        </form>
        {notice && <p className="form-notice" role="status">{notice}</p>}
        {interpretedAction && <div className="matched-confirm"><div><span className="match-kicker">{locale === 'ca' ? 'HO HEM ENTÈS AIXÍ' : 'LO HEMOS ENTENDIDO ASÍ'}</span><strong>{actions.find((item) => item.id === interpretedAction)?.title}</strong><small>{actions.find((item) => item.id === interpretedAction)?.description}</small></div><button className="button button-primary" onClick={() => chooseAction(interpretedAction, 'interpreted')}>{locale === 'ca' ? 'Confirmar decisió' : 'Confirmar decisión'} <span>→</span></button><button className="text-button" onClick={() => { setInterpretedAction(null); setDraft(''); }}>{locale === 'ca' ? 'Reformular' : 'Reformular'}</button></div>}
        {offlineChoices && <div className="fallback-panel"><div className="fallback-head"><span className="offline-mark">⌁</span><div><b>{locale === 'ca' ? 'Mode de demostració local' : 'Modo de demostración local'}</b><p>{locale === 'ca' ? 'La interpretació en directe no està connectada. Pots provar les opcions locals.' : 'La interpretación en directo no está conectada. Puedes probar las opciones locales.'}</p></div></div><button className="preview-fixture-button" onClick={() => setShowProposalFixture(true)}>{locale === 'ca' ? 'Previsualitzar les quatre opcions de prova' : 'Previsualizar las cuatro opciones de prueba'} <span>↗</span></button>{!showProposalFixture && <div className="action-grid">{currentOptions.map((action) => <button className="action-card" key={action.id} onClick={() => chooseAction(action.id)}><span className="action-arrow">↗</span><b>{action.title}</b><small>{action.description}</small></button>)}</div>}<span className="fixture-note">{locale === 'ca' ? 'Dades locals de desenvolupament · no són sortides d’IA' : 'Datos locales de desarrollo · no son salidas de IA'}</span></div>}
        {showProposalFixture && <AiOptionsPanel options={proposalPreviewFixtures[currentSceneId].options} isDevelopmentFixture onSelect={(option) => { if (option.actionId) chooseAction(option.actionId); }} onWriteAgain={() => { setShowProposalFixture(false); setDraft(''); document.getElementById('proposal')?.focus(); }} />}
        <p className="story-privacy">{locale === 'ca' ? 'La proposta no es desa a la partida.' : 'La propuesta no se guarda en la partida.'}</p>
      </section>
      <audio ref={audioRef} className="sr-only" onEnded={() => setPlayingAudio(null)} onPause={() => setPlayingAudio(null)} />
      {!storageAvailable && <div className="storage-toast" role="status">{locale === 'ca' ? 'La partida continua en aquesta pestanya, però no es pot reprendre més tard.' : 'La partida continúa en esta pestaña, pero no se puede reanudar más tarde.'}</div>}
    </main>}

    {screen === 'consequence' && result && <main className="consequence-page">
      <div className="consequence-heading"><span className="day-pill">{result.event.sceneId === 'terrassa' ? 'DIA 1 · CONSEQÜÈNCIES' : 'DIA 2 · CONSEQÜÈNCIES'}</span><p className="eyebrow">UNA DECISIÓ, TRES MIRADES</p><h1>Què ha canviat<br /><em>a la plaça?</em></h1><p className="consequence-lead">{result.outcome.observation}</p><p className="simulation-note">Conseqüències de mostra de desenvolupament; el motor compartit encara no està connectat.</p></div>
      <div className="consequence-art"><img src={result.event.sceneId === 'terrassa' ? '/art/terrassa.svg' : '/art/concert.svg'} alt="" /><span className="art-caption"><span className="caption-number">✳</span><span><b>La plaça continua</b><small>Cada gest deixa una empremta diferent.</small></span></span></div>
      <section className="reaction-section"><div className="section-title"><p className="eyebrow">LES SEVES VEUS</p><h2>Com ho han viscut?</h2></div><div className="reaction-grid">{characters.map((person) => <article className={`reaction-card ${person.color}`} key={person.id}><div className="reaction-person"><img src={person.portrait} alt="" /><div><b>{person.name}</b><small>{person.role}</small></div><span className={`effect ${result.outcome.effects[person.id] > 0 ? 'positive' : result.outcome.effects[person.id] < 0 ? 'negative' : ''}`}>{result.outcome.effects[person.id] > 0 ? '+' : ''}{result.outcome.effects[person.id]}</span></div><p>“{result.outcome.reactions[person.id]}”</p></article>)}</div><p className="effects-footnote">Indicador de satisfacció del personatge en aquesta escena. No hi ha una puntuació global.</p></section>
      <div className="consequence-next"><span className="next-note">{result.event.sceneId === 'terrassa' ? 'DEMÀ, A LA MATEIXA PLAÇA' : 'FI DE LA HISTÒRIA'}</span><button className="button button-primary" onClick={continueStory}>{result.event.sceneId === 'terrassa' ? 'Veure què passa demà' : 'Descobrir el final'} <span>→</span></button></div>
    </main>}

    {screen === 'ending' && save && <main className="ending-page">
      <div className="ending-art"><img src="/art/final.svg" alt="Il·lustració de la plaça al capvespre" /><span className="ending-seal">UNA PLAÇA<br />MOLTES VEUS</span></div>
      <div className="ending-copy"><p className="eyebrow">EPÍLEG · PLAÇA DE SANT JOAN</p><h1>{ending === 'pas' ? <>La plaça<br /><em>deixa un pas.</em></> : ending === 'seient' ? <>Retrobar-se<br /><em>a primera fila.</em></> : <>Quan s’acaba<br /><em>la música.</em></>}</h1><p>{ending === 'pas' ? 'Un petit canvi en l’espai va obrir una possibilitat. La plaça continua sent un lloc de trobada perquè hi ha lloc per moure’s, treballar i compartir.' : ending === 'seient' ? 'La música va trobar una manera d’arribar fins a la primera fila. Cedir el seient va acostar la Laia al concert; el pas, però, continua estret.' : 'La música s’apaga i la plaça recupera la calma. Cadascú se’n va amb una part diferent del que ha passat, i la conversa pot continuar un altre dia.'}</p><p className="simulation-note">Final de mostra basat en el contingut de desenvolupament; pendent d’integració amb el motor compartit.</p>
        <div className="ending-recap"><span>EL QUE S’ENDUEN</span>{characters.map((person) => <div key={person.id}><b>{person.name}</b><small>{save.decisions.map((decision) => getOutcomeFor(save, decision.sceneId)?.reactions[person.id]).filter(Boolean).join(' ')}</small></div>)}</div>
        <button className="button button-primary" onClick={() => begin(true)}>Tornar a jugar <span>↺</span></button>
        <button className="text-button" onClick={() => setScreen('characters')}>Tornar a conèixer els protagonistes</button>
      </div>
    </main>}

    {character && <div className="modal-backdrop" role="presentation" onClick={() => setActiveCharacter(null)}><section className="character-modal" role="dialog" aria-modal="true" aria-label={`Coneix ${character.name}`} onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setActiveCharacter(null)} aria-label="Tanca">×</button><img src={character.portrait} alt="" /><p className="eyebrow">{character.role}</p><h2>{character.name}</h2><p>{character.intro}</p><div><small>LI IMPORTA</small><p>{character.need}</p></div><div><small>ESPERA DE LA PLAÇA</small><p>{character.hope}</p></div><blockquote>“{character.quote}”</blockquote><button className="button button-primary" onClick={() => { setActiveCharacter(null); begin(true); }}>Començar la història <span>→</span></button></section></div>}
    {!storageAvailable && screen !== 'welcome' && <div className="storage-toast" role="status">La partida continua en aquesta pestanya, però el navegador no permet reprendre-la més tard.</div>}
    <span className="sr-only" aria-live="polite">{busy ? 'Enviant la proposta al servei d’interpretació.' : ''}</span>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
