// Busca veus candidates a la biblioteca pública d'ElevenLabs per a cada personatge
// i en descarrega la mostra gratuïta (no gasta crèdits de síntesi).
// Ús: node --env-file-if-exists=.env scripts/voice-previews.ts [--per 4]
// Sortida: voice-previews/{ca,es}/{personatge}/*.mp3, candidates.json i index.html.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Gender = 'male' | 'female';
type Age = 'young' | 'middle_aged' | 'old';
type Profile = { gender: Gender; age: Age; note: string };

// Els personatges amb veu ja triada (narrador, Laia, Ferran, Mar) són a scripts/voices.json.
export const profiles: Record<string, Profile> = {
  nuria: { gender: 'female', age: 'middle_aged', note: 'Infermera de nit, cansada però amable' },
  omar: { gender: 'male', age: 'young', note: '17 anys, batxillerat, skate i grafits' },
  pep: { gender: 'male', age: 'old', note: 'Jubilat, president de l’associació de veïns' },
  aisha: { gender: 'female', age: 'young', note: 'Mare de dos fills petits, sempre amb presses' },
  toni: { gender: 'male', age: 'young', note: 'Repartidor en bici, ràpid i directe' },
  carme: { gender: 'female', age: 'old', note: 'Viu sola amb la Lluna, una gossa poruga' },
  wei: { gender: 'male', age: 'middle_aged', note: 'Botiguer de queviures, educat i pragmàtic' },
  sergi: { gender: 'male', age: 'middle_aged', note: 'Operari de neteja de la Paeria' },
  rosa: { gender: 'female', age: 'middle_aged', note: 'Bibliotecària, serena i ferma' },
  joan: { gender: 'male', age: 'middle_aged', note: 'Fa un any que viu al carrer; veu cansada, digna' },
};

const languages = ['ca', 'es'] as const;
type Lang = (typeof languages)[number];
// Castellà peninsular; el català no té filtre d'accent fiable a la biblioteca.
const accentFor: Record<Lang, string | undefined> = { ca: undefined, es: 'peninsular' };

type SharedVoice = {
  public_owner_id: string;
  voice_id: string;
  name: string;
  gender?: string;
  age?: string;
  accent?: string;
  description?: string;
  preview_url?: string;
  verified_languages?: { language: string; accent?: string; preview_url?: string }[];
};

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.error('Falta ELEVENLABS_API_KEY a .env');
  process.exit(1);
}

const perArg = process.argv.indexOf('--per');
const perCharacter = perArg > 0 ? Number(process.argv[perArg + 1]) : 4;
const outDir = 'voice-previews';

async function search(params: Record<string, string | undefined>): Promise<SharedVoice[]> {
  const query = new URLSearchParams({ page_size: '100', sort: 'usage_character_count_1y' });
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const res = await fetch(`https://api.elevenlabs.io/v1/shared-voices?${query}`, {
    headers: { 'xi-api-key': apiKey! },
  });
  if (!res.ok) throw new Error(`shared-voices ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { voices: SharedVoice[] }).voices;
}

function previewUrl(voice: SharedVoice, lang: Lang): string | undefined {
  const verified = voice.verified_languages?.find((entry) => entry.language === lang && entry.preview_url);
  return verified?.preview_url ?? voice.preview_url;
}

const slug = (text: string) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);

type Candidate = { character: string; lang: Lang; voice_id: string; public_owner_id: string; name: string; accent?: string; age?: string; description?: string; file: string };
const candidates: Candidate[] = [];

for (const lang of languages) {
  // Cada veu surt com a candidata d'un sol personatge per idioma, si el catàleg ho permet.
  const taken = new Set<string>();
  for (const [character, profile] of Object.entries(profiles)) {
    const attempts = [
      { language: lang, gender: profile.gender, age: profile.age, accent: accentFor[lang] },
      { language: lang, gender: profile.gender, age: profile.age },
      { language: lang, gender: profile.gender },
    ];
    const picked: SharedVoice[] = [];
    for (const attempt of attempts) {
      if (picked.length >= perCharacter) break;
      for (const voice of await search(attempt)) {
        if (picked.length >= perCharacter) break;
        if (taken.has(voice.voice_id) || !previewUrl(voice, lang)) continue;
        taken.add(voice.voice_id);
        picked.push(voice);
      }
    }
    const dir = join(outDir, lang, character);
    mkdirSync(dir, { recursive: true });
    for (const [index, voice] of picked.entries()) {
      const file = join(dir, `${index + 1}-${slug(voice.name)}.mp3`);
      const audio = await fetch(previewUrl(voice, lang)!);
      writeFileSync(file, Buffer.from(await audio.arrayBuffer()));
      candidates.push({
        character, lang, voice_id: voice.voice_id, public_owner_id: voice.public_owner_id,
        name: voice.name, accent: voice.accent, age: voice.age, description: voice.description, file,
      });
    }
    console.log(`${lang} ${character}: ${picked.length} candidates`);
  }
}

writeFileSync(join(outDir, 'candidates.json'), `${JSON.stringify(candidates, null, 2)}\n`);

const escape = (text = '') => text.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const sections = Object.entries(profiles).map(([character, profile]) => {
  const cols = languages.map((lang) => {
    const items = candidates.filter((c) => c.character === character && c.lang === lang).map((c, i) => `
      <li><b>${lang}-${character}-${i + 1}</b> · ${escape(c.name)} <small>(${escape(c.accent)}, ${escape(c.age)})</small><br>
      <audio controls preload="none" src="${escape(c.file.slice(outDir.length + 1))}"></audio>
      <br><small>${escape(c.description?.slice(0, 160))}</small></li>`).join('');
    return `<div><h3>${lang.toUpperCase()}</h3><ol>${items || '<li>Cap candidata</li>'}</ol></div>`;
  }).join('');
  return `<section><h2>${character} <small>${escape(profile.note)}</small></h2><div class="cols">${cols}</div></section>`;
}).join('\n');
writeFileSync(join(outDir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Veus candidates</title>
<style>body{font-family:sans-serif;max-width:1100px;margin:auto}.cols{display:grid;grid-template-columns:1fr 1fr;gap:2em}li{margin-bottom:1em}small{color:#666}</style>
<h1>Veus candidates</h1>${sections}`);
console.log(`Obre ${join(outDir, 'index.html')}`);
