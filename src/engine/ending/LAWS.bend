import Base
import ./ending.bend as E

# Prioritat de la secció «Final» de docs/CONTRACTS.md.

# pas_obert obre la plaça, sigui quin sigui la resta de fets.
law pas_obert_wins:
  for facts: +List<E.Fact>
  for h: {E.has(facts, E.PasObert{}) == True{} : Bool}
  {E.select_ending(facts) == E.PlacaDeixaPas{} : E.Ending}

# public_lateral també obre la plaça.
law public_lateral_wins:
  for facts: +List<E.Fact>
  for h: {E.has(facts, E.PublicLateral{}) == True{} : Bool}
  {E.select_ending(facts) == E.PlacaDeixaPas{} : E.Ending}

# Sense pas, el seient cedit porta a la primera fila.
law seient_without_pas:
  for facts: +List<E.Fact>
  for p: {E.has(facts, E.PasObert{}) == False{} : Bool}
  for l: {E.has(facts, E.PublicLateral{}) == False{} : Bool}
  for s: {E.has(facts, E.SeientCedit{}) == True{} : Bool}
  {E.select_ending(facts) == E.PrimeraFila{} : E.Ending}

# El cas restant acaba amb la música.
law otherwise_music:
  for facts: +List<E.Fact>
  for p: {E.has(facts, E.PasObert{}) == False{} : Bool}
  for l: {E.has(facts, E.PublicLateral{}) == False{} : Bool}
  for s: {E.has(facts, E.SeientCedit{}) == False{} : Bool}
  {E.select_ending(facts) == E.AcabaMusica{} : E.Ending}

# pactar_pas → cedir_seient: Laia té seient, però guanya el pas.
law pactar_then_cedir:
  {E.select_ending([E.PasObert{}, E.SeientCedit{}]) == E.PlacaDeixaPas{} : E.Ending}

# Regressions concretes per a llistes buides, ordenació i repeticions.
law empty_music:
  {E.select_ending([]) == E.AcabaMusica{} : E.Ending}

law cedir_then_pactar:
  {E.select_ending([E.SeientCedit{}, E.PasObert{}]) == E.PlacaDeixaPas{} : E.Ending}

law repeated_seient:
  {E.select_ending([E.SeientCedit{}, E.SeientCedit{}]) == E.PrimeraFila{} : E.Ending}

law irrelevant_facts_music:
  {E.select_ending([E.VoltaCompartida{}, E.PasPendent{}, E.ConcertSegueix{}]) == E.AcabaMusica{} : E.Ending}
