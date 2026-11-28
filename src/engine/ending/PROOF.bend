import Base
import ./LAWS.bend as Laws
import ./ending.bend as E

# Cada prova reescriu les crides a E.has pel valor de la hipòtesi;
# després E.pick redueix fins a l'epíleg esperat.

def Laws.pas_obert_wins(facts, h):
  %Equal.sym(Bool, E.has(facts, E.PasObert{}), True{}, h) : {E.pick(Bool.or(_, E.has(facts, E.PublicLateral{})), E.has(facts, E.SeientCedit{})) == E.PlacaDeixaPas{} : E.Ending}
  {==}

def or_true(b: Bool) -> {Bool.or(b, True{}) == True{} : Bool}:
  match b:
    case False{}:
      {==}
    case True{}:
      {==}

def Laws.public_lateral_wins(facts, h):
  %Equal.sym(Bool, E.has(facts, E.PublicLateral{}), True{}, h) : {E.pick(Bool.or(E.has(facts, E.PasObert{}), _), E.has(facts, E.SeientCedit{})) == E.PlacaDeixaPas{} : E.Ending}
  %Equal.sym(Bool, Bool.or(E.has(facts, E.PasObert{}), True{}), True{}, or_true(E.has(facts, E.PasObert{}))) : {E.pick(_, E.has(facts, E.SeientCedit{})) == E.PlacaDeixaPas{} : E.Ending}
  {==}

def Laws.seient_without_pas(facts, p, l, s):
  %Equal.sym(Bool, E.has(facts, E.PasObert{}), False{}, p) : {E.pick(Bool.or(_, E.has(facts, E.PublicLateral{})), E.has(facts, E.SeientCedit{})) == E.PrimeraFila{} : E.Ending}
  %Equal.sym(Bool, E.has(facts, E.PublicLateral{}), False{}, l) : {E.pick(_, E.has(facts, E.SeientCedit{})) == E.PrimeraFila{} : E.Ending}
  %Equal.sym(Bool, E.has(facts, E.SeientCedit{}), True{}, s) : {E.pick(False{}, _) == E.PrimeraFila{} : E.Ending}
  {==}

def Laws.otherwise_music(facts, p, l, s):
  %Equal.sym(Bool, E.has(facts, E.PasObert{}), False{}, p) : {E.pick(Bool.or(_, E.has(facts, E.PublicLateral{})), E.has(facts, E.SeientCedit{})) == E.AcabaMusica{} : E.Ending}
  %Equal.sym(Bool, E.has(facts, E.PublicLateral{}), False{}, l) : {E.pick(_, E.has(facts, E.SeientCedit{})) == E.AcabaMusica{} : E.Ending}
  %Equal.sym(Bool, E.has(facts, E.SeientCedit{}), False{}, s) : {E.pick(False{}, _) == E.AcabaMusica{} : E.Ending}
  {==}

def Laws.pactar_then_cedir():
  {==}

def Laws.empty_music():
  {==}

def Laws.cedir_then_pactar():
  {==}

def Laws.repeated_seient():
  {==}

def Laws.irrelevant_facts_music():
  {==}
