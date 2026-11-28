import { actions, developmentOutcomes } from '../content/game.js';
import type { ActionId, SceneId } from '../types/api.js';

export type DecisionEvent = { sceneId: SceneId; actionId: ActionId; origin: 'preset' | 'interpreted' | 'development'; };
export type GameSave = { schemaVersion: 1; contentVersion: 1; runId: string; locale: 'ca'; phase: 'welcome' | 'terrassa' | 'concert' | 'ending'; decisions: DecisionEvent[] };
export type DecisionResult = { event: DecisionEvent; outcome: (typeof developmentOutcomes)[ActionId] };

const STORAGE_KEY = 'convivencia-en-joc.save.v1';

export function newGame(): GameSave {
  return { schemaVersion: 1, contentVersion: 1, runId: crypto.randomUUID(), locale: 'ca', phase: 'terrassa', decisions: [] };
}

export function loadGame(): GameSave | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!isSave(value)) return null;
    return value;
  } catch { return null; }
}

export function saveGame(save: GameSave): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); return true; }
  catch { return false; }
}

export function applyDevelopmentDecision(save: GameSave, sceneId: SceneId, actionId: ActionId): DecisionResult | null {
  if (save.decisions.some((event) => event.sceneId === sceneId)) return null;
  if (!actions.some((action) => action.id === actionId && action.scene === sceneId)) return null;
  let outcome = developmentOutcomes[actionId];
  if (actionId === 'escoltar' && !save.decisions.some((event) => developmentOutcomes[event.actionId].fact === 'pas_obert')) {
    outcome = {
      ...outcome,
      effects: { ...outcome.effects, laia: -1 },
      reactions: { ...outcome.reactions, laia: 'El pas continua estret; em costa arribar fins a la plaça.' },
    };
  }
  return { event: { sceneId, actionId, origin: 'development' }, outcome };
}

export function advanceGame(save: GameSave, result: DecisionResult): GameSave {
  const decisions = [...save.decisions, result.event];
  const phase = result.event.sceneId === 'terrassa' ? 'concert' : 'ending';
  return { ...save, decisions, phase };
}

export function getOutcomeFor(save: GameSave, sceneId: SceneId) {
  const event = save.decisions.find((decision) => decision.sceneId === sceneId);
  if (!event) return undefined;
  if (event.actionId === 'escoltar' && !save.decisions.some((decision) => developmentOutcomes[decision.actionId].fact === 'pas_obert')) {
    return {
      ...developmentOutcomes[event.actionId],
      effects: { ...developmentOutcomes[event.actionId].effects, laia: -1 },
      reactions: { ...developmentOutcomes[event.actionId].reactions, laia: 'El pas continua estret; em costa arribar fins a la plaça.' },
    };
  }
  return developmentOutcomes[event.actionId];
}

export function endingFor(save: GameSave): 'pas' | 'seient' | 'musica' {
  const facts = save.decisions.map((decision) => developmentOutcomes[decision.actionId].fact);
  if (facts.includes('pas_obert') || facts.includes('public_lateral')) return 'pas';
  if (facts.includes('seient_cedit')) return 'seient';
  return 'musica';
}

function isSave(value: unknown): value is GameSave {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GameSave>;
  return candidate.schemaVersion === 1 && candidate.contentVersion === 1 && typeof candidate.runId === 'string' &&
    Array.isArray(candidate.decisions) && ['welcome', 'terrassa', 'concert', 'ending'].includes(candidate.phase ?? '');
}
