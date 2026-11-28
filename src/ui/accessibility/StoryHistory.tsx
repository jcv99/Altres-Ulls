import { useRef, type RefObject } from 'react';
import { factLabel, findAction, findScene, situationCharacters, type Catalog, type Locale } from '../../content/catalog.ts';
import { applyDecision, continueAfterConsequences, newGame, type DecisionEvent } from '../../engine/turn.ts';
import { interfaceMessages } from '../i18n.ts';
import { AccessibleDialog } from './AccessibleDialog.tsx';

// Replay confirmed decisions so the recorded effects use the facts known at each moment.
function storyEntries(catalog: Catalog, locale: Locale, decisions: readonly DecisionEvent[]) {
  const firstScene = decisions[0] && findScene(catalog, decisions[0].sceneId);
  if (!firstScene) return [];

  const people = situationCharacters(catalog, firstScene.situationId);
  let replay = newGame(catalog, 'history', locale, firstScene.situationId);
  const remembered = new Set<string>();
  return decisions.flatMap((decision) => {
    const scene = findScene(catalog, decision.sceneId);
    const action = findAction(catalog, decision.actionId);
    const turn = applyDecision(catalog, replay, decision.sceneId, decision.actionId, decision.origin);
    if (!turn.ok || !scene || !action) return [];

    replay = continueAfterConsequences(catalog, turn.save);
    const fact = turn.effects.fact;
    const newFact = fact && !remembered.has(fact) ? factLabel(catalog, fact, locale) : undefined;
    if (fact) remembered.add(fact);
    return [{
      sceneId: scene.id,
      title: scene.title[locale],
      action: action.label[locale],
      observation: action.observation[locale],
      effects: people.map(({ id, name }) => ({ id, name, delta: turn.effects.deltas[id] ?? 0 })),
      newFact,
    }];
  });
}

export function StoryHistory({ open, onDismiss, openerRef, catalog, locale, decisions }: {
  open: boolean;
  onDismiss: () => void;
  openerRef: RefObject<HTMLButtonElement | null>;
  catalog: Catalog;
  locale: Locale;
  decisions: readonly DecisionEvent[];
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const copy = interfaceMessages[locale];
  const entries = open ? storyEntries(catalog, locale, decisions) : [];

  return <AccessibleDialog open={open} onDismiss={onDismiss} labelledBy="history-title" className="story-support-dialog" initialFocusRef={closeRef} openerRef={openerRef}>
    <h2 id="history-title">{copy.history.title}</h2>
    <button ref={closeRef} className="button button-secondary" onClick={onDismiss}>{copy.common.close}</button>
    {open && (entries.length === 0 ? <p>{copy.history.empty}</p> : <ol className="story-history-list">
      {entries.map((entry) => <li key={entry.sceneId}>
        <h3>{entry.title}</h3>
        <p><strong>{entry.action}</strong></p>
        <p>{entry.observation}</p>
        <p><strong>{copy.history.effects}</strong></p>
        <ul>
          {entry.effects.map(({ id, name, delta }) => <li key={id}>{name} · {delta === 0
            ? copy.consequences.unchanged
            : delta > 0 ? `${copy.consequences.increase} +${delta}` : `${copy.consequences.decrease} ${delta}`}</li>)}
        </ul>
        {entry.newFact && <p><strong>{copy.consequences.remembered}</strong> · {entry.newFact}</p>}
      </li>)}
    </ol>)}
  </AccessibleDialog>;
}
