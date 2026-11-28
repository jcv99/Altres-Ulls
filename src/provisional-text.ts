import type { Locale } from './content/catalog.ts';
import type { Verdict } from './contracts/interpret.ts';

// Text fix de la interfície. El contingut del joc (escenes, accions, personatges, fets i finals)
// és a content/*.csv i arriba a la pantalla per GET /api/catalog.

export const verdictLabels: Record<Verdict, Record<Locale, string>> = {
  good: { ca: 'Bona opció', es: 'Buena opción' },
  mixed: { ca: 'Opció amb pros i contres', es: 'Opción con pros y contras' },
  bad: { ca: 'Mala opció', es: 'Mala opción' },
};
