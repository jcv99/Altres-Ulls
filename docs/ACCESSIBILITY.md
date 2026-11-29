# Accessibilitat · auditoria i registre de conformitat

**Altres Ulls / Convivència en joc** · norma de referència: **WCAG 2.2** (nivells A i AA com a
objectiu obligatori, AAA com a millora) · audited: **28 de novembre de 2026**.

Aquest document és el registre de conformitat del projecte. Descriu, criteri per criteri, què s'ha
verificat, amb quina evidència i què queda pendent. **No afirma conformitat completa amb WCAG 2.2 AA**:
hi ha criteris que no s'han pogut comprovar amb tecnologia d'assistència real i cap auditoria manual
substitueix la prova amb persones usuàries.

Estats possibles: `PASS` · `FAIL` · `NOT APPLICABLE` · `NOT TESTED` · `PENDING IMPLEMENTATION` · `BLOCKED`.

> **Revisió auditada.** Les referències de línia apunten a la revisió del 28/11 (arbre de treball
> abans de la reorganització posterior de `src/main.tsx` i de la fusió pendent del 29/11). Quan el
> fitxer es mou, busqueu el selector o el component, no el número de línia.

---

## 1. Mètode i entorn

Tots els diàlegs modals comparteixen la regla de tancament d'`AccessibleDialog`. El component rep un gest del punter i comprova la posició a l'inici i al final respecte dels límits del diàleg. Un clic o toc principal completament al fons crida `onDismiss` i el focus torna al control d'obertura. Els gestos que comencen o acaben dins i els gestos cancel·lats mantenen el diàleg obert. A la confirmació de partida nova, tancar el diàleg conserva la partida desada.

Les proves de Playwright comproven el tancament, els gestos que travessen el límit del diàleg i la restauració del focus al navegador.

| Element | Detall |
|---|---|
| Base de codi | `src/main.tsx` (pantalla), `src/ui/accessibility/*` (ajustos, diàlegs, anunciador), `src/ui/narration.ts` i `src/ui/NarrationControls.tsx` (àudio i veu), `src/ui/i18n.ts` (textos CA/ES), `src/accessibility.css` (capa d'accessibilitat sobre `src/styles.css`) |
| Màquina | Fedora Linux 45, Node 24, Chromium 158 (`/usr/bin/chromium-browser`), Playwright 1.65, `@axe-core/playwright` 4.14 |
| Automatitzat | `npm run check` (TypeScript), `npm test` (proves de Node), `npm run build`, `npm run test:a11y` (Playwright + axe) |
| Mesurament de contrast | Mida en temps d'execució: cada element de text es captura dues vegades, normalment i amb tot el text forçat a transparent. La diferença dona els píxels dibuixats del glif i la variant transparent dona **el fons realment pintat** al darrere. Per tant el contrast es mesura sobre la il·lustració de fons, cosa que axe-core no pot avaluar (ho deixa com a «incomplete»). Mida aplicada a 12 pantalles: inici (1280 i 360 px), personatges, fitxa de personatge, situacions, escena, escena a 360 px, proposta, conseqüències, escena 2, final, ajustos. |
| Mida de text i objectius | Es recull tot el text visible amb la mida computada < 12 px i tots els controls amb caixa < 44 × 44 px (objectiu del projecte) o < 24 × 24 px (mínim WCAG 2.2). |
| Manual | Partida completa amb teclat i sense àudio, revisió de focus, revisió d'orden de lectura, revisió de la seqüència de focus dins i fora dels diàlegs. |
| Assistència tècnica | Orca 51.2 + Firefox 161 a Fedora (sessió de l'equip, registrada a [DEMO.md](DEMO.md#registre-de-verificació-daccessibilitat)). En aquesta auditoria **no** s'ha pogut repetir amb NVDA, VoiceOver ni dispositiu mòbil real. |

### Resultat de l'execució automatitzada

| Comprovació | Resultat |
|---|---|
| `npm run check` | Correcte |
| `npm test` | 106 / 106 proves correctes |
| `npm run build` | Correcte |
| `npm run test:a11y` | 35 / 35 proves correctes: les 29 de la suite existent (inclou les reintents de T22) i les 6 noves de regressions d'aquesta auditoria, executades per separat durant la revisió |
| Escombrades axe | 0 infraccions *serious* o *critical* a: inici, personatges (col·lapsats i oberts), situacions, escena, escena a 320 px, interpretació pendent, proposta, aclariment, fallada d'interpretació, conseqüències, final, fitxa de personatge, historial, ajustos, i l'escena amb i sense mode de lectura als temes clar, fosc, sèpia i contrast alt |
| Mesura de contrast runtime | 0 fallides en 12 pantalles (abans: 5, totes text sobre il·lustració) |
| Mida de text runtime | 0 nodes de text visible per sota de 12 px (abans: 38, entre 8 i 10 px) |
| Objectius runtime | Cap control per sota de 24 × 24 px. Les 7 caselles i els 2 botons d'opció de la finestra d'ajustos són de 24 × 24 px, dins del mínim WCAG 2.2; la fila etiquetada fa 44 px de manera que l'àrea clicable real és la fila sencera |

---

## 2. Resum per severitat

Severitat i nivell WCAG són conceptes separats: un criteri A pot ser P2 i un criteri AAA pot ser P0.

| ID | Severitat | Criteri | Defecte | Correcció | Verificació |
|---|---|---|---|---|---|
| A-01 | **P1** | 4.1.3 / 3.2 | El comptador de caràcters vivia dins de `aria-describedby` del camp de proposta: cada pulsació de tecla feia que el lector de pantalla repetís la descripció del camp | `src/main.tsx:923` (es treu `proposal-meta` de la descripció), `src/main.tsx:925` (el comptador queda `aria-hidden`), `src/ui/i18n.ts:98,272` (el límit de 280 caràcters passa al nom accessible del camp) | `tests/e2e/readability.spec.ts:64` |
| A-02 | **P1** | 1.4.3 | L'etiqueta del lloc («LLEIDA · 41°37′ N») es pintava damunt de la il·lustració: **1,3:1** mesurats a 360 px | `src/accessibility.css` (`.art-stamp` rep superfície opaca `var(--surface)`, mida llegible i sense rotació) | `tests/e2e/readability.spec.ts:115` i mesura runtime |
| A-03 | **P1** | 1.4.3 | El text de necessitat de cada personatge a les conseqüències era de **4,34:1** i **4,49:1** (es demana 4,5:1) | `src/accessibility.css` (`.reaction-card > p` passa a `var(--muted)`) | Mesura runtime: 0 fallides |
| A-04 | **P2** | 1.4.4 (llegibilitat) | 38 textos essencials entre 8 i 10 px (botons «Obre per conèixer-la millor», «Començar», «Enviar proposta», «DIA 1 · TARDA», rol de cada personatge, «Augmenta +2») | `src/accessibility.css` (sòla de mida de l'etiqueta aplicada a `.card-more`, `.response-send`, `.day-pill`, `.reaction-person small`, `.effect`) | `tests/e2e/readability.spec.ts:89` i mesura runtime: 0 nodes |
| A-05 | **P2** | 2.5.8 | Les caselles i els botons d'opció dels ajustos eren de **16 × 16 px** | `src/accessibility.css` (`.accessibility-check input` passa a 1,5 rem = 24 px, el mínim de WCAG 2.2) | `tests/e2e/readability.spec.ts:137` i mesura runtime |
| A-06 | **P2** | 2.5.8 / 2.5.5 | El botó «Començar una nova partida» de la barra de l'escena es reduïa a **29 × 44 px** a 360 px: la regla de mida mínima quedava anul·lada per la regla de flexible posterior | `src/accessibility.css` (`.topbar-right button, .story-tools button { min-width: var(--control-target) }` després de la regla de flexible) | `tests/e2e/readability.spec.ts:137` i mesura runtime |
| A-07 | **P2** | 1.1.1 / 4.1.2 | Glifs decoratius (✳, marca «C», índexs de targeta, índex del moment, icona de lloc) quedaven exposats al lector de pantalla | `src/main.tsx:268,274,275,286,362,386,871` (`aria-hidden="true"`) | `tests/e2e/readability.spec.ts:79` |
| A-08 | **P2** | 4.1.2 | `aria-label` sobre un `div` genèric (marca del capçal): l'atribut no s'exposa i és un ús no permès | `src/main.tsx:385` (etiqueta redundant eliminada; el text ja nomena la marca) | Escombrada axe: 0 infraccions |
| A-09 | **P2** | 1.1.1 (narrativa) | El mode de lectura i l'opció «amaga les imatges decoratives» eliminaven l'etiqueta del lloc: es perdia informació, no només decoració | `src/accessibility.css` (en mode lectura només es treu la il·lustració; l'etiqueta es queda com a pastilla opaca) | `tests/e2e/readability.spec.ts:162` |
| A-10 | **P3** | 2.5.3 | El botó de tancar la fitxa mostrava «×» com a text visible i un nom accessible «Tanca» | `src/main.tsx:362` (el «×» passa a `aria-hidden`) | Escombrada axe |

Cap defecte P0 (bloqueja completar la partida) s'ha detectat en aquesta auditoria.

---

## 3. Criteris de nivell A

| Criteri | Nivell | Component o estat | Aplicable | Estat | Evidència | Mètode de prova | Severitat si falla | Correcció | Verificació |
|---|---|---|---|---|---|---|---|---|---|
| 1.1.1 Contingut no textual | A | Retrats, il·lustracions, glifs decoratius, icones | Sí | **PASS** (després d'A-07 i A-09) | `src/main.tsx:270` (alt de la il·lustració), retrats amb `alt=""`, glifs amb `aria-hidden` | Lectura de l'arbre d'accessibilitat + escombrada axe | — | — | `tests/e2e/readability.spec.ts:79,162` |
| 1.2.1 Àudio o vídeo pregravat (només àudio) | A | Gravacions MP3 de veus i narració | Sí | **PASS** | Cada reproducció té la transcripció visible al costat (`recording-transcript`, `src/main.tsx:901`) i el text de l'escena sempre és present | Partida sense àudio | — | — | Partida completa amb àudio desactivat |
| 1.2.2 Subtítols (pregravat) | A | — | No | **NOT APPLICABLE** | El joc no té vídeo ni àudio sincronitzat amb imatge; les gravacions són veu amb transcripció textual equivalent, que és el contingut equivalent exigit | Revisió del contingut | — | — | — |
| 1.2.3 Descripció àudio o alternativa (pregravat) | A | — | No | **NOT APPLICABLE** | No hi ha media sincronitzat: no hi ha imatge que descriure. La informació visual de l'escena (ubicació, taules, cadires, agrupament) és text narratiu | Revisió de `content/scenes.csv` | — | — | — |
| 1.3.1 Informació i relacions | A | Estructura de totes les pantalles | Sí | **PASS** | `article` + `h1`/`h2`/`h3`, `fieldset`/`legend`, `label` associat, `aria-expanded` + `aria-controls` (`src/main.tsx:290,310,898`), `main` únic per pantalla | Escombrada axe + revisió manual de l'arbre | — | — | — |
| 1.3.2 Seqüència significativa | A | Ordre de lectura de l'escena | Sí | **PASS** | L'ordre del DOM coincideix amb l'ordre visual; no hi ha reordenació amb `order` ni `flex-direction: row-reverse` | Revisió manual de l'ordre de lectura | — | — | — |
| 1.3.3 Característiques sensorials | A | Instruccions de joc i text d'ajuda | Sí | **PASS** | Les instruccions anomenen el control («Escriu la teva proposta», «Enviar proposta», «Confirmar decisió»), no la forma ni la posició | Revisió dels textos (`src/ui/i18n.ts`) | — | — | — |
| 1.4.1 Ús del color | A | Canvis de satisfacció, llengua activa, mode lectura | Sí | **PASS** | Els canvis indiquen text («Augmenta», «Disminueix», «Sense canvi») a la pantalla de conseqüències. La llengua i el mode de lectura indiquen l’estat amb `aria-pressed` | Revisió manual + escombrada axe | — | — | — |
| 1.4.2 Control de l'àudio | A | Reproducció de veus i narració | Sí | **PASS** | No hi ha reproducció automàtica: tot comença amb una acció del jugador; hi ha aturar, reprendre i tornar a començar (`src/ui/NarrationControls.tsx:24-31`) | Partida sense àudio + reproducció simulada | — | — | `tests/e2e/narration.spec.ts:20` |
| 1.4.3 Contrast (mínim) | A | Tot el text, inclòs el que va sobre il·lustracions | Sí | **PASS** (després d'A-02 i A-03) | Mesura runtime sobre el fons real: 0 fallides en 12 pantalles | Mesura per píxels + escombrada axe | P1 | A-02, A-03 | `tests/e2e/readability.spec.ts:115` |
| 1.4.4 Redimensionar el text | A | Escala de text 100–200 %, zoom del navegador 200 i 400 % | Sí | **PASS** | Preferència de mida de text (`src/ui/accessibility/preferences.ts:11`), zoom real verificat per l'equip | E2E 200 % i 400 % + sessió manual | — | — | `tests/e2e/accessibility.spec.ts:363` |
| 1.4.5 Imatges de text | A | — | Sí | **PASS** | Cap text és imatge: tota la interfície és text real | Revisió visual | — | — | — |
| 1.4.10 Reordenació | A | 320 px i 360 px, text ampliat i espaiat | Sí | **PASS** | Sense desplaçament horitzontal a 320 px; el document fa el desplaçament vertical | E2E a 320/360 px | — | — | `tests/e2e/accessibility.spec.ts:114,349` |
| 1.4.11 Contrast no textual | A | Vores de control, focus, indicadors d'estat | Sí | **PASS** | `--border: #6b7165` sobre paper 4,59:1; focus `--focus: #963f28` 6,34:1; a l'escena fosca el focus és `#ffd166` 11,6:1 | Càlcul sobre les variables de `src/accessibility.css:1-26` | — | — | — |
| 1.4.12 Espaiat de text | A | Contingut amb espaiat ampliat | Sí | **PASS** | Sense retalls ni solapaments amb els valors de l'override | E2E amb espaiat ampliat a 360 px | — | — | `tests/e2e/accessibility.spec.ts:349` |
| 1.4.13 Contingut en hover o focus | A | — | Sí | **PASS** | No hi ha cap contingut que aparegui només en passar el punter: els detalls s'obreixen amb clic/Retorn i el text és sempre visible | Revisió manual | — | — | — |
| 2.1.1 Teclat | A | Tota la partida | Sí | **PASS** | Controls natius; recorregut complet de dos torns només amb teclat | E2E de teclat + revisió manual | — | — | `tests/e2e/accessibility.spec.ts:444` |
| 2.1.2 Sense trampa de teclat | A | Diàlegs | Sí | **PASS** | `<dialog>` nadiu amb `cancel` (Escape) i contenció de Tab (`src/ui/accessibility/AccessibleDialog.tsx:55-70`) | E2E de focus | — | — | `tests/e2e/accessibility.spec.ts:305` |
| 2.1.4 Dreceres de caràcter | A | — | No | **NOT APPLICABLE** | No hi ha dreceres d'un sol caràcter: només Tab, Majúscules+Tab, Retorn, Espai i Escape, que són estàndard i no intercepten l'escriptura ni la veu | Revisió del codi | — | — | — |
| 2.2.1 Temps adjustable | A | Espera de reintent del servei | Sí | **PASS** | No hi ha cap límit de temps de joc; l'espera del servei no avança la narració ni destrueix el text enviat | Partida amb 429 i amb 503 | — | — | `tests/e2e/accessibility.spec.ts:233` |
| 2.2.2 Aturar, aturar, amagar | A | Animacions i àudio | Sí | **PASS** | Les animacions decoratives s'eliminen amb `prefers-reduced-motion` i amb el mode «Redueix el moviment» (`src/accessibility.css:648-671`); l'àudio s'atura | E2E de moviment reduït | — | — | `tests/e2e/accessibility.spec.ts:384` |
| 2.3.1 Tres centelleigs | A | — | Sí | **PASS** | Cap contingut parpelleja | Revisió visual | — | — | — |
| 2.4.1 Evitar blocs | A | Capçal i HUD | Sí | **PASS** | Enllaç «Salta al contingut principal» a totes les pantalles (`src/main.tsx:78`) | E2E: el primer Tab és l'enllaç | — | — | `tests/e2e/accessibility.spec.ts:58` |
| 2.4.2 Títol de la pàgina | A | Cada pantalla i cada escena | Sí | **PASS** | `DocumentPresentation` actualitza `document.title` amb la pantalla o l'escena (`src/ui/accessibility/AccessibilityProvider.tsx:91-97`) | E2E de metadades | — | — | `tests/e2e/accessibility.spec.ts:408` |
| 2.4.3 Ordre del focus | A | Canvis d'escena i diàlegs | Sí | **PASS** | El focus es mogut al `h1` de cada pantalla i als diàlegs; l'ordre del DOM és l'ordre del focus | Revisió manual + E2E | — | — | `tests/e2e/accessibility.spec.ts:100,282` |
| 2.4.4 Propòsit dels enllaços | A | Enllaç de salt i «← Inici» | Sí | **PASS** | Els dos enllaços es descriuen sols en context | Revisió manual | — | — | — |
| 2.4.5 Múltiples maneres | A | — | No | **NOT APPLICABLE** | Aplicació d'una sola pantalla amb un flux lineal (inici → situació → partida → final): no hi ha una col·lecció de pàgines on calguioggerar | Revisió de l'arquitectura | — | — | — |
| 2.4.6 Capçaleres i etiquetes | A | Capçaleres i noms accessibles | Sí | **PASS** | Un sol `h1` per pantalla i etiquetes descriptives; el camp de proposta announceix el límit de caràcters | E2E de capçaleres | — | — | `tests/e2e/accessibility.spec.ts:58` |
| 2.4.7 Focus visible | A | Tots els controls, inclòs el camp de proposta | Sí | **PASS** | Contorn de 3 px amb `outline-offset` (`:focus-visible`), inclòs el `textarea` (`src/accessibility.css:237-240`) | E2E: `outline-style: solid`, `outline-width: 3px` | — | — | `tests/e2e/accessibility.spec.ts:114` |
| 2.5.1 Gestos de punter | A | — | Sí | **PASS** | Cap gestos multipunts ni de trajectòria | Revisió de codi | — | — | — |
| 2.5.2 Cancel·lació del punter | A | Tots els controls | Sí | **PASS** | Totes les accions es disparen en l'esdeveniment d'activació, sense arrossegar | Revisió de codi | — | — | — |
| 2.5.3 Etiqueta en el nom | A | Botons amb text visible i icona | Sí | **PASS** (després d'A-10) | El text visible forma part del nom accessible; el «×» del tancar és icona decorativa | Revisió de noms accessibles | — | A-10 | Escombrada axe |
| 2.5.4 Moviment activat pel dispositiu | A | — | Sí | **PASS** | Cap control depèn del sensor de moviment | Revisió de codi | — | — | — |
| 3.1.1 Idioma de la pàgina | A | Document sencer | Sí | **PASS** | `document.documentElement.lang` = `ca` o `es` segons el locale | E2E de metadades | — | — | `tests/e2e/accessibility.spec.ts:408` |
| 3.1.2 Idioma de les parts | A | Text de la partida | Sí | **PASS** | El contingut narratiu prové del catàleg en l'idioma triat; no hi ha passatges en una tercera llengua que s'hagin de marcar | Revisió de `content/*.csv` | — | — | — |
| 3.2.1 En el focus | A | Selector de llengua, mode lectura, guia | Sí | **PASS** | Cap canvi de focus provoca canvi de context; la guia de lectura només assenyala un paràgraf | Revisió manual | — | — | — |
| 3.2.2 En la entrada | A | Selector de llengua, ajustos | Sí | **PASS** | Canviar la llengua no reinicia la partida ni envia cap petició; el mode lectura només canvia la presentació | E2E de persistència | — | — | `tests/e2e/accessibility.spec.ts:569` |
| 3.2.6 Ajuda coherent | AA | Finestra d'ajustos | Sí | **PASS** | L'ajuda d'accessibilitat és al camp «Ajuda» del diàleg d'ajustos, accessible en el mateix ordre relatiu a la barra superior i a la barra de l'escena | Revisió manual | — | — | — |
| 3.3.1 Identificació dels errors | A | Formulari de proposta | Sí | **PASS** | Missatges en text CA/ES que diuen què ha passat, que el text es conserva i què fer (`src/ui/i18n.ts`, camp `story`) + `aria-invalid` | E2E d'error | — | — | `tests/e2e/accessibility.spec.ts:207` |
| 3.3.2 Etiquetes o instruccions | A | Formulari i ajustos | Sí | **PASS** | El camp té etiqueta accessible amb el límit; cada ajust té etiqueta visible; instruccions del joc visibles abans del formulari | Revisió manual + E2E | — | — | `tests/e2e/readability.spec.ts:64` |
| 3.3.3 Suggeriment d'error | A | Errors del servei | Sí | **PASS** | Els missatges proposen l'acció («Pots tornar-la a enviar», «Pots tornar al camp de proposta») | Revisió dels textos | — | — | — |
| 3.3.4 Prevenció d'errors (dades) | AA | «Nova partida» | No | **NOT APPLICABLE** | El joc no provoca conseqüències legals, financeres ni física, ni envia dades personals a cap servei. L'única acció destructiva (substituir la partida) es confirma amb un diàleg i la partida es pot recuperar del navegador | Revisió de `src/main.tsx:327-342` | — | — | — |
| 4.1.2 Nom, paper, valor | A | Controls i widgets | Sí | **PASS** (després d'A-07, A-08 i A-10) | Controls natius amb paper i estat correctes; cap `aria-label` sobre element genèric | Escombrada axe + revisió manual de l'arbre | — | A-07, A-08, A-10 | `tests/e2e/readability.spec.ts:79` |
| 4.1.3 Missatges d'estat | A | Interpretació, narració, dictat, errors | Sí | **PASS** (després d'A-01) | Regions vives dedicades (`src/main.tsx:367-368`), comptador de reintent fora de les regions vives, cap anunci duplicat | E2E d'anuncis | — | A-01 | `tests/e2e/accessibility.spec.ts:154,185,233` |

---

## 4. Criteris de nivell AA

| Criteri | Nivell | Component o estat | Aplicable | Estat | Evidència | Mètode de prova | Severitat si falla | Correcció | Verificació |
|---|---|---|---|---|---|---|---|---|---|
| 1.2.4 Subtítols (en directe) | AA | — | No | **NOT APPLICABLE** | No hi ha media en directe amb so i imatge | Revisió de contingut | — | — | — |
| 1.2.5 Descripció àudio (pregravat) | AA | — | No | **NOT APPLICABLE** | Sense media sincronitzat; la descripció visual és text narratiu | Revisió de contingut | — | — | — |
| 1.3.4 Orientació | AA | Totes les pantalles | Sí | **PASS** | Cap bloqueig d'orientació; maquetació verticals i horitzontals amb consultes de mitjana | Revisió a 360 px i 1280 px, portrait i landscape | — | — | `tests/e2e/accessibility.spec.ts:349,668` |
| 1.3.5 Identificar la finalitat de l'entrada | AA | Camp de proposta | No | **NOT APPLICABLE** | L'única entrada és text lliure sobre una decisió de joc; no es recullen dades sobre la persona usuària ni cap finalitat de l'usuari (autenticació, cerca, pagament) | Revisió del formulari | — | — | — |
| 1.4.6 Contrast (millorat) | AAA | Tot el text | Sí | **PENDING IMPLEMENTATION** | Els tokens garanteixen ≥ 4,5:1 però no ≥ 7:1 de manera sistemàtica | — | P3 | Subir els tokens secundaris (`.art-caption small`, `.story-privacy`) a 7:1 o oferir un tema de contrast alt per defecte | — |
| 1.4.7 So de fons baix o absent | AA | Escena i concert | Sí | **PASS** | No hi ha música de fons; les veus no se superposen: una reproducció activa i la resta s'aturen | Revisió del model de reproducció | — | — | `tests/e2e/narration.spec.ts:20` |
| 2.4.11 Focus no ocult (mínim) | AA | Barra de l'escena, enllaç de salt | Sí | **PASS** | La barra de l'escena flueix amb el document (`position: relative`); el decorat fix és el fons il·lustrat, amb `pointer-events: none`; l'enllaç de salt és l'únic element fix visible i és l'element que té el focus | Revisió del CSS + E2E de focus | — | — | `tests/e2e/accessibility.spec.ts:114` |
| 2.5.7 Moviments d'arrossegar | AA | — | Sí | **PASS** | Cap interacció requereix arrossegar | Revisió de codi | — | — | — |
| 2.5.8 Mida de l'objectiu (mínim) | AA | Ajustos i controls de l'escena | Sí | **PASS** (després d'A-05 i A-06) | Cap control per sota de 24 × 24 px; la majoria arriba a 44 × 44 px | Mesura runtime + E2E | P2 | A-05, A-06 | `tests/e2e/readability.spec.ts:137` |
| 3.3.7 Entrada redundant | AA | Reintent de la proposta | Sí | **PASS** | El text de la proposta no es perd mai en cap error ni en un canvi d'idioma: es conserva al camp i el missatge ho diu | E2E de fallada i d'idioma | — | — | `tests/e2e/accessibility.spec.ts:207,408` |
| 3.3.8 Autenticació accessible (mínim) | AA | — | No | **NOT APPLICABLE** | El joc no autentica: no hi ha comptes ni accés restringit | Revisió del producte | — | — | — |

---

## 5. Criteris AAA registrats per separat

| Criteri | Estat | Evidència |
|---|---|---|
| 1.4.4 / 1.4.6 Contrast millorat | **PARTIAL** | Es garanteix 4,5:1; el 7:1 no es garanteix de manera sistemàtica (pendent, P3) |
| 1.4.8 Presentació visual | **PASS** | Mida, interlineat, espai entre lletres i paraules, tipus de lletra i amplada del contingut són ajustables per l'usuari (`src/ui/accessibility/preferences.ts:8-26`), sense text justificat |
| 1.4.9 Imatges de text (sense excepció) | **PASS** | Cap imatge de text |
| 2.3.3 Animació per interacció | **PASS** | Les transiciones d'hover es suprimeixen en moviment reduït; no hi ha animacions no essencials |
| 2.4.8 Ubicació | **PASS** | L'HUD anuncia dia, hora, lloc i «Moment X de Y» (`src/main.tsx:861`) |
| 2.4.10 Capçaleres de secció | **PASS** | Les seccions de darrer, conseqüències i final tenen capçalera pròpia |
| 2.4.12 Focus no ocult (millorat) | **PASS** | Cap element fix tapa el focus; el fons il·lustrat no intercepta punts |
| 2.4.13 Aparença del focus | **PASS** | Contorn de 3 px amb contrast ≥ 3:1 sobre tots els temes |
| 2.5.5 Mida de l'objectiu (millorat) | **PASS** | Objectiu de 44 × 44 px del projecte, amb l'excepció documentada de les caselles de 24 × 24 px dins d'una fila etiquetada de 44 px |
| 3.1.3 Paraules poc habituals | **PENDING IMPLEMENTATION** | Glossari de termes cívics i d'accessibilitat encara no redactat (P3) |
| 3.1.4 Abreviatures | **PASS** | Cap abreviatura sense explicar; la interfície està redactada amb frases completes |
| 3.1.5 Nivell de lectura | **PENDING IMPLEMENTATION** | Mode «fàcil de llegir» amb variants CA/ES revisades, encara no redactat (P3) |
| 3.3.5 Ajuda | **PASS** | Camp «Ajuda» del diàleg d'accessibilitat + recorregut de teclat documentat a `docs/DEMO.md` |
| 3.3.6 Prevenció d'errors (tot) | **PASS** | Substitució de partida confirmada amb diàleg; cap dada esborra sense confirmació |
| 3.3.9 Autenticació accessible (millorat) | **NOT APPLICABLE** | Sense autenticació |

---

## 6. Accessibilitat narrativa

- **Ressaltat de la narració.** El reproductor indica l'índex del paràgraf actiu. La veu sintètica segueix els límits de text que comunica el navegador. En els clips enregistrats, la posició dins del clip s'estima segons la llargada dels paràgrafs de la transcripció original.

Aquest apartat no és un criteri WCAG: és un requisit de producte del projecte i es revisa igual.

- **Terrassa (dia 1).** El text narratiu situa la plaça, diu que les taules i les cadires deixen un pas
  massa estret per al caminador de la Laia, que en Ferran perd clients si treu taules i que la Mar
  necessita el racó per assajar. Un jugador cec pot reconstruir la disposició, la causa i les tres
  restriccións només amb el text (`content/scenes.csv`, guions `terrassa` i `concert`).
- **Concert (dia 2).** La situació (públic que ocupa la plaça, manca d'un lloc accessible per a la
  Laia, el benefici per a la Mar i per a en Ferran) s'explica abans de la decisió.
- **Caràcter.** Cada testimoni parla en primera persona, manté la seva necessitat i la seva preferència, i
  conserva la capacitat de decidir. No hi ha formulacions que presentin la.disabled com una càrrega ni
  paternalisme. Distingir el pas de l'ajuda directa: `pactar_pas` fa que la Laia pugui passar sola,
  mentre `acompanyar` només la hi porta amb companyia, i el text ho diu.
- **Sense dependència de la vista.** Cap dada essencial depèn del rostre, de la posició a la imatge, de
  l'efecte sonor o de l'animació: la imatge del personatge porta `alt=""` i el que diu el personatge és
  text.
- **Pendents.** Les deu situacions noves de `content/situations.csv` (v606 de nit, vorera ràpida, etc.)
  comparteixen el mateix guió narratiu i han estat verificades amb els mateixos automatismes, però no
  s'ha fet una revisió de contingut persona per persona com la de la plaça.

---

## 7. Criteris no verificats i riscos oberts

| Tema | Estat | Per què |
|---|---|---|
| NVDA + Firefox/Chrome | **NOT TESTED** | No hi ha Windows a l'entorn d'auditoria; l'equip ha verificat amb Orca + Firefox |
| VoiceOver (macOS/iOS) | **NOT TESTED** | No hi ha dispositiu Apple a l'entorn |
| Pàgina amb zoom del navegador al 400 % en dispositiu real | **NOT TESTED** | Verificat en Chromium i Firefox d'escriptori, no en telèfon |
| Colors forçats activats des de l'escriptori | **NOT TESTED** | Només emulats al navegador; l'equip encara no ho ha provat amb la configuració del sistema |
| Dicció amb micròfon real en català | **BLOCKED** | Firefox i Chromium de Fedora no dicten `ca-ES`; cal Chrome o Edge, que envien l'àudio al núvol de Google (restricció del navegador, no del joc) |
| Lectura de pantalla amb l'opció d'opcions predefinides (T22) | **NOT TESTED** | La via de reintent clarificador i les opcions neutres s'han provat amb E2E simulat, però no amb lector de pantalla |
| Prova amb persones usuàries de tecnologia d'assistència | **NOT TESTED** | No s'ha pogut fer dins del termini de la hackató |
| Contrast 7:1 (AAA) | **PENDING IMPLEMENTATION** | Els tokens secundaris es queden a 4,5:1 |
| Glossari i mode «fàcil de llegir» (AAA) | **PENDING IMPLEMENTATION** | Contingut per redactar |

---

## 8. Riscos residuals

1. **La via de text lliure depèn del servei.** El jugador pot obrir les opcions disponibles amb «Ajuda».
   La llista també apareix després de quatre intents d'aclariment consecutius. Aquesta via encara
   no s'ha provat amb lector de pantalla.
2. **Les gravacions són la narració per defecte del personatge.** Si un fitxer MP3 falta o falla, el joc
   ho informa i el text continua disponible: no hi ha informació que existeixi només en àudio.
   A la pantalla de conseqüències, la lectura voluntària rep l'acció confirmada, el fet recordat
   si n'hi ha i les targetes en l'ordre visible. Fa servir els canvis efectius de la partida i
   la veu del navegador de l'idioma actiu. S'ha verificat el flux amb veu simulada a Chromium.
   Queda pendent provar la narració sintètica amb les veus del navegador en català i castellà.
   La frase de l’observació es pot escoltar amb la veu enregistrada del narrador quan el
   servidor ofereix el clip per a l’acció confirmada i l’idioma actiu. El text i la veu
   sintètica del navegador, si està disponible, continuen accessibles sense el clip.
3. **Els temes són opcionals, no essencials.** El contrast alt canvia els colors, però el mode
   d'alt contrast del sistema operatiu té prioritat sobre la tria del tema.
4. **El contrast sobre il·lustració depèn de la il·lustració.** Amb la mesura automàtica es comprova el
   contrast real dels elements afectats; si s'afegeix una nova il·lustració, cal repetir la mesura.

---

## 9. Com repetir la verificació

```sh
npm run check        # TypeScript
npm test             # proves de Node
npm run build        # compilació
npm run test:a11y    # Playwright + axe, incloses les regressions de llegibilitat
```

Les regressions d'aquesta auditoria viuen a `tests/e2e/readability.spec.ts` (6 proves) i cobreixen: el
comptador de caràcters fora de la descripció accessible, els glifs decoratius, la mida mínima de text,
la superfície opaca de l'etiqueta del lloc, la mida dels objectius i la pèrdua de la informació de lloc
en mode lectura.

## Correccions de la revisió del reproductor

- Les sis pantalles principals tenen títols i espais més compactes. La pantalla de conseqüències deixa que el títol salti de línia quan cal i, en pantalles estretes, situa les reaccions i el botó de continuació abans de la il·lustració. L’epíleg també situa el text i les accions abans de la imatge. Els ajustos de lectura es distribueixen en dues columnes en pantalles amples al 100% de mida de text.
- A Chromium, les dues pantalles de conseqüències de la plaça es veuen senceres a 1366 × 768 en català i castellà, amb la disponibilitat de veu sintètica simulada per mostrar tots dos controls de narració. El botó per continuar també es veu sencer en la primera pantalla de conseqüències de cadascuna de les onze situacions, en tots dos idiomes a 1366 × 768. A 390 × 844, el botó de continuació apareix més de 500 px abans. El recorregut per l’inici, la galeria, el selector, les escenes, les conseqüències i l’epíleg no presenta desbordament horitzontal a les amplades de 320, 390, 1024, 1366 i 1920 px. També s’ha comprovat el recorregut a 390 px amb el text al 200% en català i castellà. La prova s’ha fet en un navegador d’escriptori amb mides de pantalla simulades.
- En mode lectura o amb les imatges decoratives amagades, el reproductor conserva els textos, el lloc i els controls sense sol·licitar les il·lustracions amagades. Tornar a mostrar-les recupera les imatges de la pantalla actual i conserva el focus.
- El formulari marca el camp com a invàlid si s'envia una proposta buida. Una interrupció del servei conserva la proposta i el termini de reintent. Els avisos visibles segueixen l'idioma actiu i l'explicació de la intel·ligència artificial porta la marca de l'idioma original. Els textos propis del joc i del tràiler fan servir la denominació genèrica, localitzada en català i castellà al joc.
- Si falla la llista de situacions, el jugador pot reintentar-ho amb teclat des de la mateixa pantalla. Quan arriba la llista, el focus passa del botó de reintent al títol. Si el jugador ja està als ajustos, el focus s'hi queda.
- Al formulari de proposta, «Ajuda» obre la mateixa llista d'accions disponibles que apareix després de quatre intents d'aclariment. L'obertura manual porta el focus al títol de la llista i la tria segueix el flux habitual de confirmació.
- A l’escena, el nom i el retrat de cada personatge amb fitxa obren un diàleg amb clic, toc o teclat. El focus passa a «Tanca» i torna al personatge quan es tanca la fitxa amb el botó, amb Esc o fent clic o tocant el fons. La narració i els controls d’àudio són independents.

A Chromium, a 360 px amb el mode de lectura desat, una prova local amb 200 kB/s de baixada i 80 ms de latència va passar de 2,94 s a 0,22 s entre triar la plaça i poder escriure. La primera transferència del catàleg va baixar de 524.978 a 131.532 bytes. La segona va rebre un 304 sense cos i la il·lustració amagada de 248.178 bytes va deixar de generar cap petició. Els temps corresponen a aquest recorregut i perfil de xarxa.

En una sessió aïllada d'Orca amb Chromium s'ha comprovat al registre de sortida de parla l'avís d'una fallada 503 simulada en català i castellà, i el nom del botó de reintent en enfocar-lo amb teclat. La pronúncia de la veu, NVDA i VoiceOver queden pendents de prova.

Han passat el build de producció, les 107 proves de Node i les 41 proves de navegador. Les 39 escombrades axe no han retornat infraccions. Un recorregut per cadascuna de les 11 situacions en cada idioma ha arribat als 22 epílegs corresponents, amb 124 decisions confirmades i interpretacions simulades.

### Aplicació dels ajustos a totes les pantalles

Els components del jugador reben les preferències actives del document. La superfície, el text, les vores, el focus i els estats interactius han de seguir la paleta efectiva, també quan s’obre l’ajuda, un diàleg o una confirmació. La mida i l’espaiat triats s’han d’aplicar tant al text com a les etiquetes i als controls. Les proves de regressió han de canviar les preferències i comprovar els estils calculats i la navegació del panell ja obert.

Verificació del 29/11: `tests/e2e/appearance-preferences.spec.ts` conté 10 regressions que recorren l’inici, la galeria i els detalls, les situacions, l’escena, l’ajuda, els avisos i errors, la confirmació, les conseqüències, l’epíleg, els ajustos, el perfil de personatge, la confirmació de partida nova i l’historial. Comproven els estils calculats, el canvi de tema en viu, l’escala i l’espaiat del text, el focus i la conservació de l’esborrany. Han passat `npm run build`, les 111 proves de Node i les 61 proves de navegador, sense infraccions greus o crítiques d’axe. També s’han inspeccionat a Chromium l’ajuda en contrast alt i un perfil de personatge en sèpia.
