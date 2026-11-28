import { z } from 'zod';

// Catàleg de contingut compartit per motor, servidor i pantalla. El servidor el construeix
// a partir dels CSV de content/ (server/content.ts) i el serveix a GET /api/catalog.
// Tots els identificadors són text: afegir escenes, accions o personatges només toca els CSV.

export const locales = ['ca', 'es'] as const;
export type Locale = (typeof locales)[number];

export const verdicts = ['good', 'mixed', 'bad'] as const;
export type Verdict = (typeof verdicts)[number];

const localized = z.strictObject({ ca: z.string(), es: z.string() });
export type Localized = z.infer<typeof localized>;

const characterSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  need: localized,
  portrait: z.string(),
});

const factSchema = z.strictObject({ id: z.string(), label: localized });

// actionIds conserva l'ordre de actions.csv. L'ordre de les escenes és l'ordre de la partida.
// script és el guió per parts ([narrator], [laia]…); buit si l'escena no en té.
const sceneSchema = z.strictObject({
  id: z.string(),
  day: z.number().int(),
  title: localized,
  description: localized,
  aiContext: localized,
  script: localized,
  actionIds: z.array(z.string()),
});

const memorySchema = z.strictObject({
  sceneId: z.string(),
  ifFact: z.string(),
  intro: localized,
  laia: localized,
});

// Si ifFact és present i ja s'ha produït, s'aplica deltaIfFact en lloc de delta.
const effectSchema = z.strictObject({
  characterId: z.string(),
  delta: z.number().int(),
  ifFact: z.string().optional(),
  deltaIfFact: z.number().int().optional(),
});

// label i observation es mostren a la pantalla; synonyms i outcome només van al prompt de Gemini.
const actionSchema = z.strictObject({
  id: z.string(),
  sceneId: z.string(),
  verdict: z.enum(verdicts),
  addsFact: z.string().optional(),
  label: localized,
  observation: localized,
  synonyms: localized,
  outcome: localized,
  effects: z.array(effectSchema),
});

// Ordenats per prioritat. Un requiresAny buit fa de final per defecte.
const endingSchema = z.strictObject({
  id: z.string(),
  priority: z.number().int(),
  requiresAny: z.array(z.string()),
  title: localized,
  text: localized,
});

export const catalogSchema = z.strictObject({
  version: z.string(),
  characters: z.array(characterSchema),
  facts: z.array(factSchema),
  scenes: z.array(sceneSchema),
  memory: z.array(memorySchema),
  actions: z.array(actionSchema),
  endings: z.array(endingSchema),
});

export type Catalog = z.infer<typeof catalogSchema>;
export type CharacterDef = Catalog['characters'][number];
export type SceneDef = Catalog['scenes'][number];
export type SceneMemory = Catalog['memory'][number];
export type ActionDef = Catalog['actions'][number];
export type EndingDef = Catalog['endings'][number];

export const findScene = (catalog: Catalog, id: string): SceneDef | undefined =>
  catalog.scenes.find((scene) => scene.id === id);

export const findSceneMemory = (
  catalog: Catalog,
  sceneId: string,
  facts: readonly string[],
): SceneMemory | undefined =>
  catalog.memory.find((variant) => variant.sceneId === sceneId && facts.includes(variant.ifFact));

export const findAction = (catalog: Catalog, id: string): ActionDef | undefined =>
  catalog.actions.find((action) => action.id === id);

export const factLabel = (catalog: Catalog, id: string, locale: Locale): string =>
  catalog.facts.find((fact) => fact.id === id)?.label[locale] ?? id;

export const sceneHasAction = (catalog: Catalog, sceneId: string, actionId: string): boolean =>
  findScene(catalog, sceneId)?.actionIds.includes(actionId) ?? false;
