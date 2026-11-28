import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  parseInterpretResponse,
  type ActionId,
  type InterpretRequest,
  type SceneId,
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
  type DecisionEffects,
  type DecisionEvent,
  type SaveV1,
} from './engine/turn.ts';
import { verdictLabels } from './provisional-text.ts';
import { ScenePlayer } from './ui/ScenePlayer.tsx';

// Pantalla de prova del torn complet: text lliure → interpretació → confirmació → efectes.
// Només applyDecision confirma. Una resposta de Gemini mai consumeix el torn per si sola i
// es descarta si arriba després d'una nova partida o d'una altra petició.
// El contingut ve de content/*.csv via /api/catalog. Cada partida conserva el catàleg amb què
// va començar; «Nova partida» en demana la versió actual.
// El guió (script_*) es revela a mesura que sonen els clips a /audio/{escena}/{locale}/.

type Proposal = { runId: string; sceneId: SceneId; actionId: ActionId; reason: string };
type Outcome = { event: DecisionEvent; effects: DecisionEffects };

function apiErrorCode(payload: unknown, status: number): string {
  if (typeof payload === 'object' && payload !== null && 'code' in payload) {
    const { code } = payload;
    if (typeof code === 'string' && code) return code;
  }
  return `HTTP_${status}`;
}

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

async function fetchCatalog(): Promise<Catalog> {
  const response = await fetch('/api/catalog', { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  return catalogSchema.parse(await response.json());
}

function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function startGame() {
    try {
      setCatalog(await fetchCatalog());
      setGameKey((key) => key + 1);
      setLoadError(null);
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }

  useEffect(() => {
    void startGame();
  }, []);

  return (
    <main style={{ maxWidth: '42rem', margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Altres Ulls: prova del torn</h1>
      <p>
        <button type="button" onClick={startGame}>Nova partida</button>
      </p>
      {loadError && <p role="alert">No s’ha pogut carregar el contingut ({loadError}).</p>}
      {catalog ? <Game key={gameKey} catalog={catalog} /> : !loadError && <p>Carregant…</p>}
    </main>
  );
}

function Game({ catalog }: { catalog: Catalog }) {
  const [save, setSave] = useState<SaveV1>(() => newGame(catalog, crypto.randomUUID()));
  const saveRef = useRef(save);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const latestRequest = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const { locale } = save;
  const scene = findScene(catalog, save.sceneId)!;
  const sceneScript = scene.script[locale].trim();
  const actionOf = (id: ActionId) => findAction(catalog, id)!;

  useEffect(() => {
    setIntroDone(!sceneScript);
  }, [save.sceneId, locale, sceneScript]);

  function commitSave(next: SaveV1) {
    saveRef.current = next;
    setSave(next);
  }

  function cancelInterpretation() {
    latestRequest.current++;
    controllerRef.current?.abort();
    setSending(false);
  }

  function confirm(sceneId: SceneId, actionId: ActionId, origin: DecisionEvent['origin']) {
    cancelInterpretation();
    const result = applyDecision(catalog, saveRef.current, sceneId, actionId, origin);
    if (!result.ok) {
      setMessage(`Decisió rebutjada pel motor: ${result.reason}`);
      return;
    }
    commitSave(result.save);
    setOutcome({ event: result.event, effects: result.effects });
    setProposal(null);
    setMessage(null);
    setText('');
  }

  function confirmProposal() {
    if (!proposal || proposal.runId !== saveRef.current.runId) return;
    confirm(proposal.sceneId, proposal.actionId, 'gemini');
  }

  function writeSomethingElse() {
    setProposal(null);
    setText('');
    setMessage(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function continueGame() {
    const next = continueAfterConsequences(catalog, saveRef.current);
    const nextScript = findScene(catalog, next.sceneId)?.script[locale].trim() ?? '';
    commitSave(next);
    setOutcome(null);
    // Synchronous: el dia 2 ha de tornar a l'intro (narrador) abans del formulari.
    setIntroDone(!nextScript);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    cancelInterpretation();
    const sequence = latestRequest.current;
    setProposal(null);

    const trimmedText = text.trim();
    if (!trimmedText) {
      setMessage('Error: INVALID_REQUEST. Escriu una proposta abans d’enviar.');
      return;
    }

    const { runId, sceneId } = saveRef.current;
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

    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => undefined);
      if (sequence !== latestRequest.current) return;

      if (!response.ok) {
        setMessage(`Error: ${apiErrorCode(payload, response.status)}. Escriu una altra proposta.`);
        return;
      }

      try {
        const interpretation = parseInterpretResponse(request, payload, catalog);
        if (interpretation.status === 'matched') {
          setProposal({ runId, sceneId, actionId: interpretation.actionId, reason: interpretation.reason });
        } else {
          setMessage('La teva frase no encaixa amb cap acció. Escriu una altra proposta.');
        }
      } catch {
        setMessage('Error: INVALID_RESPONSE. Escriu una altra proposta.');
      }
    } catch {
      if (sequence === latestRequest.current && !controller.signal.aborted) {
        setMessage('Error: NETWORK_ERROR. Escriu una altra proposta.');
      }
    } finally {
      if (sequence === latestRequest.current) setSending(false);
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
          onComplete={() => setIntroDone(true)}
        />
      )}

      {save.phase === 'decision' && !sceneScript && (
        <p style={{ whiteSpace: 'pre-wrap' }}>{scene.description[locale]}</p>
      )}

      {save.phase === 'decision' && introDone && (
        <>
          <p>
            Escriu què vols fer. Gemini triarà l’acció més propera i t’explicarà què passarà
            i per què és bona, dolenta o té pros i contres. No s’aplicarà fins que la confirmis.
          </p>
          {proposal ? (
            <section aria-live="polite">
              <h3>Ho he entès així</h3>
              <p><strong>El joc farà:</strong> {actionOf(proposal.actionId).label[locale]}</p>
              <p><strong>Què passarà:</strong> {actionOf(proposal.actionId).observation[locale]}</p>
              <p><strong>{verdictLabels[actionOf(proposal.actionId).verdict]}</strong></p>
              <p><strong>Per què (explicació de Gemini):</strong> {proposal.reason}</p>
              <button type="button" onClick={confirmProposal}>Confirmar</button>{' '}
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
              <button type="submit" disabled={sending}>
                {sending ? 'Interpretant…' : 'Interpreta'}
              </button>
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
        <p>{sending ? 'Interpretant la proposta…' : message}</p>
      </section>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
