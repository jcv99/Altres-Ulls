import {
  findAction,
  findScene,
  type Catalog,
  type EndingDef,
} from '../content/catalog.ts';
import type { ActionId, Locale, SceneId } from '../contracts/interpret.ts';

// Motor del torn (T04). Només aquest mòdul confirma accions: la pantalla hi entra
// igual des d'un botó predefinit ('preset') o des d'una proposta confirmada ('gemini').
// La partida desada només conté decisions; fets i satisfacció es deriven reproduint-les
// amb el catàleg (content/*.csv) de la mateixa versió.

export type CharacterId = string;
export type FactId = string;
export type DecisionOrigin = 'preset' | 'gemini';

export type DecisionEvent = {
  sceneId: SceneId;
  actionId: ActionId;
  origin: DecisionOrigin;
  contentVersion: string;
};

// 'decision': el jugador encara pot triar a sceneId. 'consequences': ja ha triat i es mostra
// la reacció. 'ended': l'última escena està decidida i toca l'epíleg.
export type Phase = 'decision' | 'consequences' | 'ended';

export type SaveV1 = {
  schemaVersion: 1;
  contentVersion: string;
  runId: string;
  locale: Locale;
  sceneId: SceneId;
  phase: Phase;
  decisions: readonly DecisionEvent[];
};

export type Deltas = Record<CharacterId, number>;

export type WorldState = {
  facts: readonly FactId[];
  satisfaction: Deltas;
};

export type DecisionEffects = {
  deltas: Deltas;
  fact?: FactId;
  satisfaction: Deltas;
};

export type DecisionRejection =
  | 'CONTENT_CHANGED'
  | 'WRONG_PHASE'
  | 'WRONG_SCENE'
  | 'ACTION_NOT_IN_SCENE'
  | 'ALREADY_DECIDED';

export type DecisionResult =
  | { ok: true; save: SaveV1; event: DecisionEvent; effects: DecisionEffects }
  | { ok: false; reason: DecisionRejection; save: SaveV1 };

const zeroDeltas = (catalog: Catalog): Deltas =>
  Object.fromEntries(catalog.characters.map((character) => [character.id, 0]));

// effects.csv: un personatge sense fila no canvia. Amb if_fact, si el fet ja existeix
// s'aplica delta_if_fact (p. ex. escoltar: Laia 0 amb pas_obert, −1 altrament).
function effectOf(catalog: Catalog, actionId: ActionId, facts: readonly FactId[]) {
  const action = findAction(catalog, actionId);
  if (!action) throw new Error(`Acció desconeguda al catàleg ${catalog.version}: ${actionId}`);
  const deltas = zeroDeltas(catalog);
  for (const effect of action.effects) {
    deltas[effect.characterId] = effect.ifFact && facts.includes(effect.ifFact)
      ? effect.deltaIfFact ?? effect.delta
      : effect.delta;
  }
  return { deltas, fact: action.addsFact };
}

const clamp = (value: number) => Math.max(-3, Math.min(3, value));

function addDeltas(current: Deltas, deltas: Deltas): Deltas {
  return Object.fromEntries(
    Object.keys(current).map((id) => [id, clamp(current[id] + (deltas[id] ?? 0))]),
  );
}

// Càlcul compartit entre el torn en directe i la represa (T06).
export function deriveWorld(catalog: Catalog, decisions: readonly DecisionEvent[]): WorldState {
  let world: WorldState = { facts: [], satisfaction: zeroDeltas(catalog) };
  for (const decision of decisions) {
    const { deltas, fact } = effectOf(catalog, decision.actionId, world.facts);
    world = {
      facts: fact ? [...world.facts, fact] : world.facts,
      satisfaction: addDeltas(world.satisfaction, deltas),
    };
  }
  return world;
}

export function newGame(catalog: Catalog, runId: string, locale: Locale = 'ca'): SaveV1 {
  return {
    schemaVersion: 1,
    contentVersion: catalog.version,
    runId,
    locale,
    sceneId: catalog.scenes[0].id,
    phase: 'decision',
    decisions: [],
  };
}

// Valida i aplica una decisió confirmada. En cas de rebuig retorna la partida original
// intacta, de manera que un doble clic o una resposta tardana no dupliquen efectes.
export function applyDecision(
  catalog: Catalog,
  save: SaveV1,
  sceneId: SceneId,
  actionId: ActionId,
  origin: DecisionOrigin,
): DecisionResult {
  if (save.contentVersion !== catalog.version) return { ok: false, reason: 'CONTENT_CHANGED', save };
  if (save.decisions.some((decision) => decision.sceneId === sceneId)) {
    return { ok: false, reason: 'ALREADY_DECIDED', save };
  }
  if (save.phase !== 'decision') return { ok: false, reason: 'WRONG_PHASE', save };
  if (save.sceneId !== sceneId) return { ok: false, reason: 'WRONG_SCENE', save };
  if (!findScene(catalog, sceneId)?.actionIds.includes(actionId)) {
    return { ok: false, reason: 'ACTION_NOT_IN_SCENE', save };
  }

  const before = deriveWorld(catalog, save.decisions);
  const { deltas, fact } = effectOf(catalog, actionId, before.facts);
  const event: DecisionEvent = { sceneId, actionId, origin, contentVersion: catalog.version };
  const decisions = [...save.decisions, event];
  const satisfaction = deriveWorld(catalog, decisions).satisfaction;

  return {
    ok: true,
    save: { ...save, phase: 'consequences', decisions },
    event,
    effects: { deltas, fact, satisfaction },
  };
}

// Després de mostrar les conseqüències: passa a l'escena següent de scenes.csv o a l'epíleg.
export function continueAfterConsequences(catalog: Catalog, save: SaveV1): SaveV1 {
  if (save.phase !== 'consequences') return save;
  const index = catalog.scenes.findIndex((scene) => scene.id === save.sceneId);
  const next = catalog.scenes[index + 1];
  return next ? { ...save, sceneId: next.id, phase: 'decision' } : { ...save, phase: 'ended' };
}

// Primer final per prioritat amb algun fet de requires_any; el final sense requisits tanca la llista.
export function selectEnding(catalog: Catalog, facts: readonly FactId[]): EndingDef {
  const ending = catalog.endings.find((candidate) =>
    candidate.requiresAny.length === 0 || candidate.requiresAny.some((fact) => facts.includes(fact)));
  if (!ending) throw new Error(`El catàleg ${catalog.version} no té final per defecte`);
  return ending;
}
