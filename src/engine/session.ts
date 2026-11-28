import { z } from 'zod';
import { findScene, findSceneMemory, locales, sceneHasAction, type Catalog } from '../content/catalog.ts';
import { buildSceneBeats } from '../content/scene-audio.ts';
import type { ActionId } from '../contracts/interpret.ts';
import {
  applyDecision,
  continueAfterConsequences,
  deriveWorld,
  newGame,
  type DecisionEffects,
  type DecisionEvent,
  type SaveV1,
} from './turn.ts';

export const SAVE_KEY = 'altres-ulls.save';

export type ReadingCursor = { beat: number; paragraphs: number };
export type SavedSession = {
  save: SaveV1;
  reading: ReadingCursor | null;
  proposalActionId: ActionId | null;
};
export type Outcome = { event: DecisionEvent; effects: DecisionEffects };

type ReadResult =
  | { status: 'empty' }
  | { status: 'incompatible' }
  | { status: 'unavailable' }
  | { status: 'ready'; session: SavedSession; outcome: Outcome | null };

const identifier = z.string().min(1);
const decisionSchema = z.strictObject({
  sceneId: identifier,
  actionId: identifier,
  origin: z.enum(['preset', 'gemini']),
  contentVersion: identifier,
});
const sessionSchema = z.strictObject({
  save: z.strictObject({
    schemaVersion: z.literal(1),
    contentVersion: identifier,
    runId: identifier,
    locale: z.enum(locales),
    sceneId: identifier,
    phase: z.enum(['decision', 'consequences', 'ended']),
    decisions: z.array(decisionSchema),
  }),
  reading: z.strictObject({ beat: z.int().min(0), paragraphs: z.int().min(1) }).nullable(),
  proposalActionId: identifier.nullable(),
});

function readingBeats(catalog: Catalog, save: SaveV1) {
  const scene = findScene(catalog, save.sceneId);
  if (save.phase !== 'decision' || !scene) return [];

  const { facts } = deriveWorld(catalog, save.decisions);
  const memory = findSceneMemory(catalog, scene.id, facts);
  return buildSceneBeats(scene.id, save.locale, scene.script[save.locale], memory);
}

export function initialReading(catalog: Catalog, save: SaveV1): ReadingCursor | null {
  const beats = readingBeats(catalog, save);
  const first = beats[0];
  return first ? { beat: 0, paragraphs: first.paragraphs.length } : null;
}

function restoreSession(catalog: Catalog, session: SavedSession): ReadResult {
  const { save, reading, proposalActionId } = session;
  if (save.contentVersion !== catalog.version || catalog.scenes.length === 0) {
    return { status: 'incompatible' };
  }

  // Reprodueix decisions confirmades amb el mateix motor que el joc en directe.
  let replayed = newGame(catalog, save.runId, save.locale);
  let outcome: Outcome | null = null;
  for (const decision of save.decisions) {
    if (decision.contentVersion !== catalog.version) return { status: 'incompatible' };
    const current = continueAfterConsequences(catalog, replayed);
    const result = applyDecision(catalog, current, decision.sceneId, decision.actionId, decision.origin);
    if (!result.ok) return { status: 'incompatible' };
    replayed = result.save;
    outcome = { event: result.event, effects: result.effects };
  }
  if (save.phase !== 'consequences') {
    replayed = continueAfterConsequences(catalog, replayed);
    outcome = null;
  }
  if (replayed.sceneId !== save.sceneId || replayed.phase !== save.phase) {
    return { status: 'incompatible' };
  }

  if (reading) {
    const beat = readingBeats(catalog, replayed)[reading.beat];
    if (!beat || reading.paragraphs > beat.paragraphs.length) return { status: 'incompatible' };
  }
  if (proposalActionId !== null && (
    replayed.phase !== 'decision' || reading !== null || !sceneHasAction(catalog, replayed.sceneId, proposalActionId)
  )) {
    return { status: 'incompatible' };
  }

  return { status: 'ready', session: { save: replayed, reading, proposalActionId }, outcome };
}

export function readSession(catalog: Catalog, getStorage: () => Pick<Storage, 'getItem'>): ReadResult {
  let raw: string | null;
  try {
    raw = getStorage().getItem(SAVE_KEY);
  } catch {
    return { status: 'unavailable' };
  }
  if (raw === null) return { status: 'empty' };

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { status: 'incompatible' };
  }
  const parsed = sessionSchema.safeParse(payload);
  return parsed.success ? restoreSession(catalog, parsed.data) : { status: 'incompatible' };
}

export function writeSession(session: SavedSession, getStorage: () => Pick<Storage, 'setItem'>): boolean {
  try {
    getStorage().setItem(SAVE_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}
