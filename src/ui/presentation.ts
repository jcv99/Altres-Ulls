import type { Locale } from '../content/catalog.ts';

// Presentació visual de la pantalla (retrats, colors, fitxes dels protagonistes i fons).
// El contingut que decideix el joc (escenes, accions, efectes, records i finals) arriba de
// content/*.csv via /api/catalog; aquí no s'hi repeteix cap regla.

export type CastMember = {
  id: string;
  role: string;
  intro: string;
  need: string;
  hope: string;
  quote: string;
  portrait: string;
  color: 'olive' | 'clay' | 'blue';
};

export const cast: CastMember[] = [
  {
    id: 'laia', role: 'Veïna de Lleida',
    intro: 'Li agrada moure’s per la ciutat al seu aire i no perdre’s cap concert.',
    need: 'Un itinerari accessible que pugui recórrer amb el caminador i sense dependre d’algú.',
    hope: 'Arribar a la plaça i participar-hi amb autonomia.', quote: 'Vull arribar-hi pel meu compte.',
    portrait: '/art/laia.svg', color: 'olive',
  },
  {
    id: 'ferran', role: 'Té una terrassa a la plaça',
    intro: 'Coneix el veïnat i cuida un negoci que també forma part de la vida del barri.',
    need: 'Espai per atendre la clientela i mantenir la terrassa en funcionament.',
    hope: 'Trobar una manera de conviure amb el pas de la gent.', quote: 'La plaça és de tothom; també és on treballem.',
    portrait: '/art/ferran.svg', color: 'clay',
  },
  {
    id: 'mar', role: 'Música del barri',
    intro: 'Toca amb un grup local i li encanta veure com la plaça s’omple de música.',
    need: 'Un lloc on tocar i un espai on el públic pugui quedar-se a escoltar.',
    hope: 'Compartir la música sense barrar el pas a ningú.', quote: 'M’agradaria que hi hagués lloc per a tothom.',
    portrait: '/art/mar.svg', color: 'blue',
  },
];

export const castMember = (id: string): CastMember | undefined => cast.find((member) => member.id === id);

type SceneArt = { image: string; kicker: Record<Locale, string> };

const sceneArt: Record<string, SceneArt> = {
  terrassa: {
    image: '/art/terrassa.svg',
    kicker: { ca: 'UNA TARDA A LLEIDA', es: 'UNA TARDE EN LLEIDA' },
  },
  concert: {
    image: '/art/concert.svg',
    kicker: { ca: 'L’ENDEMÀ · LA PLAÇA TORNA A TROBAR-SE', es: 'AL DÍA SIGUIENTE · LA PLAZA VUELVE A ENCONTRARSE' },
  },
};

// Una escena nova afegida només amb CSV es mostra amb el fons de la plaça.
export const artFor = (sceneId: string): SceneArt => sceneArt[sceneId] ?? sceneArt.terrassa;
