import type { Locale } from '../content/catalog.ts';

// Presentació visual de la pantalla (retrats, colors, fitxes dels protagonistes i fons).
// El contingut que decideix el joc (escenes, accions, efectes, records i finals) arriba de
// content/*.csv via /api/catalog; aquí no s'hi repeteix cap regla.

type LocalizedText = Record<Locale, string>;

export type CastMember = {
  id: string;
  name: string;
  role: LocalizedText;
  intro: LocalizedText;
  need: LocalizedText;
  hope: LocalizedText;
  quote: LocalizedText;
  color: 'olive' | 'clay' | 'blue';
};

// Cada perfil de la galeria es resol per l’identificador del catàleg i ofereix
// en català i castellà el resum, les necessitats, l’expectativa i una cita del personatge.
export const cast: CastMember[] = [
  {
    id: 'laia',
    name: 'Laia',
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
    name: 'Ferran',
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
    name: 'Mar',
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
  {
    id: 'nuria',
    name: 'Núria',
    role: { ca: 'Infermera de nit', es: 'Enfermera de noche' },
    intro: {
      ca: 'Infermera de nit a l\'hospital Arnau de Vilanova; de dia necessita dormir i un carrer tranquil.',
      es: 'Enfermera de noche en el hospital Arnau de Vilanova; de día necesita dormir y una calle tranquila.',
    },
    need: {
      ca: 'Unes hores de silenci per descansar abans de la guàrdia.',
      es: 'Unas horas de silencio para descansar antes de la guardia.',
    },
    hope: {
      ca: 'Acordar amb el veïnat uns horaris que permetin fer vida al carrer i descansar.',
      es: 'Acordar con el vecindario unos horarios que permitan hacer vida en la calle y descansar.',
    },
    quote: {
      ca: 'Només necessito unes hores de silenci.',
      es: 'Solo necesito unas horas de silencio.',
    },
    color: 'olive',
  },
  {
    id: 'omar',
    name: 'Omar',
    role: { ca: 'Estudiant de batxillerat', es: 'Estudiante de bachillerato' },
    intro: {
      ca: 'Té disset anys, estudia batxillerat i busca llocs on trobar-se amb els amics, patinar i pintar.',
      es: 'Tiene diecisiete años, estudia bachillerato y busca sitios donde quedar con sus amigos, patinar y pintar.',
    },
    need: {
      ca: 'Espais on els joves puguin trobar-se i dedicar temps al que els agrada.',
      es: 'Espacios donde los jóvenes puedan quedar y dedicar tiempo a lo que les gusta.',
    },
    hope: {
      ca: 'Que el veïnat escolti les seves idees i compti amb els joves a l’hora de decidir.',
      es: 'Que el vecindario escuche sus ideas y cuente con los jóvenes a la hora de decidir.',
    },
    quote: {
      ca: 'Ningú no m’ha preguntat mai què pinto, només on he pintat.',
      es: 'Nadie me ha preguntado nunca qué pinto, solo dónde he pintado.',
    },
    color: 'clay',
  },
  {
    id: 'pep',
    name: 'Pep',
    role: { ca: 'President de l’associació de veïns', es: 'Presidente de la asociación de vecinos' },
    intro: {
      ca: 'Jubilat i president de l\'associació de veïns; vol un barri cuidat on la gent gran pugui caminar segura.',
      es: 'Jubilado y presidente de la asociación de vecinos; quiere un barrio cuidado donde la gente mayor pueda caminar segura.',
    },
    need: {
      ca: 'Carrers segurs i llocs per seure durant el passeig.',
      es: 'Calles seguras y sitios donde sentarse durante el paseo.',
    },
    hope: {
      ca: 'Que el veïnat pugui posar-se d’acord sobre com compartir els espais del barri.',
      es: 'Que el vecindario pueda ponerse de acuerdo sobre cómo compartir los espacios del barrio.',
    },
    quote: {
      ca: 'A la parada hem penjat un mapa de l’Eix perquè els veïns hi escriguin propostes.',
      es: 'En el puesto hemos colgado un mapa del Eix para que los vecinos escriban propuestas.',
    },
    color: 'blue',
  },
  {
    id: 'aisha',
    name: 'Aisha',
    role: { ca: 'Mare de dos infants', es: 'Madre de dos hijos' },
    intro: {
      ca: 'Mare de dos fills petits; necessita camins segurs, parcs nets i arribar a temps a la feina.',
      es: 'Madre de dos hijos pequeños; necesita caminos seguros, parques limpios y llegar a tiempo al trabajo.',
    },
    need: {
      ca: 'Acompanyar els fills a l’escola per un camí segur i sense haver de fer volta.',
      es: 'Acompañar a sus hijos al colegio por un camino seguro y sin tener que dar un rodeo.',
    },
    hope: {
      ca: 'Que els infants puguin jugar al parc i moure’s pel barri amb confiança.',
      es: 'Que los niños puedan jugar en el parque y moverse por el barrio con confianza.',
    },
    quote: {
      ca: 'La Nora veu un gos tan gran sense corretja i es queda glaçada.',
      es: 'Nora ve un perro tan grande sin correa y se queda helada.',
    },
    color: 'olive',
  },
  {
    id: 'toni',
    name: 'Toni',
    role: { ca: 'Repartidor en bicicleta', es: 'Repartidor en bicicleta' },
    intro: {
      ca: 'Repartidor en bicicleta; cobra per comanda i necessita moure\'s ràpid per la ciutat.',
      es: 'Repartidor en bicicleta; cobra por pedido y necesita moverse rápido por la ciudad.',
    },
    need: {
      ca: 'Rutes segures i directes per entregar les comandes a temps.',
      es: 'Rutas seguras y directas para entregar los pedidos a tiempo.',
    },
    hope: {
      ca: 'Fer el repartiment sense posar en risc la gent que va a peu.',
      es: 'Hacer el reparto sin poner en riesgo a la gente que va a pie.',
    },
    quote: {
      ca: 'És que tinc una comanda que caduca en tres minuts…',
      es: 'Es que tengo un pedido que caduca en tres minutos…',
    },
    color: 'clay',
  },
  {
    id: 'carme',
    name: 'Carme',
    role: { ca: 'Passeja amb la Lluna', es: 'Pasea con Lluna' },
    intro: {
      ca: 'Viu sola amb la Lluna, una gossa gran i poruga; necessita espais on passejar-la.',
      es: 'Vive sola con Lluna, una perra grande y miedosa; necesita espacios donde pasearla.',
    },
    need: {
      ca: 'Un lloc tranquil on la Lluna pugui moure’s sense espantar-se.',
      es: 'Un lugar tranquilo donde Lluna pueda moverse sin asustarse.',
    },
    hope: {
      ca: 'Compartir el parc de manera que les famílies i els animals hi estiguin a gust.',
      es: 'Compartir el parque de forma que las familias y los animales estén a gusto.',
    },
    quote: {
      ca: 'Mira-la, només a aquesta hora s’atreveix a córrer.',
      es: 'Mírala, solo a esta hora se atreve a correr.',
    },
    color: 'blue',
  },
  {
    id: 'wei',
    name: 'Wei',
    role: { ca: 'Botiguer del barri', es: 'Tendero del barrio' },
    intro: {
      ca: 'Té una botiga de queviures oberta fins tard; el negoci familiar depèn de la clientela del barri.',
      es: 'Tiene una tienda de comestibles abierta hasta tarde; el negocio familiar depende de la clientela del barrio.',
    },
    need: {
      ca: 'Poder rebre el gènere i mantenir lliure l’entrada de la botiga.',
      es: 'Poder recibir la mercancía y mantener despejada la entrada de la tienda.',
    },
    hope: {
      ca: 'Mantenir viva la botiga sense destorbar el descans ni el pas del veïnat.',
      es: 'Mantener viva la tienda sin perturbar el descanso ni el paso del vecindario.',
    },
    quote: {
      ca: 'Si no descarrego ara, demà tindré les prestatgeries buides.',
      es: 'Si no descargo ahora, mañana tendré las estanterías vacías.',
    },
    color: 'olive',
  },
  {
    id: 'sergi',
    name: 'Sergi',
    role: { ca: 'Operari de neteja', es: 'Operario de limpieza' },
    intro: {
      ca: 'Operari de neteja de la Paeria; vol fer bé la feina i que el carrer no s\'embruti cada nit.',
      es: 'Operario de limpieza de la Paeria; quiere hacer bien su trabajo y que la calle no se ensucie cada noche.',
    },
    need: {
      ca: 'Accés als contenidors i prou temps per fer la ronda.',
      es: 'Acceso a los contenedores y tiempo suficiente para hacer la ronda.',
    },
    hope: {
      ca: 'Que el veïnat ajudi a mantenir nets els carrers i els parcs que comparteix.',
      es: 'Que el vecindario ayude a mantener limpias las calles y los parques que comparte.',
    },
    quote: {
      ca: 'Tinc vint minuts per a tot aquest carrer i aquest racó se me’n menja quaranta.',
      es: 'Tengo veinte minutos para toda esta calle y este rincón se me come cuarenta.',
    },
    color: 'clay',
  },
  {
    id: 'rosa',
    name: 'Rosa',
    role: { ca: 'Bibliotecària', es: 'Bibliotecaria' },
    intro: {
      ca: 'Bibliotecària; vol que la biblioteca sigui oberta a tothom i també un lloc tranquil per estudiar.',
      es: 'Bibliotecaria; quiere que la biblioteca esté abierta a todo el mundo y sea también un lugar tranquilo para estudiar.',
    },
    need: {
      ca: 'Un ambient prou tranquil perquè qui hi ve pugui llegir o estudiar.',
      es: 'Un ambiente lo bastante tranquilo para que quien venga pueda leer o estudiar.',
    },
    hope: {
      ca: 'Que cadascú trobi el seu lloc a la biblioteca, vingui pel motiu que vingui.',
      es: 'Que cada persona encuentre su sitio en la biblioteca, sea cual sea su motivo para venir.',
    },
    quote: {
      ca: 'La biblioteca és de tothom: dels qui estudien i dels qui venen a llegir el diari.',
      es: 'La biblioteca es de todos: de los que estudian y de los que vienen a leer el periódico.',
    },
    color: 'blue',
  },
  {
    id: 'joan',
    name: 'Joan',
    role: { ca: 'Veí de Lleida', es: 'Vecino de Lleida' },
    intro: {
      ca: 'Fa un any que viu al carrer; busca escalfor, dignitat i un lloc d\'on no el facin fora.',
      es: 'Hace un año que vive en la calle; busca calor, dignidad y un lugar de donde no lo echen.',
    },
    need: {
      ca: 'Un lloc a recer on pugui descansar i refer-se del fred.',
      es: 'Un lugar resguardado donde pueda descansar y reponerse del frío.',
    },
    hope: {
      ca: 'Poder participar en les converses que l’afecten i que el tractin com un veí més.',
      es: 'Poder participar en las conversaciones que le afectan y que lo traten como a un vecino más.',
    },
    quote: {
      ca: 'Podeu parlar de mi amb mi, eh?',
      es: '¿Podéis hablar de mí conmigo, eh?',
    },
    color: 'olive',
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
