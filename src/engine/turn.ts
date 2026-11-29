import {
  findAction,
  findScene,
  situationCharacters,
  situationScenes,
  type Catalog,
  type EndingDef,
  type SceneDef,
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
  | 'ALREADY_DECIDED'
  | 'ACTION_BLOCKED';

// Amb ACTION_BLOCKED, blockedBy és la decisió anterior que ho impedeix (la mateixa acció si ja es va prendre).
export type DecisionResult =
  | { ok: true; save: SaveV1; event: DecisionEvent; effects: DecisionEffects }
  | { ok: false; reason: DecisionRejection; save: SaveV1; blockedBy?: ActionId };

// Les satisfaccions només inclouen les persones de la situació de la partida.
const zeroDeltas = (catalog: Catalog, situationId: string): Deltas =>
  Object.fromEntries(situationCharacters(catalog, situationId).map((character) => [character.id, 0]));

// Decisió confirmada que impedeix triar actionId: ella mateixa si ja es va prendre i no és
// repeatable, o una acció rival de blocks (simètric al catàleg). Gemini la pot proposar igualment;
// la pantalla explica per què no es pot confirmar.
export function blockingDecision(
  catalog: Catalog,
  decisions: readonly DecisionEvent[],
  actionId: ActionId,
): ActionId | undefined {
  const action = findAction(catalog, actionId);
  if (!action) return undefined;
  return decisions.find((decision) =>
    (decision.actionId === actionId && !action.repeatable) || action.blocks.includes(decision.actionId))?.actionId;
}

// Donats el catàleg, la partida i l’idioma, retorna fins a quatre accions confirmables.
// Reserva una plaça a «no intervenir», identificada per l’id <prefix>_passar.
// Després prioritza les accions pròpies de l’escena i les compartides pendents.
export function availableActions(catalog: Catalog, save: SaveV1, locale: Locale): ActionId[] {
  if (save.phase !== 'decision') return [];

  const actions = (findScene(catalog, save.sceneId)?.actionIds ?? [])
    .map((id) => findAction(catalog, id))
    .filter((action) => action !== undefined)
    .filter((action) => blockingDecision(catalog, save.decisions, action.id) === undefined);
  const pass = actions.find((action) => action.id.endsWith('_passar'));
  const remaining = actions.filter((action) => action !== pass);

  return [
    ...(pass ? [pass] : []),
    ...remaining.filter((action) => action.sceneIds.length === 1),
    ...remaining.filter((action) => action.sceneIds.length > 1 && !action.repeatable),
    ...remaining.filter((action) => action.sceneIds.length > 1 && action.repeatable),
  ]
    .slice(0, 4)
    .sort((left, right) => left.label[locale].localeCompare(right.label[locale], locale))
    .map((action) => action.id);
}

// effects.csv: un personatge sense fila no canvia. Amb if_fact, si el fet ja existeix
// s'aplica delta_if_fact (p. ex. escoltar: Laia 0 amb pas_obert, −1 altrament).
function effectOf(catalog: Catalog, actionId: ActionId, facts: readonly FactId[]) {
  const action = findAction(catalog, actionId);
  if (!action) throw new Error(`Acció desconeguda al catàleg ${catalog.version}: ${actionId}`);
  const deltas = zeroDeltas(catalog, action.situationId);
  for (const effect of action.effects) {
    deltas[effect.characterId] = effect.ifFact && facts.includes(effect.ifFact)
      ? effect.deltaIfFact ?? effect.delta
      : effect.delta;
  }
  return { deltas, fact: action.addsFact };
}

const clamp = (value: number) => Math.max(-3, Math.min(3, value));

function addDeltas(current: Deltas, deltas: Deltas): Deltas {
  const ids = new Set([...Object.keys(current), ...Object.keys(deltas)]);
  return Object.fromEntries([...ids].map((id) => [id, clamp((current[id] ?? 0) + (deltas[id] ?? 0))]));
}

// Càlcul compartit entre el torn en directe i la represa (T06).
export function deriveWorld(catalog: Catalog, decisions: readonly DecisionEvent[]): WorldState {
  let world: WorldState = { facts: [], satisfaction: {} };
  for (const decision of decisions) {
    const { deltas, fact } = effectOf(catalog, decision.actionId, world.facts);
    world = {
      facts: fact ? [...world.facts, fact] : world.facts,
      satisfaction: addDeltas(world.satisfaction, deltas),
    };
  }
  return world;
}

// Sense situationId comença la primera situació de situations.csv.
export function newGame(
  catalog: Catalog,
  runId: string,
  locale: Locale = 'ca',
  situationId: string = catalog.situations[0].id,
): SaveV1 {
  const first = situationScenes(catalog, situationId)[0];
  if (!first) throw new Error(`La situació ${situationId} no té escenes al catàleg ${catalog.version}`);
  return {
    schemaVersion: 1,
    contentVersion: catalog.version,
    runId,
    locale,
    sceneId: first.id,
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
  const blockedBy = blockingDecision(catalog, save.decisions, actionId);
  if (blockedBy) return { ok: false, reason: 'ACTION_BLOCKED', save, blockedBy };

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

// Escena següent de la mateixa situació en l'ordre de scenes.csv, o undefined si és l'última.
export function nextScene(catalog: Catalog, sceneId: SceneId): SceneDef | undefined {
  const scenes = situationScenes(catalog, findScene(catalog, sceneId)?.situationId ?? '');
  return scenes[scenes.findIndex((scene) => scene.id === sceneId) + 1];
}

// Després de mostrar les conseqüències: passa a l'escena següent de la situació o a l'epíleg.
export function continueAfterConsequences(catalog: Catalog, save: SaveV1): SaveV1 {
  if (save.phase !== 'consequences') return save;
  const next = nextScene(catalog, save.sceneId);
  return next ? { ...save, sceneId: next.id, phase: 'decision' } : { ...save, phase: 'ended' };
}

// Primer final de la situació per prioritat amb algun fet de requires_any; el final sense
// requisits tanca la llista.
export function selectEnding(catalog: Catalog, facts: readonly FactId[], situationId: string): EndingDef {
  const ending = catalog.endings.find((candidate) => candidate.situationId === situationId
    && (candidate.requiresAny.length === 0 || candidate.requiresAny.some((fact) => facts.includes(fact))));
  if (!ending) throw new Error(`El catàleg ${catalog.version} no té final per defecte per a ${situationId}`);
  return ending;
}
