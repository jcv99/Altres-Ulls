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
    color: 'blue',
  },
];

export const castMember = (id: string): CastMember | undefined => cast.find((member) => member.id === id);

const colors: CastMember['color'][] = ['olive', 'clay', 'blue'];
const illustratedCharacters = new Set([
  'laia', 'ferran', 'mar', 'nuria', 'omar', 'pep', 'aisha', 'toni', 'carme', 'wei', 'sergi', 'rosa', 'joan',
]);

// El retrat s’associa a l’identificador del personatge; una il·lustració el mostra de cos sencer
// i un retall quadrat en mostra la cara en diàlegs i reaccions. Els identificadors sense art
// mantenen el color assignat per posició. Els retrats visuals no canvien la versió del catàleg.
export const lookFor = (
  id: string,
  index: number,
): { color: CastMember['color']; portrait?: string; avatar?: string; role?: LocalizedText } => {
  const member = castMember(id);
  const art = illustratedCharacters.has(id) ? `/art/characters/${id}` : undefined;
  return {
    color: member?.color ?? colors[Math.max(0, index) % colors.length],
    role: member?.role,
    portrait: art ? `${art}.webp` : undefined,
    avatar: art ? `${art}-avatar.webp` : undefined,
  };
};

type SceneArt = { image: string; kicker?: LocalizedText };

const illustratedSituations = new Set([
  'placa', 'nit_carrer', 'gossos_parc', 'vorera_rapida', 'contenidors', 'grafits',
  'skate_placa', 'revetlla', 'porta_escola', 'biblioteca', 'hort_solar',
]);
const sceneKickers = new Map<string, LocalizedText>([
  ['terrassa', { ca: 'UNA TARDA A LLEIDA', es: 'UNA TARDE EN LLEIDA' }],
  ['concert', { ca: 'L’ENDEMÀ · LA PLAÇA TORNA A TROBAR-SE', es: 'AL DÍA SIGUIENTE · LA PLAZA VUELVE A ENCONTRARSE' }],
]);

// El fons s’escull per situació i es manté al llarg dels torns. L’identificador de l’escena
// només determina el subtítol. Les situacions sense fons propi fan servir el de la plaça.
export const artFor = (situationId: string, sceneId?: string): SceneArt => ({
  image: `/art/backgrounds/${illustratedSituations.has(situationId) ? situationId : 'placa'}.webp`,
  kicker: sceneId === undefined ? undefined : sceneKickers.get(sceneId),
});
