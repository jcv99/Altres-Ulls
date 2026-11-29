import Base

# Model aïllat d'AccessibleDialog (docs/ACCESSIBILITY.md, «Mètode i entorn»).
# Inici elegible: gest principal que comença al fons i no s'ha cancel·lat.
# El diàleg es tanca si el gest és elegible i també acaba al fons.

def should_dismiss(eligible_start: Bool, ends_outside: Bool) -> Bool:
  Bool.and(eligible_start, ends_outside)

law dismisses_when_both_are_true:
  {should_dismiss(True{}, True{}) == True{} : Bool}

def dismisses_when_both_are_true():
  {==}

law stays_open_when_ending_inside:
  {should_dismiss(True{}, False{}) == False{} : Bool}

def stays_open_when_ending_inside():
  {==}

law stays_open_when_start_is_ineligible:
  {should_dismiss(False{}, True{}) == False{} : Bool}

def stays_open_when_start_is_ineligible():
  {==}

law stays_open_when_both_are_false:
  {should_dismiss(False{}, False{}) == False{} : Bool}

def stays_open_when_both_are_false():
  {==}
