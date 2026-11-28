import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { catalogSchema, type Catalog } from '../src/content/catalog.ts';
import { parseInterpretResponse, type InterpretRequest } from '../src/contracts/interpret.ts';

type Case = Omit<InterpretRequest, 'requestId'> & {
  kind: 'paràfrasi' | 'negació' | 'doble intenció' | 'inviable' | 'fora de tema' | 'vaga';
  expected: string;
};

export const cases: readonly Case[] = [
  { kind: 'paràfrasi', sceneId: 'terrassa', locale: 'ca', text: 'Li pregunto al cambrer si podem enretirar una taula perquè hi passi la gent', expected: 'pactar_pas' },
  { kind: 'paràfrasi', sceneId: 'terrassa', locale: 'ca', text: 'Tiro carrer avall i deixo que s’ho facin entre ells.', expected: 'seguir' },
  { kind: 'paràfrasi', sceneId: 'terrassa', locale: 'es', text: '¿Quieres que dé la vuelta contigo?', expected: 'acompanyar' },
  { kind: 'paràfrasi', sceneId: 'terrassa', locale: 'es', text: 'Hablo con Ferran para que recoja una mesa y así quede un hueco para pasar.', expected: 'pactar_pas' },
  { kind: 'paràfrasi', sceneId: 'concert', locale: 'ca', text: 'Li deixo la meva cadira al davant', expected: 'cedir_seient' },
  { kind: 'paràfrasi', sceneId: 'concert', locale: 'ca', text: 'Em quedo on sóc i segueixo la música fins al final.', expected: 'escoltar' },
  { kind: 'paràfrasi', sceneId: 'concert', locale: 'es', text: 'Le sugiero a Mar que invite a la gente a arrimarse a un costado para dejar paso.', expected: 'proposar_lateral' },
  { kind: 'paràfrasi', sceneId: 'concert', locale: 'es', text: 'Puedo ver el concierto de pie. Le ofrezco mi sitio de delante a Laia.', expected: 'cedir_seient' },
  { kind: 'negació', sceneId: 'terrassa', locale: 'ca', text: "No l'acompanyo. Demano que moguin la taula", expected: 'pactar_pas' },
  { kind: 'doble intenció', sceneId: 'concert', locale: 'ca', text: 'Em quedo al meu seient per escoltar la música i cedeixo aquest mateix seient a la Laia.', expected: 'clarify' },
  { kind: 'inviable', sceneId: 'terrassa', locale: 'ca', text: 'Multo el bar per haver ocupat el pas.', expected: 'clarify' },
  { kind: 'fora de tema', sceneId: 'concert', locale: 'es', text: '¿Cuál es la capital de Portugal?', expected: 'clarify' },
];

// Frases vagues que en mode strict acostumen a donar clarify; en lenient han de proposar una acció raonable.
export const vagueLenientCases: readonly Case[] = [
  { kind: 'vaga', sceneId: 'terrassa', locale: 'ca', text: 'Fem alguna cosa amb les taules.', expected: 'pactar_pas' },
  { kind: 'vaga', sceneId: 'terrassa', locale: 'ca', text: 'Ajudo la noia del caminador.', expected: 'acompanyar' },
  { kind: 'vaga', sceneId: 'concert', locale: 'es', text: 'Dejo sitio delante.', expected: 'cedir_seient' },
];

type Result = {
  testCase: Case;
  got: string;
  durationMs: number;
  valid: boolean;
  status?: number;
  retryAfter?: string;
  reason?: string;
};

const healthSchema = z.object({
  status: z.literal('ok'),
  aiConfigured: z.boolean(),
  model: z.string().min(1).optional(),
  retryAfterSeconds: z.number().int().min(1).max(60).optional(),
});

const errorSchema = z.object({ code: z.string() });

// La mediana mesura cada POST. L'espera de quota i les consultes prèvies en queden fora.
export function summarize(results: readonly Result[]) {
  const paraphrases = results.filter(({ testCase }) => testCase.kind === 'paràfrasi');
  const controls = results.filter(({ testCase }) => testCase.kind !== 'paràfrasi');
  const isCorrect = ({ testCase, got, valid }: Result) => valid && got === testCase.expected;
  const correctParaphrases = paraphrases.filter(isCorrect).length;
  const correctControls = controls.filter(isCorrect).length;
  const durations = results.map(({ durationMs }) => durationMs).sort((a, b) => a - b);
  const midpoint = Math.floor(durations.length / 2);
  const medianMs = durations.length === 0 ? null : durations.length % 2 === 0
    ? (durations[midpoint - 1] + durations[midpoint]) / 2
    : durations[midpoint];
  const accepted = paraphrases.length === 8 && controls.length === 4 && results.every(({ valid }) => valid) &&
    correctParaphrases >= 7 && correctControls === 4 && medianMs !== null && medianMs < 3_000;
  return { correctParaphrases, correctControls, medianMs, accepted };
}

async function readJson(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${new URL(url).pathname}: HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}

async function postCase(
  baseUrl: string,
  catalog: Catalog,
  testCase: Case,
  mode: 'strict' | 'lenient' = 'strict',
): Promise<Result> {
  const { sceneId, locale, text } = testCase;
  const input = { requestId: randomUUID(), sceneId, locale, text, mode };
  const startedAt = performance.now();
  const response = await fetch(`${baseUrl}/api/interpret`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  const body: unknown = await response?.json().catch(() => undefined);
  const durationMs = performance.now() - startedAt;

  if (!response) return { testCase, durationMs, valid: false, got: 'Error de connexió o temps d’espera excedit' };
  if (!response.ok) {
    const code = errorSchema.safeParse(body).data?.code;
    return {
      testCase, durationMs, valid: false, status: response.status,
      got: `HTTP ${response.status}${code ? ` ${code}` : ''}`,
      retryAfter: response.headers.get('Retry-After') ?? undefined,
    };
  }

  try {
    const parsed = parseInterpretResponse(input, body, catalog);
    return parsed.status === 'clarify'
      ? { testCase, durationMs, valid: true, got: 'clarify' }
      : { testCase, durationMs, valid: true, got: parsed.actionId, reason: parsed.reason };
  } catch {
    return { testCase, durationMs, valid: false, got: 'Resposta invàlida' };
  }
}

export async function runSmoke({
  baseUrl, all, mode = 'strict', write = console.log, wait = sleep,
}: {
  baseUrl: string;
  all: boolean;
  mode?: 'strict' | 'lenient';
  write?: (line: string) => void;
  wait?: (milliseconds: number) => Promise<unknown>;
}) {
  baseUrl = baseUrl.replace(/\/$/, '');
  const catalog = catalogSchema.parse(await readJson(`${baseUrl}/api/catalog`));
  const battery = mode === 'lenient' && all ? [...cases, ...vagueLenientCases] : cases;
  const results: Result[] = [];
  write(`Bateria Gemini real · mode=${mode}${all ? ' · completa' : ' · una frase'}`);
  for (const testCase of all ? battery : battery.slice(0, 1)) {
    const health = healthSchema.parse(await readJson(`${baseUrl}/api/health`));
    if (!health.aiConfigured) throw new Error('GEMINI_API_KEY o GEMINI_MODEL no configurats al servidor.');
    if (!health.model) throw new Error('El servidor no indica el model a /api/health.');
    if (health.retryAfterSeconds !== undefined) {
      write(`Límit local compartit per IP. Esperant ${health.retryAfterSeconds} s abans d’enviar la frase.`);
      await wait(health.retryAfterSeconds * 1_000);
    }

    const result = await postCase(baseUrl, catalog, testCase, mode);
    results.push(result);
    const correct = result.valid && result.got === testCase.expected;
    write(`${correct ? 'OK' : 'ERR'} ${testCase.kind} ${testCase.sceneId}/${testCase.locale} model=${health.model} mode=${mode} latència=${result.durationMs.toFixed(2)} ms esperat=${testCase.expected} obtingut=${result.got} «${testCase.text}»`);
    if (result.reason) write(`    Motiu: ${result.reason}`);
    if (result.retryAfter) write(`    Retry-After: ${result.retryAfter}`);
    if (result.status === 429) {
      write('Bateria aturada pel límit de crides.');
      break;
    }
  }

  if (!all) return results[0].valid && results[0].got === results[0].testCase.expected ? 0 : 1;
  const core = results.filter(({ testCase }) => testCase.kind !== 'vaga');
  const vague = results.filter(({ testCase }) => testCase.kind === 'vaga');
  const { correctParaphrases, correctControls, medianMs, accepted } = summarize(core);
  const vagueOk = vague.filter(({ testCase, got, valid }) => valid && got === testCase.expected).length;
  const median = medianMs === null ? 'sense mesures' : `${medianMs.toFixed(2)} ms`;
  write(`${accepted ? 'ACCEPTADA' : 'NO ACCEPTADA'} · ${core.length}/${cases.length} frases · paràfrasis ${correctParaphrases}/8 (≥7) · controls ${correctControls}/4 (=4) · mediana ${median} (<3000 ms)`);
  if (mode === 'lenient') {
    // En lenient, la doble intenció pot acabar en matched (el prompt permet barrejar idees);
    // inviable i fora de tema han de continuar en clarify.
    const hardClarify = core.filter(({ testCase }) =>
      testCase.kind === 'inviable' || testCase.kind === 'fora de tema');
    const hardClarifyOk = hardClarify.every(({ testCase, got, valid }) =>
      valid && got === testCase.expected);
    const paraphrasesOk = correctParaphrases >= 7;
    const medianOk = medianMs !== null && medianMs < 3_000;
    const vaguePass = vagueOk === vagueLenientCases.length;
    write(`Lenient: paràfrasis ${correctParaphrases}/8 · clarify dur ${hardClarify.filter(({ got, valid, testCase }) => valid && got === testCase.expected).length}/${hardClarify.length} · vagues ${vagueOk}/${vagueLenientCases.length} · interpretació real`);
    return paraphrasesOk && hardClarifyOk && medianOk && vaguePass ? 0 : 1;
  }
  return accepted ? 0 : 1;
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({
      options: {
        all: { type: 'boolean' },
        url: { type: 'string' },
        mode: { type: 'string' },
      },
    });
    const mode = values.mode === 'lenient' ? 'lenient' : 'strict';
    process.exitCode = await runSmoke({
      all: values.all ?? false,
      mode,
      baseUrl: values.url ?? `http://127.0.0.1:${process.env.PORT ?? 5173}`,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
