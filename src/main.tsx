import { useEffect, useRef, useState, type FormEvent } from 'react';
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
  type Catalog,
} from './content/catalog.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  selectEnding,
} from './engine/turn.ts';
import {
  initialReading,
  readSession,
  writeSession,
  type Outcome,
  type ReadingCursor,
  type SavedSession,
} from './engine/session.ts';
import { verdictLabels } from './provisional-text.ts';
import { interpretationHttpFailure, type InterpretationFailure } from './ui/interpretation-failure.ts';
import { ScenePlayer } from './ui/ScenePlayer.tsx';

// Pantalla de prova del torn complet: text lliure → interpretació → confirmació → efectes.
// Només applyDecision confirma. Una resposta de Gemini mai consumeix el torn per si sola i
// es descarta si arriba després d'una nova partida o d'una altra petició.
// El contingut ve de content/*.csv via /api/catalog. Cada partida conserva el catàleg amb què
// va començar; «Nova partida» en demana la versió actual.
// El guió (script_*) es revela a mesura que sonen els clips a /audio/{escena}/{locale}/.

type GameSnapshot = { catalog: Catalog; session: SavedSession; outcome: Outcome | null };
type GameRun = {
  initial: GameSnapshot;
  resumed: boolean;
  controller: AbortController;
};

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);
const localStorage = () => window.localStorage;

async function fetchCatalog(signal: AbortSignal): Promise<Catalog> {
  const response = await fetch('/api/catalog', { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  return catalogSchema.parse(await response.json());
}

function App() {
  const [run, setRun] = useState<GameRun | null>(null);
  const [available, setAvailable] = useState<GameSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [incompatible, setIncompatible] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const activeRun = useRef<AbortController | null>(null);
  const catalogRequest = useRef<AbortController | null>(null);

  function persist(snapshot: GameSnapshot) {
    setAvailable(snapshot);
    setStorageUnavailable(!writeSession(snapshot.session, localStorage));
  }

  function launch(initial: GameSnapshot, resumed: boolean) {
    const controller = new AbortController();
    activeRun.current = controller;
    setRun({ initial, resumed, controller });
    setLoadError(null);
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
        const save = newGame(catalog, crypto.randomUUID());
        const snapshot = {
          catalog,
          session: { save, reading: initialReading(catalog, save), proposalActionId: null },
          outcome: null,
        };
        persist(snapshot);
        setIncompatible(false);
        launch(snapshot, false);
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
    if (available && !catalogRequest.current && !activeRun.current) launch(available, true);
  }

  return (
    <main style={{ maxWidth: '42rem', margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Altres Ulls: prova del torn</h1>
      <p>
        {!run && available && !loading && (
          <><button type="button" onClick={resumeGame}>Reprendre</button>{' '}</>
        )}
        <button type="button" disabled={loading} onClick={() => void loadCatalog(true)}>Nova partida</button>
      </p>
      {incompatible && <p role="alert">La partida desada no és compatible amb el contingut actual.</p>}
      {storageUnavailable && (
        <p role="status">La represa està desactivada. Pots continuar en memòria mentre mantinguis la pàgina oberta.</p>
      )}
      {loadError && <p role="alert">No s’ha pogut carregar el contingut ({loadError}).</p>}
      {loading && <p role="status">Carregant…</p>}
      {run && (
        <Game
          key={run.initial.session.save.runId}
          run={run}
          onSessionChange={(session, outcome) => {
            if (!run.controller.signal.aborted) persist({ catalog: run.initial.catalog, session, outcome });
          }}
        />
      )}
    </main>
  );
}

function Game({
  run,
  onSessionChange,
}: {
  run: GameRun;
  onSessionChange: (session: SavedSession, outcome: Outcome | null) => void;
}) {
  const { initial, resumed, controller: runController } = run;
  const { catalog } = initial;
  const runSignal = runController.signal;
  const [session, setSession] = useState(initial.session);
  const sessionRef = useRef(session);
  const { save, reading, proposalActionId } = session;
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<InterpretationFailure | null>(null);
  const [now, setNow] = useState(Date.now);
  const [proposalReason, setProposalReason] = useState<string | null>(null);
  const [outcome, setOutcome] = useState(initial.outcome);
  const latestRequest = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const abort = () => controllerRef.current?.abort();
    runSignal.addEventListener('abort', abort);
    return () => {
      runSignal.removeEventListener('abort', abort);
      abort();
    };
  }, [runSignal]);

  const { locale } = save;
  const scene = findScene(catalog, save.sceneId)!;
  const sceneScript = scene.script[locale].trim();
  const actionOf = (id: ActionId) => findAction(catalog, id)!;
  const retryAt = failure?.retryAt;
  const retrySeconds = retryAt === undefined ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000));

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
    if (runSignal.aborted || current.save !== save || current.proposalActionId !== proposalActionId) return;
    if (current.proposalActionId === null) return;
    commit({ ...current, proposalActionId: null });
    setProposalReason(null);
    setMessage(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function continueGame() {
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || save.phase !== 'consequences') return;
    const next = continueAfterConsequences(catalog, save);
    commit({ save: next, reading: initialReading(catalog, next), proposalActionId: null });
  }

  function updateReading(nextReading: ReadingCursor | null) {
    const current = sessionRef.current;
    if (current.save !== save || current.reading === null) return;
    if (nextReading && (
      nextReading.beat < current.reading.beat
      || (nextReading.beat === current.reading.beat && nextReading.paragraphs <= current.reading.paragraphs)
    )) return;
    commit({ ...current, reading: nextReading });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = sessionRef.current;
    if (runSignal.aborted || current.save !== save || save.phase !== 'decision'
      || current.reading !== null || current.proposalActionId !== null
      || controllerRef.current || (retryAt !== undefined && retryAt > Date.now())) return;

    const trimmedText = text.trim();
    if (!trimmedText) {
      setMessage('Error: INVALID_REQUEST. Escriu una proposta abans d’enviar.');
      setFailure(null);
      return;
    }

    const sequence = ++latestRequest.current;
    const { sceneId } = save;
    const controller = new AbortController();
    controllerRef.current = controller;
    const request: InterpretRequest = {
      requestId: crypto.randomUUID(),
      sceneId,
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
          setMessage('La teva frase no encaixa amb cap acció. Escriu una altra proposta.');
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

  const world = deriveWorld(catalog, save.decisions);
  const ending = save.phase === 'ended' ? selectEnding(catalog, world.facts) : null;

  return (
    <>
      <h2>{scene.title[locale]}</h2>

      {save.phase === 'decision' && sceneScript && (
        <ScenePlayer
          key={`${save.sceneId}-${locale}`}
          sceneId={save.sceneId}
          locale={locale}
          script={sceneScript}
          catalog={catalog}
          facts={world.facts}
          reading={reading}
          autoPlay={!resumed || save.sceneId !== initial.session.save.sceneId}
          runSignal={runSignal}
          onReadingChange={updateReading}
        />
      )}

      {save.phase === 'decision' && !sceneScript && (
        <p style={{ whiteSpace: 'pre-wrap' }}>{scene.description[locale]}</p>
      )}

      {save.phase === 'decision' && reading === null && (
        <>
          <p>
            Escriu què vols fer. Gemini triarà l’acció més propera i t’explicarà què passarà
            i per què és bona, dolenta o té pros i contres. No s’aplicarà fins que la confirmis.
          </p>
          {proposalActionId ? (
            <section aria-live="polite">
              <h3>Ho he entès així</h3>
              <p><strong>El joc farà:</strong> {actionOf(proposalActionId).label[locale]}</p>
              <p><strong>Què passarà:</strong> {actionOf(proposalActionId).observation[locale]}</p>
              <p><strong>{verdictLabels[actionOf(proposalActionId).verdict]}</strong></p>
              {proposalReason !== null && <p><strong>Per què (explicació de Gemini):</strong> {proposalReason}</p>}
              <button type="button" onClick={() => confirmProposal(proposalActionId)}>Confirmar</button>{' '}
              <button type="button" onClick={writeSomethingElse}>Escriure una altra cosa</button>
            </section>
          ) : (
            <form onSubmit={handleSubmit}>
              <p>
                <label htmlFor="proposal">O escriu la teva proposta en català</label>
                <br />
                <textarea
                  id="proposal"
                  ref={textareaRef}
                  required
                  maxLength={280}
                  rows={4}
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </p>
              <button
                type="submit"
                disabled={sending || retrySeconds > 0}
                aria-describedby={retrySeconds > 0 ? 'retry-wait' : undefined}
              >
                {sending ? 'Interpretant…' : failure ? 'Torna-ho a provar' : 'Interpreta'}
              </button>
              {retrySeconds > 0 && (
                <p id="retry-wait">
                  Espera {retrySeconds} {retrySeconds === 1 ? 'segon' : 'segons'} abans de tornar-ho a provar.
                </p>
              )}
            </form>
          )}
        </>
      )}

      {save.phase === 'consequences' && outcome && (
        <section aria-live="polite">
          <h3>{actionOf(outcome.event.actionId).label[locale]}</h3>
          <p><strong>Què ha passat:</strong> {actionOf(outcome.event.actionId).observation[locale]}</p>
          <ul>
            {catalog.characters.map(({ id, name }) => (
              <li key={id}>
                {name}: {signed(outcome.effects.deltas[id])} (total {signed(outcome.effects.satisfaction[id])})
              </li>
            ))}
          </ul>
          <p>
            {outcome.effects.fact && <>Fet nou: {factLabel(catalog, outcome.effects.fact, locale)} · </>}
            origen: {outcome.event.origin}
          </p>
          <button type="button" onClick={continueGame}>Continuar</button>
        </section>
      )}

      {ending && (
        <section aria-live="polite">
          <h3>{ending.title[locale]}</h3>
          {ending.text[locale] && <p>{ending.text[locale]}</p>}
          <p>Fets: {world.facts.map((fact) => factLabel(catalog, fact, locale)).join(' · ')}</p>
          <ul>
            {catalog.characters.map(({ id, name }) => (
              <li key={id}>{name}: {signed(world.satisfaction[id])}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-live="polite" aria-atomic="true" aria-busy={sending}>
        <p>{sending ? 'Interpretant la proposta…' : failure?.message ?? message}</p>
      </section>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
