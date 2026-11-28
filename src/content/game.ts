import type { ActionId, SceneId } from '../types/api.js';

export type Character = {
  id: 'laia' | 'ferran' | 'mar';
  name: string;
  role: string;
  intro: string;
  need: string;
  hope: string;
  quote: string;
  portrait: string;
  color: string;
};

export const characters: Character[] = [
  {
    id: 'laia', name: 'Laia', role: 'Veïna de Lleida',
    intro: 'Li agrada moure’s per la ciutat al seu aire i no perdre’s cap concert.',
    need: 'Un itinerari accessible que pugui recórrer amb el caminador i sense dependre d’algú.',
    hope: 'Arribar a la plaça i participar-hi amb autonomia.', quote: 'Vull arribar-hi pel meu compte.',
    portrait: '/art/laia.svg', color: 'olive',
  },
  {
    id: 'ferran', name: 'Ferran', role: 'Té una terrassa a la plaça',
    intro: 'Coneix el veïnat i cuida un negoci que també forma part de la vida del barri.',
    need: 'Espai per atendre la clientela i mantenir la terrassa en funcionament.',
    hope: 'Trobar una manera de conviure amb el pas de la gent.', quote: 'La plaça és de tothom; també és on treballem.',
    portrait: '/art/ferran.svg', color: 'clay',
  },
  {
    id: 'mar', name: 'Mar', role: 'Música del barri',
    intro: 'Toca amb un grup local i li encanta veure com la plaça s’omple de música.',
    need: 'Un lloc on tocar i un espai on el públic pugui quedar-se a escoltar.',
    hope: 'Compartir la música sense barrar el pas a ningú.', quote: 'M’agradaria que hi hagués lloc per a tothom.',
    portrait: '/art/mar.svg', color: 'blue',
  },
];

export type Action = { id: ActionId; title: string; description: string; scene: SceneId };

export const actions: Action[] = [
  { id: 'pactar_pas', title: 'Parlar amb en Ferran', description: 'Proposar de moure una taula per obrir el pas.', scene: 'terrassa' },
  { id: 'acompanyar', title: 'Acompanyar la Laia', description: 'Fer junts el recorregut alternatiu.', scene: 'terrassa' },
  { id: 'seguir', title: 'Continuar el teu camí', description: 'Deixar la situació com està i seguir endavant.', scene: 'terrassa' },
  { id: 'proposar_lateral', title: 'Proposar un lateral', description: 'Convidar el públic a escoltar des d’un costat.', scene: 'concert' },
  { id: 'cedir_seient', title: 'Cedir el teu seient', description: 'Oferir a la Laia el teu lloc de primera fila.', scene: 'concert' },
  { id: 'escoltar', title: 'Quedar-te a escoltar', description: 'Gaudir del concert a la plaça.', scene: 'concert' },
];

export const scenes = {
  terrassa: {
    day: 'Dia 1 · Tarda', location: 'Plaça de Sant Joan · La terrassa',
    title: 'Un pas entre les taules',
    intro: 'El sol de tarda escalfa la plaça. Les taules de la terrassa gairebé arriben fins al pas de vianants.',
    image: '/art/terrassa.svg',
    memory: '',
    testimonies: [
      { characterId: 'laia', text: 'Amb el caminador em costa passar entre les cadires. Vull trobar el meu camí.' },
      { characterId: 'ferran', text: 'Si movem una taula, perdem un lloc. Però podem parlar-ne.' },
      { characterId: 'mar', text: 'Estem assajant aquí. Tant de bo quedés espai per passar i per escoltar.' },
    ],
  },
  concert: {
    day: 'Dia 2 · Vespre', location: 'Plaça de Sant Joan · El concert',
    title: 'La plaça s’omple de música',
    intro: 'La plaça torna a ser plena. El públic s’acosta a l’escenari i el pas entre les cadires és estret.',
    image: '/art/concert.svg',
    testimonies: [
      { characterId: 'laia', text: 'Avui he pogut arribar fins aquí tota sola.' },
      { characterId: 'ferran', text: 'Hi ha molta gent. Amb una mica d’espai puc continuar atenent la terrassa.' },
      { characterId: 'mar', text: 'Quedeu-vos a escoltar! Potser podem trobar lloc sense ocupar tot el pas.' },
    ],
  },
} satisfies Record<SceneId, {
  day: string; location: string; title: string; intro: string; image: string; memory?: string;
  testimonies: Array<{ characterId: Character['id']; text: string }>;
}>;

export type Outcome = {
  observation: string;
  reactions: Record<Character['id'], string>;
  effects: Record<Character['id'], number>;
  fact: string;
};

/** Development-only scripted outcomes mirror the canonical examples in docs/CONTRACTS.md. */
export const developmentOutcomes: Record<ActionId, Outcome> = {
  pactar_pas: {
    observation: 'En Ferran retira una taula. La Laia torna a passar sola i la Mar conserva el lloc d’assaig.',
    reactions: { laia: 'He pogut passar tota sola. Gràcies per haver-ho parlat.', ferran: 'Ara hi ha una taula menys. Haurem d’organitzar-nos millor.', mar: 'Encara tenim lloc per assajar.' },
    effects: { laia: 2, ferran: -1, mar: 0 }, fact: 'pas_obert',
  },
  acompanyar: {
    observation: 'La Laia accepta fer la volta amb tu. Arriba a temps, però el pas estret continua igual.',
    reactions: { laia: 'Gràcies per acompanyar-me avui. M’agradaria poder fer-ho sola.', ferran: 'La terrassa es queda tal com era.', mar: 'Hem pogut acabar l’assaig.' },
    effects: { laia: 1, ferran: 0, mar: 0 }, fact: 'volta_compartida',
  },
  seguir: {
    observation: 'La Laia espera fins que pot fer la volta. En Ferran manté les taules i la Mar acaba l’assaig.',
    reactions: { laia: 'Avui he hagut d’esperar i fer la volta.', ferran: 'Hem mantingut els llocs de la terrassa.', mar: 'Hem pogut acabar de tocar.' },
    effects: { laia: -1, ferran: 1, mar: 0 }, fact: 'pas_pendent',
  },
  proposar_lateral: {
    observation: 'La Mar convida el públic a un lateral. Es pot travessar millor, però una part del públic queda lluny.',
    reactions: { laia: 'Ara puc travessar amb més espai.', ferran: 'La terrassa continua accessible per servir.', mar: 'Algunes persones m’escolten des de més lluny.' },
    effects: { laia: 1, ferran: 0, mar: -1 }, fact: 'public_lateral',
  },
  cedir_seient: {
    observation: 'Cedeixes a la Laia el teu seient de primera fila. L’amplada del pas no canvia.',
    reactions: { laia: 'Des d’aquí gaudeixo molt de la música.', ferran: 'La terrassa continua plena.', mar: 'M’alegra que la Laia es quedi a escoltar.' },
    effects: { laia: 1, ferran: 0, mar: 1 }, fact: 'seient_cedit',
  },
  escoltar: {
    observation: 'Et quedes al concert. La Mar té més públic i en Ferran serveix més gent.',
    reactions: { laia: 'El pas continua estret; em costa arribar fins a la plaça.', ferran: 'Avui hi ha molta gent a la terrassa.', mar: 'Gràcies per quedar-te a escoltar!' },
    effects: { laia: 0, ferran: 1, mar: 1 }, fact: 'concert_segueix',
  },
};

