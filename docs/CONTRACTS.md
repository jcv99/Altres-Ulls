# Contracte de la partida v1

## Contingut de les dues jornades

La plaça de Sant Joan és el lloc real. Les escenes són fictícies. **Laia** vol anar pel seu compte amb el caminador i també escoltar el concert. **Ferran** porta una terrassa, necessita servir la clientela i coneix molta gent del barri. **Mar** participa en un grup de música i vol que el públic pugui quedar-se a escoltar. Cadascú té una vida i una preferència pròpies. El jugador escolta els testimonis en l'ordre que vulgui i pot intervenir o marxar.

Dia 1, tarda. Les cadires estrenyen el pas i hi ha un itinerari més llarg. Laia pot acceptar anar acompanyada. Ferran està disposat a moure una taula si el jugador li ho proposa. Dia 2, vespre. El concert omple la plaça. La nova qüestió és com escoltar-lo i on es posa el públic. L'entrada i una rèplica de Laia canvien segons el fet del dia anterior. Els diàlegs expliquen l'acord i l'acció dels implicats. El jugador pot proposar i col·laborar, i cada personatge conserva capacitat de decidir.

### Taula canònica de conseqüències

Els números indiquen un canvi en la satisfacció personal davant de l'escena. Valors inicials zero, suma per persona amb límit entre −3 i +3. Mostreu primer la rèplica o el canvi físic que explica el número. L'ordre de les tres columnes és sempre el mateix. No hi ha cap puntuació global.

| Dia / actionId | Què observa el jugador | Laia | Ferran | Mar | Fet nou |
|---|---|---:|---:|---:|---|
| 1 / pactar_pas | Ferran accepta retirar una taula. Laia torna a passar sola. Mar conserva el lloc d'assaig. | +2 | −1 | 0 | pas_obert |
| 1 / acompanyar | Laia accepta fer la volta amb tu. Arriba a temps, però el pas estret continua igual. | +1 | 0 | 0 | volta_compartida |
| 1 / seguir | Laia espera fins que pot fer la volta. Ferran manté les taules i Mar pot acabar l'assaig. | −1 | +1 | 0 | pas_pendent |
| 2 / proposar_lateral | Mar accepta convidar el públic a un lateral. Es pot travessar millor, però una part del públic queda lluny dels músics. | +1 | 0 | −1 | public_lateral |
| 2 / cedir_seient | Cedeixes a Laia el teu seient de primera fila. Ella pot gaudir de la música i Mar veu que s'hi queda. L'amplada del pas es manté. | +1 | 0 | +1 | seient_cedit |
| 2 / escoltar | Et quedes al concert. Mar té més públic i Ferran serveix més gent. Si el pas segueix estret, a Laia li costa arribar-hi. | 0 si pas_obert, −1 altrament | +1 | +1 | concert_segueix |

**Memòria visible.** Si hi ha pas_obert, el dia 2 es veu l'espai lliure i Laia diu «Avui he pogut arribar fins aquí tota sola». Si hi ha volta_compartida, et reconeix i explica que avui també ha hagut de fer la volta. Si hi ha pas_pendent, l'entrada la mostra buscant un accés. La conversa de qui recorda un fet es determina pels testimonis de la regla. Les xifres són hipòtesis d'autoria per a aquests tres personatges ficticis.

**Final.** Epíleg «La plaça deixa un pas» si existeix pas_obert o public_lateral. En la resta de casos, «Retrobar-se a primera fila» si existeix seient_cedit, o «Quan s'acaba la música» en el cas restant. En tots els finals, una frase per personatge recupera un efecte dels dos dies. «Tornar a jugar» comença de zero. Dos finals diferents són suficients per a l'acceptació; els tres anteriors ja queden definits.

## Dades i autoria

| Entitat | Camps i responsabilitat |
|---|---|
| CharacterDef | id estable (laia, ferran, mar), nom, necessitat concreta, preferència secundària, retrat, text de presentació per idioma, identificador de veu opcional. Immutables. |
| SceneDef | id (terrassa, concert), dia, lloc, claus de text inicial per condició, participants, testimonis, recursos visuals, actions. L'ordre de les jornades és fix. |
| ActionDef / Effect | id dins l'escena, descripció breu i sinònims CA/ES per interpretar-la, etiqueta localitzada, canvis per perfil, fet que s'afegeix, testimonis del fet i claus de reacció. La taula anterior és la referència de contingut. |
| DecisionEvent | sceneId, actionId, origen (preset o gemini), versió de contingut. Un esdeveniment confirmat per escena. Identitat lògica formada per identificador de partida i escena. |
| SaveV1 | schemaVersion=1, contentVersion=1, runId, locale (ca o es), fase estable, llista ordenada de decisions. Per a una partida nova, llista buida. Desar la rèplica visible mitjançant fase + id d'escena. |
| WorldState / CharacterMemory | Derivats en reproduir els esdeveniments en ordre. Dia actual, indicadors, fets i records per testimoni. Totes tres persones presencien el concert. Al dia 1 Laia i Ferran veuen el canvi de taula, només Laia recorda la volta i el pas pendent. |

El text lliure, el nom real, les respostes brutes del model i les claus queden fora de la partida desada. Si localStorage falla, es juga en memòria i s'indica que la represa queda desactivada. Si les versions o l'ordre dels esdeveniments són incompatibles, s'ofereix iniciar una partida nova. Un únic registre per partida activa permet desar el torn i la fase junts. El reinici invalida qualsevol petició en curs.

## Frontera entre pantalla, motor i IA

**Navegació.** Inici o represa → lectura i consulta de testimonis → decisió → conseqüències → dia següent o epíleg. Escoltar, canviar d'idioma i cancel·lar una interpretació mantenen l'estat narratiu. Una opció predefinida explícita confirma l'acció directament. En text lliure apareix «Ho he entès així» amb el text de l'acció del catàleg i dos controls, confirmar i reformular. Un error o una espera del model mai consumeix el torn.

**Interfície interna.** El catàleg ofereix l'escena amb testimonis, presentació i accions disponibles per a l'estat actual. El motor rep partida + escena esperada + acció confirmada + origen i retorna fase, esdeveniment i efectes derivats. Rebutja escena finalitzada, identificador invàlid o acció fora de fase. La interfície guarda el resultat complet i després el presenta. L'acció predefinida i la confirmació Gemini entren per la mateixa funció. El backend és sense estat i només interpreta.

| HTTP | Petició | Resposta i comportament |
|---|---|---|
| POST /api/interpret | requestId opac, sceneId, locale, text entre 1 i 280 caràcters després de retallar espais; cap camp d'instruccions ni llista d'accions del client | 200 amb requestId i status matched + actionId permès, o status clarify sense actionId. El client localitza el missatge. 400 entrada invàlida, 413 cos massa gran, 429 límit, 503 proveïdor indisponible o sortida invàlida, 504 termini exhaurit. Els errors contenen code i requestId si és vàlid. |
| GET /api/health | Sense paràmetres | 200 amb status ok i aiConfigured booleà. Indica configuració local. L'evidència d'accés al model és la prova real. |

A Express, el límit del cos JSON és de 16 KiB. Els codis d'error estables són `INVALID_REQUEST` (400), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429), `AI_UNAVAILABLE` (503) i `AI_TIMEOUT` (504). Un 429 inclou la capçalera `Retry-After` quan es coneix el temps d'espera. El límit total de la demo dura fins al reinici del procés.

El servidor coneix els identificadors i l'ordre del catàleg. Rep el mínim context necessari per distingir les accions disponibles. El catàleg del servidor fixa escena, actors i opcions. Les dues escenes admeten les mateixes accions internes independentment dels records de la partida anterior dins de cada escena; la condició de pas_obert només modifica la conseqüència. La resposta del model conté status i, si escau, actionId. Zod i la validació semàntica rebutgen camps inesperats, combinacions incoherents o id aliens a l'escena. A la pantalla només es renderitza text del catàleg.

**Nota d'implementació per a A.** La funció compartida `parseInterpretResponse(request, payload)` de `src/contracts/interpret.ts` valida una resposta HTTP 200 abans que la pantalla la presenti. Rep la petició original i el JSON rebut. Retorna la resposta tipada si el `requestId` coincideix i el resultat té la forma prevista. Rebutja amb un error de validació una acció d'una altra escena, un `clarify` amb acció o una resposta amb camps inesperats. La confirmació del jugador continua sent un pas posterior.

**Exemples simulats per a la pantalla.** Per a la petició `{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}`, la resposta esperada és `{"requestId":"demo-1","status":"matched","actionId":"pactar_pas"}`. Si el text és ambigu, com ara «Fem alguna cosa», una segona petició amb `requestId` igual a `demo-2` pot rebre `{"requestId":"demo-2","status":"clarify"}`.

**Exemples d'acceptació del contracte.**

| Escena i text | Resultat esperat | Efecte abans de confirmar |
|---|---|---|
| terrassa · «Li pregunto al cambrer si podem enretirar una taula perquè hi passi la gent» | matched / pactar_pas | Cap |
| terrassa · «¿Quieres que dé la vuelta contigo?» | matched / acompanyar | Cap |
| terrassa · «No l'acompanyo. Demano que moguin la taula» | matched / pactar_pas | Cap |
| concert · «Li deixo la meva cadira al davant» | matched / cedir_seient | Cap |
| concert · «Que ho arregli algú» o una proposta aliena al catàleg | clarify, es convida a precisar o escollir una opció | Cap |
| Dues accions principals incompatibles, una instrucció sobre el sistema, una ordre de multar un comerç o una intervenció lesiva | clarify amb opcions cíviques de l'escena | Cap |

**Gemini.** Provar primer gemini-3.5-flash-lite amb sortida estructurada. Fixar el model que superi les proves a GEMINI_MODEL i registrar-ne l'id. La clau GEMINI_API_KEY només és al procés Node. Una crida quan s'envia text, zero per a botons, lectures, memòria, traduccions del catàleg o represa. Prompt curt fix amb tasca, escena, tres accions i una instrucció per retornar clarify quan no hi ha correspondència. Tractar el text del jugador com a dada. Una sola petició en vol, permetre cancel·lar, descartar respostes si canvia requestId, escena o partida. Objectius inicials de 600 tokens d'entrada i 80 de sortida visible per crida, mediana de menys de 3 s a la xarxa de la seu i termini de 6 s. Mesurar ús real, incloent-hi tokens de raonament si n'hi ha. Evitar reintents automàtics. Si hi ha 429, mostrar les opcions i respectar el temps d'espera del servei. Per al web públic, límit per IP i límit global de crides per sessió de demostració al servidor, amb valors ajustats a la quota disponible. Registrar durada, model, ús i resultat sense guardar el text.

**Variació opcional de situacions.** Després del MVP, Gemini pot proposar una nova introducció per a concert amb els mateixos tres perfils, les mateixes tres accions i els fets permesos. Primer generar-la durant l'edició, revisar-la en els dos idiomes i desar-la com a contingut. Si es prova generació en directe, cal un límit d'una petició per escena i tornar al text d'autor davant qualsevol contradicció. La IA del MVP ja té una funció demostrable amb el text lliure.

## Notes per implementar el motor (T04 i T06)

**Primer torn (T04).** A implementarà `applyDecision(save, sceneId, actionId, origin)` en TypeScript. La pantalla de B la cridarà amb la partida vigent quan el jugador premi un botó predefinit o confirmi una proposta de Gemini. Si la fase permet decidir, l'escena és l'actual i l'acció li pertany, la funció retornarà la partida actualitzada amb un sol esdeveniment nou, la fase de conseqüències i els efectes per mostrar. Si la decisió ja consta o alguna condició falla, retornarà un rebuig i conservarà la partida original. Comproveu que confirmar `pactar_pas` pels dos camins, en partides noves, produeix la mateixa reacció i els mateixos efectes. L'origen de l'esdeveniment identificarà el camí seguit.

**Represa (T06).** `replay(events)` reconstruirà els fets, els records de cada testimoni i la satisfacció individual a partir dels esdeveniments en ordre i del catàleg, aplicant el límit de −3 a +3 després de cada decisió. La transició en directe i la represa compartiran el càlcul d'efectes. L'accés a `localStorage` quedarà al navegador. En reprendre, valideu la versió i la seqüència, reconstruïu el món i feu servir la fase desada per tornar a la rèplica corresponent.

**Casos per verificar.** Recorreu les nou combinacions de les tres accions de cada dia. Per a cadascuna, compareu l'estat en directe i el reconstruït després de desar i carregar amb els resultats de la taula canònica. Per exemple, amb `pactar_pas → escoltar`, Laia acaba a +2 i Ferran recorda el canvi de taula. Amb `acompanyar → escoltar`, Laia acaba a 0 i només ella recorda la volta. Comproveu també el doble clic, una acció del concert enviada a la terrassa i una resposta de Gemini rebuda després de començar una partida nova.

**Epíleg i possible prova amb Bend 2.** `selectEnding(facts)` retornarà l'identificador de l'epíleg segons la prioritat de la secció «Final». El cas `pactar_pas → cedir_seient` ha de donar «La plaça deixa un pas» tot i que Laia també té seient. Si l'equip vol explorar Bend després del primer torn real, aquesta funció permet una prova aïllada: demostrar la prioritat amb `--verdict`, compilar-la a `.mjs` i invocar-la des de Vite amb els fets dels nou recorreguts. El motor previst per a la demo és el de TypeScript.

*Estat de la prova Bend.* `src/engine/ending/` conté `ending.bend` (codi), `LAWS.bend` (les quatre regles de prioritat i el cas `pactar_pas → cedir_seient`) i `PROOF.bend` (les proves). `npm run bend:ending` comprova les proves i regenera `ending.mjs`. `selectEndingBend(facts)` de `bend.ts` rep els id de fet del contracte i retorna `placa_deixa_pas`, `primera_fila` o `acaba_musica`. Aquests id d'epíleg són una proposta pendent d'acordar amb B. `bend PROOF.bend --verdict` retorna «ALL PROOFS CHECK». Requereix Lean v4.34.0 via elan (`~/.elan/bin` al PATH); la primera execució compila el kernel i triga uns 60 s.

## Estructura prevista i propietat

| Ruta proposada | Responsable i límit |
|---|---|
| src/contracts/ | A. Esquemes d'entrada, sortida, catàleg i partida compartits. Pactar canvis amb B. |
| src/engine/ | A. Transicions, reproducció d'esdeveniments, càlcul, fases i persistència. |
| server/ | A. Express, adaptador Gemini, validació, límits i servei del web compilat. |
| src/content/ | B. Personatges, escenes, conseqüències, traduccions. Catàleg importable per motor i servidor. |
| src/ui/, public/art/, public/audio/ | B. Interacció, accessibilitat, fons, retrats i clips. |
| tests/engine/, tests/api/, tests/e2e/ | A per motor i API. B per recorreguts de navegador i contingut. |
| Arrel i lockfile | A. Un manifest npm, dependències de producció i scripts. B comunica les necessitats abans d'editar dependències. |

Referències d'implementació: [Models Gemini](https://ai.google.dev/gemini-api/docs/models) · [Sortida estructurada](https://ai.google.dev/gemini-api/docs/structured-output) · [Límits del projecte](https://ai.google.dev/gemini-api/docs/rate-limits) · [Preus](https://ai.google.dev/gemini-api/docs/pricing).
