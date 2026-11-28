import type { Locale, SceneMemory } from './catalog.ts';

// Guió de scenes.csv → clips a content/{escena}/{locale}/.
// Els fitxers segueixen l'ordre del guió després d'ajuntar els narradors inicials:
// 01_narrador_inici, 02_laia, 03_ferran, 04_mar, 05_narrador_final.
// Els paràgrafs d'un mateix clip es mostren tots de cop quan comença la rèplica.

export type ScriptBeat = {
  speaker: string;
  paragraphs: string[];
  src: string | null;
};

const CLIP_FILES = [
  '01_narrador_inici.mp3',
  '02_laia.mp3',
  '03_ferran.mp3',
  '04_mar.mp3',
  '05_narrador_final.mp3',
] as const;

export function parseScriptLines(script: string): { speaker: string; text: string }[] {
  const lines: { speaker: string; text: string }[] = [];
  for (const raw of script.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^\[part:\d+\]$/i.test(line)) continue;
    const match = line.match(/^\[([a-z0-9_]+)\]\s*(.*)$/i);
    if (!match) continue;
    const text = match[2].trim();
    if (!text) continue;
    lines.push({ speaker: match[1].toLowerCase(), text });
  }
  return lines;
}

// Uneix només els narradors del començament en un sol clip; conserva els paràgrafs separats.
function mergeIntroNarration(
  lines: { speaker: string; text: string }[],
): { speaker: string; paragraphs: string[] }[] {
  const beats: { speaker: string; paragraphs: string[] }[] = [];
  for (const line of lines) {
    const last = beats.at(-1);
    const stillIntro = beats.length > 0 && beats.every((beat) => beat.speaker === 'narrator');
    if (last && stillIntro && last.speaker === 'narrator' && line.speaker === 'narrator') {
      last.paragraphs.push(line.text);
    } else {
      beats.push({ speaker: line.speaker, paragraphs: [line.text] });
    }
  }
  return beats;
}

export function buildSceneBeats(
  sceneId: string,
  locale: Locale,
  script: string,
  memory?: SceneMemory,
): ScriptBeat[] {
  const merged = mergeIntroNarration(parseScriptLines(script));
  const beats: ScriptBeat[] = merged.map((beat, index) => ({
    ...beat,
    src: `/audio/${sceneId}/${locale}/${CLIP_FILES[index] ?? CLIP_FILES.at(-1)!}`,
  }));
  if (memory) {
    const laiaIndex = beats.findIndex((beat) => beat.speaker === 'laia');
    const paragraphs = (text: string) => text.split(/\r?\n(?:[ \t]*\r?\n)+/);
    // Text de variant; clip base mentrestant (encara no hi ha TTS per a cada record).
    // src es conserva perquè el concert no quedi mut a l'entrada ni a la Laia.
    const introSrc = beats[0]?.src ?? null;
    const laiaSrc = laiaIndex >= 0 ? beats[laiaIndex]?.src ?? null : null;
    beats[0] = { speaker: 'narrator', paragraphs: paragraphs(memory.intro[locale]), src: introSrc };
    if (laiaIndex >= 0) {
      beats[laiaIndex] = { speaker: 'laia', paragraphs: paragraphs(memory.laia[locale]), src: laiaSrc };
    }
  }
  return beats;
}

export function speakerLabel(
  speaker: string,
  locale: Locale,
  characterName: (id: string) => string | undefined,
): string {
  if (speaker === 'narrator') return locale === 'es' ? 'Narrador' : 'Narrador';
  return characterName(speaker) ?? speaker;
}

// Quants paràgrafs del clip actiu cal mostrar. Tots de cop (el 1r i el 2n junts).
export function unlockedParagraphs(
  total: number,
  _currentTime?: number,
  _duration?: number,
): number {
  return Math.max(0, total);
}
