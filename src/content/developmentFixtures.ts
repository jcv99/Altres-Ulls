import type { FourOptionResponse, SceneId } from '../types/api.js';

/** Authored UI samples only. Never present these as live model output. */
export const proposalPreviewFixtures: Record<SceneId, FourOptionResponse> = {
  terrassa: {
    requestId: 'development-terrassa-preview',
    status: 'options',
    options: [
      {
        id: 'terrassa-pactar', actionId: 'pactar_pas', title: 'Proposar de moure una taula',
        description: 'Parlar amb en Ferran per obrir una mica més el pas.',
        explanation: 'La proposta busca canviar la disposició de la terrassa amb la participació de qui la gestiona.',
        positives: ['La Laia podria tornar a passar pel seu compte.', 'En Ferran pot decidir com reorganitzar les taules.'],
        limitations: ['La terrassa perdria un lloc mentre dura el canvi.'],
        characterConsequences: [{ characterId: 'laia', text: 'Guanya autonomia en el pas.' }, { characterId: 'ferran', text: 'Ha de reorganitzar un lloc de la terrassa.' }],
      },
      {
        id: 'terrassa-acompanyar', actionId: 'acompanyar', title: 'Oferir d’acompanyar la Laia',
        description: 'Fer junts el recorregut alternatiu d’avui.',
        explanation: 'L’ajuda immediata facilita el trajecte, però no canvia l’amplada del pas per a la pròxima visita.',
        positives: ['La Laia pot arribar avui sense fer el recorregut tota sola.'],
        limitations: ['El pas entre les taules continua estret.'],
        characterConsequences: [{ characterId: 'laia', text: 'Arriba a temps amb companyia.' }],
      },
      {
        id: 'terrassa-seguir', actionId: 'seguir', title: 'Continuar el teu camí',
        description: 'No intervenir i deixar la plaça com està.',
        explanation: 'La terrassa i l’assaig mantenen el seu espai, però la dificultat de pas continua.',
        positives: ['En Ferran manté els llocs de la terrassa.', 'La Mar pot acabar l’assaig.'],
        limitations: ['La Laia haurà d’esperar o fer la volta.'],
        characterConsequences: [{ characterId: 'laia', text: 'El pas encara li resulta difícil.' }, { characterId: 'ferran', text: 'Manté la disposició actual.' }],
      },
      { id: 'write-again', title: 'Escriure una altra proposta', description: 'Torna al quadre de text i explica-ho amb altres paraules.', writeAgain: true },
    ],
  },
  concert: {
    requestId: 'development-concert-preview',
    status: 'options',
    options: [
      {
        id: 'concert-lateral', actionId: 'proposar_lateral', title: 'Convidar el públic a un lateral',
        description: 'Proposar a la Mar que el públic escolti des d’un costat.',
        explanation: 'El lateral pot deixar més espai per travessar, tot i que no tothom quedarà a prop de la música.',
        positives: ['El pas es pot travessar amb més facilitat.'], limitations: ['Una part del públic queda més lluny dels músics.'],
        characterConsequences: [{ characterId: 'laia', text: 'Té més espai per travessar.' }, { characterId: 'mar', text: 'Algunes persones l’escolten des de més lluny.' }],
      },
      {
        id: 'concert-seient', actionId: 'cedir_seient', title: 'Cedir el teu seient a la Laia',
        description: 'Oferir-li el teu lloc de primera fila.',
        explanation: 'La Laia pot quedar-se a escoltar des del teu lloc, però el pas no canvia d’amplada.',
        positives: ['La Laia pot gaudir del concert des de prop.'], limitations: ['No modifica la distribució general de la plaça.'],
        characterConsequences: [{ characterId: 'laia', text: 'Guanya un lloc per gaudir del concert.' }, { characterId: 'mar', text: 'Veu que la Laia es queda a escoltar.' }],
      },
      {
        id: 'concert-escoltar', actionId: 'escoltar', title: 'Quedar-te a escoltar',
        description: 'Gaudir del concert i sumar-te al públic.',
        explanation: 'La plaça s’omple per escoltar. L’efecte sobre el pas depèn de com va quedar ahir.',
        positives: ['La Mar té més públic i en Ferran pot servir més gent.'],
        limitations: ['Si el pas continua estret, arribar a la plaça pot costar a la Laia.'],
        characterConsequences: [{ characterId: 'mar', text: 'Guanya públic per al concert.' }, { characterId: 'ferran', text: 'Pot atendre més clientela.' }],
      },
      { id: 'write-again', title: 'Escriure una altra proposta', description: 'Torna al quadre de text i explica-ho amb altres paraules.', writeAgain: true },
    ],
  },
};
