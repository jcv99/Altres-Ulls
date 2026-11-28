import type { Verdict } from './contracts/interpret.ts';

// Text fix de la interfície. El contingut del joc (escenes, accions, personatges, fets i finals)
// és a content/*.csv i arriba a la pantalla per GET /api/catalog.

export const verdictLabels: Record<Verdict, string> = {
  good: 'Bona opció',
  mixed: 'Opció amb pros i contres',
  bad: 'Mala opció',
};
