import type { Locale } from '../content/catalog.ts';

// Presentació visual de la pantalla (retrats, colors, fitxes dels protagonistes i fons).
// El contingut que decideix el joc (escenes, accions, efectes, records i finals) arriba de
// content/*.csv via /api/catalog; aquí no s'hi repeteix cap regla.

type LocalizedText = Record<Locale, string>;

export type CastMember = {
  id: string;
  role: LocalizedText;
  intro: LocalizedText;
  need: LocalizedText;
  hope: LocalizedText;
  quote: LocalizedText;
  portrait: string;
  color: 'olive' | 'clay' | 'blue';
};

export const cast: CastMember[] = [
  {
    id: 'laia',
    role: { ca: 'Veïna de Lleida', es: 'Vecina de Lleida' },
    intro: {
      ca: 'Li agrada moure’s per la ciutat al seu aire i no perdre’s cap concert.',
      es: 'Le gusta moverse por la ciudad a su aire y no perderse ningún concierto.',
    },
    need: {
      ca: 'Un itinerari accessible que pugui recórrer amb el caminador i sense dependre d’algú.',
      es: 'Un itinerario accesible que pueda recorrer con el andador y sin depender de nadie.',
    },
    hope: {
      ca: 'Arribar a la plaça i participar-hi amb autonomia.',
      es: 'Llegar a la plaza y participar con autonomía.',
    },
    quote: { ca: 'Vull arribar-hi pel meu compte.', es: 'Quiero llegar por mi cuenta.' },
    portrait: '/art/laia.svg',
    color: 'olive',
  },
  {
    id: 'ferran',
    role: { ca: 'Té una terrassa a la plaça', es: 'Tiene una terraza en la plaza' },
    intro: {
      ca: 'Coneix el veïnat i cuida un negoci que també forma part de la vida del barri.',
      es: 'Conoce al vecindario y cuida un negocio que también forma parte de la vida del barrio.',
    },
    need: {
      ca: 'Espai per atendre la clientela i mantenir la terrassa en funcionament.',
      es: 'Espacio para atender a la clientela y mantener la terraza en funcionamiento.',
    },
    hope: {
      ca: 'Trobar una manera de conviure amb el pas de la gent.',
      es: 'Encontrar una manera de convivir con el paso de la gente.',
    },
    quote: {
      ca: 'La plaça és de tothom; també és on treballem.',
      es: 'La plaza es de todos; también es donde trabajamos.',
    },
    portrait: '/art/ferran.svg',
    color: 'clay',
  },
  {
    id: 'mar',
    role: { ca: 'Música del barri', es: 'Música del barrio' },
    intro: {
      ca: 'Toca amb un grup local i li encanta veure com la plaça s’omple de música.',
      es: 'Toca con un grupo local y le encanta ver cómo la plaza se llena de música.',
    },
    need: {
      ca: 'Un lloc on tocar i un espai on el públic pugui quedar-se a escoltar.',
      es: 'Un lugar donde tocar y un espacio donde el público pueda quedarse a escuchar.',
    },
    hope: {
      ca: 'Compartir la música sense barrar el pas a ningú.',
      es: 'Compartir la música sin bloquear el paso a nadie.',
    },
    quote: {
      ca: 'M’agradaria que hi hagués lloc per a tothom.',
      es: 'Me gustaría que hubiera sitio para todos.',
    },
    portrait: '/art/mar.svg',
    color: 'blue',
  },
];

export const castMember = (id: string): CastMember | undefined => cast.find((member) => member.id === id);

const colors: CastMember['color'][] = ['olive', 'clay', 'blue'];

// Personatges sense fitxa (afegits només amb CSV): color segons la posició a la situació, sense retrat.
export const lookFor = (
  id: string,
  index: number,
): { color: CastMember['color']; portrait?: string; role?: LocalizedText } => {
  const member = castMember(id);
  return member ?? { color: colors[Math.max(0, index) % colors.length] };
};

type SceneArt = { image: string; kicker?: LocalizedText };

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

// Una escena nova afegida només amb CSV es mostra amb un fons genèric de dia o de capvespre.
export const artFor = (sceneId: string, time?: string): SceneArt =>
  sceneArt[sceneId] ?? { image: time === 'vespre' || time === 'nit' ? '/art/final.svg' : '/art/terrassa.svg' };
