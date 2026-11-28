// Tipus de l'ES module que genera `bend ending.bend -o ending.mjs`.
type BendList<T> = { $: 'Nil' } | { $: 'Con'; head: T; tail: BendList<T> };
type BendFact = { $: string };
type BendEnding = { $: 'PlacaDeixaPas' | 'PrimeraFila' | 'AcabaMusica' };

declare const Ending: {
  select_ending(facts: BendList<BendFact>): BendEnding;
};

export default Ending;
