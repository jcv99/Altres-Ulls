import Base

# Prova aïllada amb Bend 2 de selectEnding(facts) (docs/CONTRACTS.md, «Final»).
# Entrada: els fets acumulats de la partida, en qualsevol ordre.
# Sortida: l'epíleg. Prioritat: pas_obert o public_lateral guanyen sempre,
# després seient_cedit, i la resta acaba amb la música.

type Fact is Data:
  PasObert{}
  VoltaCompartida{}
  PasPendent{}
  PublicLateral{}
  SeientCedit{}
  ConcertSegueix{}

type Ending is Data:
  PlacaDeixaPas{}
  PrimeraFila{}
  AcabaMusica{}

def Fact.tag(f: Fact) -> U32:
  match f:
    case PasObert{}:
      0
    case VoltaCompartida{}:
      1
    case PasPendent{}:
      2
    case PublicLateral{}:
      3
    case SeientCedit{}:
      4
    case ConcertSegueix{}:
      5

def has(facts: +List<Fact>, +f: Fact) -> Bool:
  match facts:
    case Nil{}:
      False{}
    case Con{h, t}:
      Bool.or(U32.is_eq(Fact.tag(h), Fact.tag(f)), has(t, f))

def pick(opened: Bool, seat: Bool) -> Ending:
  match opened:
    case True{}:
      PlacaDeixaPas{}
    case False{}:
      match seat:
        case True{}:
          PrimeraFila{}
        case False{}:
          AcabaMusica{}

def select_ending(+facts: +List<Fact>) -> Ending:
  pick(Bool.or(has(facts, PasObert{}), has(facts, PublicLateral{})), has(facts, SeientCedit{}))
