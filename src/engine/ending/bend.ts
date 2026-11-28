// Prova aïllada: selectEnding(facts) compilat des de Bend 2. El motor de la demo és el de TypeScript.
// Regenerar amb `npm run bend:ending` després de canviar ending.bend.
import Ending from './ending.mjs';

export const factIds = [
  'pas_obert',
  'volta_compartida',
  'pas_pendent',
  'public_lateral',
  'seient_cedit',
  'concert_segueix',
] as const;
export type FactId = (typeof factIds)[number];

export type EndingId = 'placa_deixa_pas' | 'primera_fila' | 'acaba_musica';

const bendFact: Record<FactId, string> = {
  pas_obert: 'PasObert',
  volta_compartida: 'VoltaCompartida',
  pas_pendent: 'PasPendent',
  public_lateral: 'PublicLateral',
  seient_cedit: 'SeientCedit',
  concert_segueix: 'ConcertSegueix',
};

const endingId = {
  PlacaDeixaPas: 'placa_deixa_pas',
  PrimeraFila: 'primera_fila',
  AcabaMusica: 'acaba_musica',
} as const satisfies Record<string, EndingId>;

type BendList = { $: 'Nil' } | { $: 'Con'; head: { $: string }; tail: BendList };

export function selectEndingBend(facts: readonly FactId[]): EndingId {
  const list = facts.reduceRight<BendList>(
    (tail, fact) => ({ $: 'Con', head: { $: bendFact[fact] }, tail }),
    { $: 'Nil' },
  );
  return endingId[Ending.select_ending(list).$];
}
