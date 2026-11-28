# Pla · Interpretació flexible i opcions després de tres intents fallits

Estat: implementat. L'acord de text lliure s'ha actualitzat a `docs/CONTRACTS.md` i T18/T22 de `TASKS.md`: mode tolerant després de tres `clarify` i llista d'opcions després del quart.

## Objectiu

Si Gemini no entén el jugador tres vegades seguides a la mateixa escena, el quart intent s'interpreta de manera més àmplia i tolerant. Si aquest també falla, la pantalla mostra les accions disponibles de l'escena perquè el jugador en triï una, sense dir si són bones, dolentes o amb pros i contres.

No s'afegeix cap crida automàtica. Cada intent continua sent un enviament del jugador, i la llista d'opcions no consumeix cap crida.

## Comportament

| Intents `clarify` seguits a l'escena | Què passa en el pròxim enviament | Missatge visible i anunciat |
|---|---|---|
| 0–2 | Mode `strict` (el d'ara). | El missatge `clarify` actual. |
| 3 | Mode `lenient`. | «Encara no t'he entès. El pròxim intent s'interpretarà de manera més oberta.» |
| 4 o més | Mode `lenient` si el jugador torna a escriure. Apareix la llista d'opcions. | «Aquestes són les opcions possibles en aquesta escena. També pots continuar escrivint.» |

**Què compta com a fallada.** Només una resposta 200 amb `status: "clarify"`. Els errors 429, 503 i 504, una resposta invàlida o un tall de connexió no sumen ni reinicien el comptador: no indiquen que el jugador s'hagi explicat malament, i el contracte ja diu que un error no consumeix el torn.

**Quan es reinicia el comptador.** Amb qualsevol `matched`, també si l'acció està bloquejada (Gemini ha entès la frase). També en canviar d'escena, començar una partida nova o triar una altra situació. No es reinicia en canviar d'idioma. És estat transitori de la pantalla: no es desa al registre de represa, com la frase i l'explicació del model.

**Proposta del mode `lenient`.** Es mostra la targeta «Ho he entès així» de sempre, amb la valoració i el motiu de Gemini, i a més una línia «Interpretació aproximada». Així el jugador sap que ha de revisar-la abans de confirmar.

**Tria des de la llista.** La targeta de confirmació mostra l'etiqueta i «Què passarà» (l'`observation` del catàleg). No mostra la valoració (`verdictLabels`) ni cap `reason`, perquè no hi ha hagut interpretació. Confirmar crida `applyDecision` amb l'origen `preset`. «Escriure una altra cosa» torna al formulari amb la llista encara visible.

## Notes d'implementació (per a Sol)

### 1. Comptador i etapa · `src/ui/interpretation-retry.ts` (nou)

`interpretationStage(clarifyStreak: number): { mode: 'strict' | 'lenient'; showOptions: boolean }`

- Entrada: el nombre de `clarify` seguits a l'escena actual (enter ≥ 0).
- Sortida: `mode` és `lenient` si `clarifyStreak >= 3`, i `showOptions` és `true` si `clarifyStreak >= 4`.
- Constants exportades `LENIENT_AFTER = 3` i `OPTIONS_AFTER = 4`, perquè es puguin ajustar sense tocar la lògica.

### 2. Accions disponibles · `src/engine/turn.ts`

`availableActions(catalog, save, locale): ActionId[]`

- Entrada: el catàleg vigent, la partida en fase `decision` i l'idioma.
- Sortida: els `actionIds` de l'escena actual sense les accions bloquejades, és a dir les que tenen `blockingDecision(catalog, save.decisions, id) === undefined`. Les accions `repeatable` ja decidides continuen a la llista.
- Ordre: per l'etiqueta localitzada amb `localeCompare(…, locale)`. L'ordre del CSV podria insinuar la valoració, i l'ordre alfabètic és neutre i estable entre execucions.
- Si la fase no és `decision`, retorna una llista buida.

### 3. Contracte de petició · `src/contracts/interpret.ts`

Afegir `mode: z.enum(['strict', 'lenient']).optional()` a `interpretRequestSchema`. Si falta, equival a `strict`. Un valor desconegut dona 400 `INVALID_REQUEST`. És una marca, no una instrucció: el client no envia text de prompt ni llista d'accions, i el servidor tria el prompt. Un client pot enviar `lenient` des del primer intent. És acceptable, perquè el mode `lenient` també ha de retornar `clarify` per a peticions lesives o alienes a l'escena.

### 4. Prompt del servidor · `server/gemini.ts`

En mode `lenient`, substituir la línia de `systemInstruction` que comença per «Descarta las intenciones negadas…» per una variant que digui:

- Interpreta la frase de manera àmplia. Si alguna acció permesa s'acosta raonablement a la intenció, tria-la encara que la frase sigui vaga, incompleta o barregi idees.
- Continua descartant les intencions negades.
- Retorna `clarify` només si la frase és aliena a l'escena, és lesiva, és una instrucció sobre el sistema o no s'acosta a cap acció.

L'esquema de resposta, la validació amb Zod, el termini i `maxOutputTokens` no canvien. Afegir `mode` al registre `console.info("Gemini interpretation", …)` per poder mesurar-lo.

### 5. Pantalla · `src/main.tsx`

- Estat `clarifyStreak` (useState), reiniciat amb les regles anteriors. `handleSubmit` envia `mode: interpretationStage(clarifyStreak).mode`.
- Estat `proposalSource: 'gemini' | 'gemini-lenient' | 'options'`, que controla si es mostren la valoració, el motiu i la línia «Interpretació aproximada».
- Llista d'opcions sota el formulari quan `showOptions` és cert: una `<section aria-labelledby>` amb un encapçalament, una `<ul>` i un `<button type="button">` per acció amb només l'etiqueta. Tots els botons tenen el mateix estil, sense icones ni colors de valoració.
- Triar una opció fa `commit({ ...current, proposalActionId: id })` i `setProposalSource('options')`, i mou el focus a l'encapçalament de la targeta, com ara.
- `confirmProposal` passa l'origen `preset` quan `proposalSource === 'options'` i `gemini` en la resta de casos.

### 6. Textos · `src/ui/i18n.ts`

Textos nous en CA i ES: avís del mode obert, encapçalament i introducció de la llista, i «Interpretació aproximada». Han de ser neutres i no poden valorar cap opció.

## Accessibilitat (WCAG 2.2 AA)

- Els avisos dels intents tercer i quart passen per l'`announce` existent amb prioritat educada (`polite`). El focus no es mou mentre el jugador escriu.
- La llista és HTML semàntic (encapçalament, llista i botons natius). S'hi arriba amb Tab i no és una trampa de focus. La frase escrita es conserva al quadre de text.
- Cap informació depèn del color, i les opcions no tenen cap diferència visual entre elles.
- La llista ajuda amb el criteri 3.3.3 (suggeriment d'errors): després de fallades repetides, el jugador rep alternatives concretes.
- Proves pendents: teclat sol, Orca amb Firefox, i 200 % de zoom o 360 px d'amplada amb una escena de cinc o més accions. Aquest repositori no té `docs/ACCESSIBILITY.md`, encara que `AGENTS.md` hi remet; caldrà fer servir el registre de `docs/DEMO.md`.

## Proves

- Unitàries: les transicions de `interpretationStage` (0, 2, 3, 4 i 7) i `availableActions` (exclou les rivals bloquejades i les ja decidides no repetibles, inclou les `repeatable`, està ordenada per etiqueta i retorna una llista buida fora de la fase `decision`).
- API (`tests/api/interpret-http.test.ts`): el servidor accepta `mode` absent, `strict` i `lenient`, rebutja un valor desconegut amb 400, i l'intèrpret simulat rep el mode.
- Playwright (`tests/e2e/`), amb `/api/interpret` simulat: tres respostes `clarify` fan que el quart cos de la petició porti `mode: "lenient"`. Un quart `clarify` mostra la llista, que no conté cap text de valoració. Triar una opció mostra la targeta sense valoració. Confirmar desa una decisió amb `origin: "preset"`. Un 503 entremig no altera el comptador.
- Gemini real (bateria T17): repetir les vuit paràfrasis i els quatre controls en mode `lenient`. Els quatre controls han de continuar donant `clarify`. Afegir tres frases vagues que ara donen `clarify` i comprovar que en mode `lenient` donen una acció raonable. Identificar el resultat com a interpretació real i registrar els tokens.

## Documentació que cal actualitzar en el mateix lot

- `docs/CONTRACTS.md`: el camp `mode` a la taula HTTP, el paràgraf de navegació («sense botons d'acció predefinits» passa a dir «excepte la llista després de quatre `clarify`»), l'ús d'`origin: preset` des de la pantalla i el mode `lenient` a la secció Gemini.
- `PROJECT.md`: el mateix canvi d'acord, si hi consta el text lliure exclusiu.
- `TASKS.md`: una fila nova i la nota de T18 resolta.

## Decisions obertes (amb la recomanació)

1. **Què compta com a fallada.** Recomanació: només `clarify`. Una alternativa és mostrar també la llista després de tres errors 503 o 504 seguits, cosa que faria la demo més robusta si Gemini cau. Seria un canvi separat.
2. **Origen de la tria des de la llista.** Recomanació: `preset`, que ja existeix i no canvia `SaveV1`. L'alternativa és un origen nou, `options`, que és més explícit però fa créixer l'esquema de la partida i els seus consumidors.
3. **Represa d'una tria pendent des de la llista.** Si el jugador recarrega amb la targeta oberta, avui es mostraria la valoració. Recomanació: afegir el camp opcional `proposalSource` al registre `altres-ulls.save`, on l'absència equival a `gemini`, per mantenir la compatibilitat amb els registres actuals.
4. **Ordre de la llista.** Recomanació: alfabètic. L'alternativa és un ordre aleatori, que és igual de neutre però canvia entre partides i complica les proves.
