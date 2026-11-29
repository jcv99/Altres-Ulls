// Genera amb ElevenLabs (eleven_v3) els clips de totes les escenes a content/{escena}/{locale}/.
// Les veus surten de scripts/voices.json (personatge → { ca, es }).
// Ús: node --env-file-if-exists=.env scripts/narrate.ts [--dry] [--scene id] [--locale ca|es] [--force] [--concurrency 3]
// Conseqüències: afegiu --consequences i, opcionalment, --action id en comptes de --scene.
// Els clips que ja existeixen no es tornen a generar (excepte amb --force), així es pot reprendre.
// Quan una escena té tots els clips en CA i ES, posa audio=1 a content/scenes.csv.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { contentDir, loadCatalog } from '../server/content.ts';
import { locales, type Locale } from '../src/content/catalog.ts';
import { buildSceneBeats } from '../src/content/scene-audio.ts';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const dry = flag('dry');
const force = flag('force');
const consequences = flag('consequences');
const onlyAction = option('action');
const onlyScene = option('scene');
const onlyLocale = option('locale') as Locale | undefined;
const concurrency = Number(option('concurrency') ?? 3);
const modelId = 'eleven_v3';
const voicesFile = 'scripts/voices.json';
const voices = JSON.parse(readFileSync(voicesFile, 'utf8')) as Record<string, Record<Locale, string>>;
const consequencesDir = join(dirname(contentDir), 'public', 'narrator', 'consequences');

if ((consequences && flag('scene')) || (!consequences && flag('action')) || (flag('action') && !onlyAction)
  || (flag('locale') && (!onlyLocale || !locales.includes(onlyLocale)))
  || !Number.isSafeInteger(concurrency) || concurrency < 1) {
  console.error('Filtres de narració invàlids: --scene per a escenes, --action per a conseqüències, --locale ca|es i --concurrency ≥ 1.');
  process.exit(1);
}

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey && !dry) {
  console.error('Falta ELEVENLABS_API_KEY a .env');
  process.exit(1);
}

type Job = { id: string; locale: Locale; speaker: string; voiceId: string; text: string; file: string };

const catalog = loadCatalog();
const selectedLocales = locales.filter((locale) => !onlyLocale || locale === onlyLocale);
const jobs: Job[] = [];
const missingVoices = new Set<string>();
const scenesTouched = new Set<string>();

function enqueue(id: string, locale: Locale, speaker: string, text: string, file: string): boolean {
  if (existsSync(file) && !force) return false;
  const voiceId = voices[speaker]?.[locale];
  if (!voiceId) {
    missingVoices.add(`${speaker}/${locale}`);
    return false;
  }
  jobs.push({ id, locale, speaker, voiceId, text, file });
  return true;
}

if (consequences) {
  if (onlyAction && !catalog.actions.some((action) => action.id === onlyAction)) {
    console.error(`Acció desconeguda: ${onlyAction}`);
    process.exit(1);
  }
  for (const action of catalog.actions) {
    if (onlyAction && action.id !== onlyAction) continue;
    for (const locale of selectedLocales) {
      // La gravació correspon literalment a l'observació visible de l'acció confirmada.
      enqueue(action.id, locale, 'narrator', action.observation[locale], join(consequencesDir, locale, `${action.id}.mp3`));
    }
  }
} else {
  for (const scene of catalog.scenes) {
    if (onlyScene && scene.id !== onlyScene) continue;
    for (const locale of selectedLocales) {
      for (const beat of buildSceneBeats(scene.id, locale, scene.script[locale], undefined, true)) {
        const file = join(contentDir, beat.src!.slice('/audio/'.length));
        if (enqueue(scene.id, locale, beat.speaker, beat.paragraphs.join('\n'), file)) scenesTouched.add(scene.id);
      }
    }
  }
}

const chars = jobs.reduce((sum, job) => sum + job.text.length, 0);
console.log(`${jobs.length} clips pendents, ${chars} caràcters (${modelId}).`);
if (missingVoices.size) console.log(`Sense veu (no es generen): ${[...missingVoices].sort().join(', ')}`);
if (dry) process.exit(0);

async function synthesize(job: Job): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${job.voiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': apiKey!, 'content-type': 'application/json' },
        body: JSON.stringify({ text: job.text, model_id: modelId, language_code: job.locale }),
      },
    );
    if (res.ok) {
      mkdirSync(dirname(job.file), { recursive: true });
      writeFileSync(job.file, Buffer.from(await res.arrayBuffer()));
      return;
    }
    const body = await res.text();
    // 429 (cua o límit de concurrència) i 5xx es reintenten; la resta és un error real.
    if ((res.status === 429 || res.status >= 500) && attempt < 6) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      continue;
    }
    throw new Error(`${job.id}/${job.locale}/${job.speaker}: ${res.status} ${body}`);
  }
}

let done = 0;
const failures: string[] = [];
const queue = [...jobs];
await Promise.all(Array.from({ length: concurrency }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    try {
      await synthesize(job);
      done++;
      console.log(`[${done}/${jobs.length}] ${relative(consequences ? consequencesDir : contentDir, job.file)}`);
    } catch (error) {
      failures.push((error as Error).message);
      console.error((error as Error).message);
      // Sense crèdits o clau invàlida: no té sentit continuar amb la cua.
      if (/quota_exceeded|invalid_api_key|401/.test((error as Error).message)) queue.length = 0;
    }
  }
}));

// Marca audio=1 a les escenes que ja tenen tots els clips en tots dos idiomes.
if (!consequences) {
  const scenesPath = join(contentDir, 'scenes.csv');
  let csv = readFileSync(scenesPath, 'utf8');
  for (const scene of catalog.scenes.filter((candidate) => scenesTouched.has(candidate.id) && !candidate.audio)) {
    const complete = locales.every((locale) =>
      buildSceneBeats(scene.id, locale, scene.script[locale], undefined, true)
        .every((beat) => existsSync(join(contentDir, beat.src!.slice('/audio/'.length)))));
    if (!complete) continue;
    // Les cinc primeres columnes (id,situation_id,day,time,audio) no porten cometes.
    csv = csv.replace(new RegExp(`^(${scene.id},[^,\\n]*,[^,\\n]*,[^,\\n]*,)(?=,)`, 'm'), '$11');
  }
  writeFileSync(scenesPath, csv);
}

console.log(`Fet: ${done} clips. Errors: ${failures.length}.`);
if (failures.length) process.exit(1);
