import { createHash } from 'node:crypto';
import { readFileSync, watch } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  catalogSchema,
  locales,
  sceneTimes,
  verdicts,
  type Catalog,
  type Localized,
  type SceneTime,
  type Verdict,
} from '../src/content/catalog.ts';
import { parseScriptLines } from '../src/content/scene-audio.ts';

// Lectura i validació del contingut de content/*.csv. Format a docs/CONTRACTS.md («Contingut en CSV»).
// Columnes extres (p. ex. notes) s'ignoren. Una cel·la buida a una columna obligatòria és un error.

export const contentDir = fileURLToPath(new URL('../content/', import.meta.url));
export const contentFiles = [
  'characters', 'facts', 'situations', 'scenes', 'actions', 'effects', 'endings', 'memory',
] as const;
export type ContentFile = (typeof contentFiles)[number];
export type ContentSources = Record<ContentFile, string>;

export class CatalogError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Contingut CSV invàlid:\n- ${problems.join('\n- ')}`);
    this.name = 'CatalogError';
    this.problems = problems;
  }
}

type CsvRecord = { line: number; fields: string[] };

// RFC 4180: cometes dobles, "" escapades i salts de línia dins de cometes. Accepta BOM, CRLF
// i ';' com a separador si la capçalera no té comes (exportació d'Excel en català o castellà).
export function parseCsv(text: string): CsvRecord[] {
  const body = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const header = body.slice(0, body.search(/\r?\n|$/));
  const separator = !header.includes(',') && header.includes(';') ? ';' : ',';
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let recordLine = 1;

  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (quoted) {
      if (char === '"' && body[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        if (char === '\n') line++;
        field += char;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === separator) {
      fields.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && body[i + 1] === '\n') i++;
      fields.push(field);
      records.push({ line: recordLine, fields });
      fields = [];
      field = '';
      recordLine = ++line;
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error(`cometes sense tancar des de la línia ${recordLine}`);
  if (field !== '' || fields.length > 0) {
    fields.push(field);
    records.push({ line: recordLine, fields });
  }
  return records.filter((record) => record.fields.some((value) => value.trim() !== ''));
}

type Row = { where: string; get: (column: string) => string };

const idPattern = /^[a-z0-9_]+$/;

// Construeix el catàleg i acumula tots els errors per mostrar-los d'una vegada.
export function buildCatalog(sources: ContentSources): Catalog {
  const problems: string[] = [];
  const fail = (where: string, message: string) => problems.push(`${where}: ${message}`);

  function rows(file: ContentFile, columns: readonly string[]): Row[] {
    let records: CsvRecord[];
    try {
      records = parseCsv(sources[file]);
    } catch (error) {
      fail(`${file}.csv`, (error as Error).message);
      return [];
    }
    const [header, ...data] = records;
    if (!header) {
      fail(`${file}.csv`, 'fitxer buit');
      return [];
    }
    const names = header.fields.map((name) => name.trim());
    const missing = columns.filter((column) => !names.includes(column));
    if (missing.length) {
      fail(`${file}.csv`, `falten columnes: ${missing.join(', ')}`);
      return [];
    }
    return data.map((record) => ({
      where: `${file}.csv:${record.line}`,
      get: (column) => (record.fields[names.indexOf(column)] ?? '').trim(),
    }));
  }

  function required(row: Row, column: string): string {
    const value = row.get(column);
    if (!value) fail(row.where, `${column} és obligatori`);
    return value;
  }

  function id(row: Row, column: string, seen: Set<string>): string {
    const value = required(row, column);
    if (value && !idPattern.test(value)) fail(row.where, `${column} «${value}» només pot tenir a-z, 0-9 i _`);
    if (seen.has(value)) fail(row.where, `${column} «${value}» repetit`);
    seen.add(value);
    return value;
  }

  function text(row: Row, prefix: string, optional = false): Localized {
    const read = (locale: string) => optional ? row.get(`${prefix}_${locale}`) : required(row, `${prefix}_${locale}`);
    return { ca: read('ca'), es: read('es') };
  }

  function integer(row: Row, column: string): number {
    const value = required(row, column);
    if (value && !/^[+-]?\d+$/.test(value)) fail(row.where, `${column} «${value}» ha de ser un enter`);
    return Number(value);
  }

  function reference(row: Row, value: string, known: Set<string>, kind: string): void {
    if (value && !known.has(value)) fail(row.where, `${kind} «${value}» no existeix`);
  }

  const localizedColumns = (...prefixes: string[]) =>
    prefixes.flatMap((prefix) => locales.map((locale) => `${prefix}_${locale}`));

  const characterIds = new Set<string>();
  const characters = rows('characters', ['id', 'name', ...localizedColumns('need')]).map((row) => ({
    id: id(row, 'id', characterIds),
    name: required(row, 'name'),
    need: text(row, 'need'),
    portrait: row.get('portrait'),
  }));

  const factIds = new Set<string>();
  const facts = rows('facts', ['id', ...localizedColumns('label')]).map((row) => ({
    id: id(row, 'id', factIds),
    label: text(row, 'label'),
  }));

  const list = (row: Row, column: string) =>
    row.get(column).split('|').map((value) => value.trim()).filter(Boolean);
  const flag = (row: Row, column: string) => {
    const value = row.get(column);
    if (value && value !== '1') fail(row.where, `${column} «${value}» ha de ser 1 o buit`);
    return value === '1';
  };

  const situationIds = new Set<string>();
  const situations = rows('situations', ['id', 'characters', ...localizedColumns('title', 'place', 'description')])
    .map((row) => {
      const characterList = list(row, 'characters');
      if (!characterList.length) fail(row.where, 'characters és obligatori');
      for (const characterId of characterList) reference(row, characterId, characterIds, 'characters');
      return {
        id: id(row, 'id', situationIds),
        characterIds: characterList,
        title: text(row, 'title'),
        place: text(row, 'place'),
        description: text(row, 'description'),
      };
    });
  const defaultSituation = situations[0]?.id ?? '';
  // situation_id buit equival a la primera situació, perquè un CSV antic continuï sent vàlid.
  const situationOf = (row: Row) => {
    const value = row.get('situation_id') || defaultSituation;
    reference(row, value, situationIds, 'situation_id');
    return value;
  };

  const sceneIds = new Set<string>();
  // script_* és opcional: la pantalla el fa servir per revelar el text amb l'àudio.
  const scenes = rows('scenes', ['id', 'day', ...localizedColumns('title', 'description', 'ai_context')])
    .map((row) => {
      const time = row.get('time');
      if (time && !sceneTimes.includes(time as SceneTime)) fail(row.where, `time «${time}» ha de ser ${sceneTimes.join(', ')}`);
      return {
        id: id(row, 'id', sceneIds),
        situationId: situationOf(row),
        day: integer(row, 'day'),
        ...(time ? { time: time as SceneTime } : {}),
        title: text(row, 'title'),
        description: text(row, 'description'),
        aiContext: text(row, 'ai_context'),
        script: { ca: row.get('script_ca'), es: row.get('script_es') },
        audio: flag(row, 'audio'),
        actionIds: [] as string[],
      };
    });
  for (const situation of situations) {
    const days = scenes.filter((scene) => scene.situationId === situation.id).map((scene) => scene.day);
    if (!days.length) fail('scenes.csv', `la situació «${situation.id}» no té cap escena`);
    if (days.some((day, index) => index > 0 && day < days[index - 1])) {
      fail('scenes.csv', `els dies de «${situation.id}» han d'anar en ordre`);
    }
  }

  const actionIds = new Set<string>();
  const actionRows = rows('actions', [
    'id', 'scene_id', 'verdict', 'adds_fact',
    ...localizedColumns('label', 'observation', 'synonyms', 'outcome'),
  ]);
  const actions = actionRows.map((row) => {
    const actionId = id(row, 'id', actionIds);
    // scene_id admet diverses escenes separades per | (decisions compartides entre dies).
    const actionScenes = list(row, 'scene_id');
    if (!actionScenes.length) fail(row.where, 'scene_id és obligatori');
    for (const sceneId of actionScenes) reference(row, sceneId, sceneIds, 'scene_id');
    const sceneSituations = new Set(actionScenes.map((sceneId) => scenes.find((scene) => scene.id === sceneId)?.situationId));
    if (sceneSituations.size > 1) fail(row.where, 'totes les escenes de scene_id han de ser de la mateixa situació');
    for (const sceneId of actionScenes) scenes.find((scene) => scene.id === sceneId)?.actionIds.push(actionId);
    const verdict = required(row, 'verdict');
    if (verdict && !verdicts.includes(verdict as Verdict)) {
      fail(row.where, `verdict «${verdict}» ha de ser ${verdicts.join(', ')}`);
    }
    const addsFact = row.get('adds_fact') || undefined;
    if (addsFact) reference(row, addsFact, factIds, 'adds_fact');
    return {
      id: actionId,
      situationId: [...sceneSituations][0] ?? defaultSituation,
      sceneIds: actionScenes,
      blocks: list(row, 'blocks'),
      repeatable: flag(row, 'repeatable'),
      verdict: verdict as Verdict,
      addsFact,
      label: text(row, 'label'),
      observation: text(row, 'observation'),
      synonyms: text(row, 'synonyms'),
      outcome: text(row, 'outcome'),
      effects: [] as Catalog['actions'][number]['effects'],
    };
  });

  // blocks és simètric: si A bloqueja B, triar B també bloqueja A.
  actions.forEach((action, index) => {
    const where = actionRows[index].where;
    for (const blockedId of action.blocks) {
      const blocked = actions.find((candidate) => candidate.id === blockedId);
      if (!blocked) fail(where, `blocks «${blockedId}» no existeix`);
      else if (blocked.id === action.id) fail(where, 'una acció no es pot bloquejar a si mateixa');
      else if (blocked.situationId !== action.situationId) fail(where, `blocks «${blockedId}» és d'una altra situació`);
      else if (!blocked.blocks.includes(action.id)) blocked.blocks.push(action.id);
    }
  });

  // Cada escena necessita una opció que cap decisió anterior pugui haver exhaurit o bloquejat.
  for (const scene of scenes) {
    if (!scene.id) continue;
    const sceneActions = actions.filter((action) => action.sceneIds.includes(scene.id));
    if (!sceneActions.length) fail('actions.csv', `l'escena «${scene.id}» no té cap acció`);
    else if (!sceneActions.some((action) => action.blocks.length === 0
      && (action.repeatable || action.sceneIds.length === 1))) {
      fail('actions.csv', `l'escena «${scene.id}» necessita una acció sense blocks que sigui repeatable o només d'aquesta escena`);
    }
  }

  const memoryKeys = new Set<string>();
  const memory = rows('memory', ['scene_id', 'if_fact', ...localizedColumns('intro', 'laia')]).map((row) => {
    const sceneId = required(row, 'scene_id');
    const ifFact = required(row, 'if_fact');
    reference(row, sceneId, sceneIds, 'scene_id');
    reference(row, ifFact, factIds, 'if_fact');
    const key = `${sceneId}/${ifFact}`;
    if (memoryKeys.has(key)) fail(row.where, `variant repetida per a ${key}`);
    memoryKeys.add(key);

    const sceneIndex = scenes.findIndex((scene) => scene.id === sceneId);
    if (sceneIndex >= 0) {
      const earlierSceneIds = scenes.slice(0, sceneIndex).map((scene) => scene.id);
      if (factIds.has(ifFact) && !actions.some((action) =>
        action.addsFact === ifFact && action.sceneIds.some((id) => earlierSceneIds.includes(id)))) {
        fail(row.where, `if_fact «${ifFact}» s'ha de poder confirmar en una escena anterior`);
      }
      for (const locale of locales) {
        const lines = parseScriptLines(scenes[sceneIndex].script[locale]);
        if (lines[0]?.speaker !== 'narrator' || !lines.some((line) => line.speaker === 'laia')) {
          fail(row.where, `script_${locale} de «${sceneId}» necessita un narrador inicial i una rèplica de la Laia`);
        }
      }
    }
    return { sceneId, ifFact, intro: text(row, 'intro'), laia: text(row, 'laia') };
  });

  const effectKeys = new Set<string>();
  for (const row of rows('effects', ['action_id', 'character_id', 'delta', 'if_fact', 'delta_if_fact'])) {
    const actionId = required(row, 'action_id');
    const characterId = required(row, 'character_id');
    reference(row, actionId, actionIds, 'action_id');
    reference(row, characterId, characterIds, 'character_id');
    const situationId = actions.find((action) => action.id === actionId)?.situationId;
    const cast = situations.find((situation) => situation.id === situationId)?.characterIds ?? [];
    if (situationId && characterIds.has(characterId) && !cast.includes(characterId)) {
      fail(row.where, `character_id «${characterId}» no participa a la situació «${situationId}»`);
    }
    const key = `${actionId}/${characterId}`;
    if (effectKeys.has(key)) fail(row.where, `efecte repetit per a ${key}`);
    effectKeys.add(key);
    const ifFact = row.get('if_fact') || undefined;
    if (ifFact) reference(row, ifFact, factIds, 'if_fact');
    if (!ifFact && row.get('delta_if_fact')) fail(row.where, 'delta_if_fact necessita if_fact');
    actions.find((action) => action.id === actionId)?.effects.push({
      characterId,
      delta: integer(row, 'delta'),
      ...(ifFact ? { ifFact, deltaIfFact: integer(row, 'delta_if_fact') } : {}),
    });
  }

  const endingIds = new Set<string>();
  const priorities = new Set<string>();
  const endings = rows('endings', ['id', 'priority', 'requires_any', ...localizedColumns('title', 'text')])
    .map((row) => {
      const situationId = situationOf(row);
      const priority = integer(row, 'priority');
      if (priorities.has(`${situationId}/${priority}`)) fail(row.where, `priority ${priority} repetida a «${situationId}»`);
      priorities.add(`${situationId}/${priority}`);
      const requiresAny = list(row, 'requires_any');
      for (const fact of requiresAny) reference(row, fact, factIds, 'requires_any');
      return {
        id: id(row, 'id', endingIds),
        situationId,
        priority,
        requiresAny,
        title: text(row, 'title'),
        text: text(row, 'text', true),
      };
    })
    .sort((a, b) => a.priority - b.priority);

  if (!situations.length) fail('situations.csv', 'cal com a mínim una situació');
  if (!scenes.length) fail('scenes.csv', 'cal com a mínim una escena');
  if (!characters.length) fail('characters.csv', 'cal com a mínim un personatge');
  for (const situation of situations) {
    if (!endings.some((ending) => ending.situationId === situation.id && ending.requiresAny.length === 0)) {
      fail('endings.csv', `cal un final per defecte amb requires_any buit per a «${situation.id}»`);
    }
  }
  if (problems.length) throw new CatalogError(problems);

  const hash = createHash('sha256');
  for (const file of contentFiles) hash.update(`${file}\0${sources[file]}\0`);
  return catalogSchema.parse({
    version: hash.digest('hex').slice(0, 12),
    characters,
    facts,
    situations,
    scenes,
    memory,
    actions,
    endings,
  });
}

export function loadCatalog(dir = contentDir): Catalog {
  const sources = Object.fromEntries(contentFiles.map((file) => {
    try {
      return [file, readFileSync(join(dir, `${file}.csv`), 'utf8')];
    } catch {
      throw new CatalogError([`${file}.csv: no es pot llegir a ${dir}`]);
    }
  })) as ContentSources;
  return buildCatalog(sources);
}

// Amb watch, recarrega en desar un CSV. Si el nou contingut és invàlid, conserva l'anterior
// i mostra els errors: la partida en curs no es trenca per una edició a mitges.
export function createCatalogStore(dir = contentDir, options: { watch?: boolean } = {}) {
  let current = loadCatalog(dir);
  let timer: NodeJS.Timeout | undefined;
  const watcher = options.watch
    ? watch(dir, (_event, file) => {
      if (file && !file.endsWith('.csv')) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          const next = loadCatalog(dir);
          if (next.version !== current.version) {
            current = next;
            console.info(`Contingut recarregat (versió ${next.version})`);
          }
        } catch (error) {
          console.error((error as Error).message, '\nEs manté la versió anterior del contingut.');
        }
      }, 150);
    })
    : undefined;

  return {
    get: (): Catalog => current,
    close: () => {
      clearTimeout(timer);
      watcher?.close();
    },
  };
}
