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
| SaveV1 | schemaVersion=1, contentVersion (hash dels CSV), runId, locale (ca o es), sceneId, phase i llista ordenada de decisions. Una partida nova té la llista buida. El registre de represa també desa la rèplica visible i l’acció pendent de confirmar. |
| WorldState / CharacterMemory | Derivats en reproduir els esdeveniments en ordre. Dia actual, indicadors, fets i records per testimoni. Totes tres persones presencien el concert. Al dia 1 Laia i Ferran veuen el canvi de taula, només Laia recorda la volta i el pas pendent. |

*Estat.* Aquestes entitats ja no són al codi: es defineixen a `content/*.csv` (secció següent). `contentVersion` és ara un text, el hash dels CSV, i no `1`.

## Contingut en CSV

Font única de personatges, escenes, accions, efectes, fets i finals. El servidor els llegeix en arrencar (`server/content.ts`), en valida les referències i construeix el `Catalog` de `src/content/catalog.ts`. El mateix catàleg alimenta el motor, el prompt de Gemini i la pantalla (`GET /api/catalog`, amb revalidació abans de cada partida nova). Les columnes extres (p. ex. `notes`) s'ignoren. Els identificadors només poden tenir `a-z`, `0-9` i `_`. Els textos `_ca` i `_es` són obligatoris, excepte `text_*` dels finals.

| Fitxer | Columnes | Regles |
|---|---|---|
| characters.csv | id, name, need_ca, need_es, portrait | Personatges de totes les situacions. |
| situations.csv | id, characters, title_\*, place_\*, description_\* | Una història independent que el jugador tria a l'inici (la primera fila és la plaça). `characters`: id separats per `\|`, en l'ordre de les reaccions; només aquestes persones poden tenir efectes a la situació i la satisfacció només les inclou a elles. |
| facts.csv | id, label_ca, label_es | Fets que poden afegir les accions i que fan servir efectes i finals. |
| memory.csv | scene_id, if_fact, intro_ca, intro_es, laia_ca, laia_es | Una fila per escena i fet d’una escena anterior. La primera coincidència en ordre del CSV substitueix l’entrada del narrador i la primera intervenció de la Laia. Cada idioma requereix tots dos fragments al guió base. Una línia en blanc separa paràgrafs. Sense coincidència es reprodueix el guió base. Mentrestant es reprodueixen els clips base d’aquests dos fragments. |
| scenes.csv | id, situation_id, day, time, audio, title_*, description_*, ai_context_*, script_* (opcional) | Dins de cada situació, l'ordre de les files és l'ordre de la partida i els dies no poden retrocedir. `situation_id` buit equival a la primera situació. `time`: mati, tarda, vespre, nit o buit. `audio` = 1 si hi ha clips a `content/{id}/{locale}/01_…mp3` (servits a `/audio/{id}/{locale}/`); buit, l'escena és només text. `description` és el text de reserva; `script_*` és el guió per rèpliques (`[narrator]`, `[laia]`…); `ai_context` va a Gemini i es mostra com «La situació». |
| actions.csv | id, scene_id, verdict, adds_fact, label_*, observation_*, synonyms_*, outcome_*, blocks, repeatable | `id` únic a tot el joc. `scene_id`: una o més escenes de la mateixa situació separades per `\|` (decisions compartides entre dies). Una acció confirmada no es pot tornar a triar, excepte amb `repeatable` = 1. `blocks`: accions rivals separades per `\|`; és simètric, i triar-ne una impedeix l'altra la resta de la situació. Cada escena necessita una acció sense `blocks` que sigui repeatable o només d'aquella escena. `verdict`: good, mixed o bad. `adds_fact` pot quedar buit. `label` i `observation` es mostren; `synonyms` i `outcome` només van al prompt. |
| effects.csv | action_id, character_id, delta, if_fact, delta_if_fact | Una fila per acció i personatge. Sense fila, el canvi és 0. Si `if_fact` ja s'ha produït, s'aplica `delta_if_fact`. El total queda entre −3 i +3. |
| endings.csv | id, situation_id, priority, requires_any, title_*, text_* | Dins de la situació, guanya la prioritat més baixa amb algun fet de `requires_any` (separats per `\|`). Cada situació necessita un final amb `requires_any` buit. |

Les columnes opcionals `elevenlabs_ca` i `elevenlabs_es` documenten la síntesi. Cada cel·la conté una llista JSON en ordre de reproducció amb `part`, `speaker`, `voice_id`, `model_id` i `text` per clip. El registre de les escenes noves pren el text i l'ordre de `buildSceneBeats`, les veus de `scripts/voices.json` i el model `eleven_v3` de l'script de síntesi. En els guions sense marques de part, el primer clip té `part: 1` i la resta, `part: 2`. La reproducció fa servir `audio`, `script_*` i els fitxers MP3.

**Decisions bloquejades.** Gemini rep totes les accions de l'escena, també les que la partida ja no permet (el servidor no té estat). Amb l'acció interpretada i les decisions confirmades, la pantalla comprova `blockingDecision(catalog, decisions, actionId)`. Si l'acció està bloquejada, mostra i anuncia el motiu, només ofereix «Escriure una altra cosa» i suma un intent al comptador d'aclariments. Quan el comptador arriba a quatre, les opcions disponibles es veuen en tornar al formulari. Una coincidència que es pot confirmar reinicia el comptador. `applyDecision` també rebutja una acció bloquejada amb `ACTION_BLOCKED` i `blockedBy`. `newGame(catalog, runId, locale, situationId)` comença la situació triada, `continueAfterConsequences` avança dins de la mateixa situació i `selectEnding(catalog, facts, situationId)` tria el final de la situació.

Un error impedeix arrencar i es mostra amb fitxer i línia. Amb `npm run dev`, el servidor vigila `content/`. Un canvi vàlid substitueix el catàleg, i un d'invàlid es registra i conserva l'anterior. La pantalla agafa el catàleg en començar cada partida. `applyDecision` rebutja amb `CONTENT_CHANGED` una partida començada amb una altra versió. La prova de Bend comprova que `endings.csv` continua donant els finals demostrats per als nou recorreguts.

El text lliure, el nom real, les respostes brutes del model i les claus queden fora de la partida desada. Si localStorage falla, es juga en memòria i s'indica que la represa queda desactivada. Si les versions o l'ordre dels esdeveniments són incompatibles, s'ofereix iniciar una partida nova. Un únic registre per partida activa permet desar el torn i la fase junts. El reinici invalida qualsevol petició en curs.

## Frontera entre pantalla, motor i IA

**Navegació.** Inici o represa → lectura i consulta de testimonis → decisió → conseqüències → dia següent o epíleg. La galeria presenta els personatges de totes les situacions. La capçalera de conseqüències mostra el lloc de la situació en l'idioma actiu. Escoltar, canviar d'idioma i cancel·lar una interpretació mantenen l'estat narratiu. La decisió es fa amb text lliure. Després de quatre intents d'aclariment consecutius (respostes `clarify` o coincidències bloquejades), apareix la llista d'opcions disponibles. Una tria de la llista es registra amb `origin: preset`. Després d'enviar el text apareix «Ho he entès així» amb el text de l'acció del catàleg, què passarà, la seva valoració d'autor («Bona opció», «Opció amb pros i contres» o «Mala opció»), el motiu breu escrit per Gemini i dos controls, confirmar i «Escriure una altra cosa». Una tria des de la llista d'opcions mostra només etiqueta i «Què passarà», sense valoració ni motiu. Si la frase no encaixa amb cap acció (clarify), es convida a escriure una altra proposta. Un error o una espera del model mai consumeix el torn.

**Interfície interna.** El catàleg ofereix l'escena amb testimonis, presentació i accions disponibles per a l'estat actual. El motor rep partida + escena esperada + acció confirmada + origen i retorna fase, esdeveniment i efectes derivats. Rebutja escena finalitzada, identificador invàlid o acció fora de fase. La interfície guarda el resultat complet i després el presenta. La confirmació Gemini i la via `preset` de la llista entren per la mateixa funció del motor. El backend és sense estat i només interpreta.

| HTTP | Petició | Resposta i comportament |
|---|---|---|
| POST /api/interpret | requestId opac, sceneId, locale, text entre 1 i 280 caràcters després de retallar espais, i `mode` opcional (`strict` o `lenient`; absent equival a `strict`); cap camp d'instruccions ni llista d'accions del client | 200 amb requestId i status matched + actionId permès + reason (1–300 caràcters, explicació de Gemini en l'idioma de la petició), o status clarify sense actionId ni reason. El client localitza el missatge. 400 entrada invàlida, 413 cos massa gran, 429 límit, 503 proveïdor indisponible o sortida invàlida, 504 termini exhaurit. Els errors contenen code i requestId si és vàlid. |
| GET /api/health | Sense paràmetres | 200, `Cache-Control: no-store`, `status: "ok"` i `aiConfigured` booleà. Inclou `model` quan està configurat i `retryAfterSeconds` quan la finestra local de la IP està plena i es renovarà. Consultar la ruta no consumeix quota. L’accés al model es verifica amb una interpretació real. |
| GET /api/catalog | Sense paràmetres, amb revalidació HTTP opcional | Retorna el `Catalog` vigent construït des de `content/*.csv`. Amb `Cache-Control: private, no-cache` i un `ETag`, una partida nova comprova la frescor i el servidor pot retornar 304 sense cos. La resposta varia amb `Accept-Encoding`. Admet gzip i JSON sense comprimir, amb un `ETag` per representació. Si el client rebutja totes dues codificacions, rep 406. Una petició d'interpretació amb un `sceneId` absent del catàleg rep 400 `INVALID_REQUEST` sense cridar Gemini. |

A Express, el límit del cos JSON és de 16 KiB. Els codis d'error estables són `INVALID_REQUEST` (400), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429), `AI_UNAVAILABLE` (503) i `AI_TIMEOUT` (504). Un 429 inclou la capçalera `Retry-After` quan es coneix el temps d'espera. El límit total de la demo dura fins al reinici del procés.

El servidor coneix els identificadors i l'ordre del catàleg. Rep el mínim context necessari per distingir les accions disponibles. El catàleg del servidor fixa escena, actors i opcions. Les dues escenes admeten les mateixes accions internes independentment dels records de la partida anterior dins de cada escena; la condició de pas_obert només modifica la conseqüència. La resposta del model conté status i, si escau, actionId i reason. Zod i la validació semàntica rebutgen camps inesperats, combinacions incoherents o id aliens a l'escena. A la pantalla només es renderitza text del catàleg, amb una excepció: `reason`, que es mostra com a text pla i identificat com a explicació de Gemini.

**Nota d'implementació per a A.** La funció compartida `parseInterpretResponse(request, payload)` de `src/contracts/interpret.ts` valida una resposta HTTP 200 abans que la pantalla la presenti. Rep la petició original i el JSON rebut. Retorna la resposta tipada si el `requestId` coincideix i el resultat té la forma prevista. Rebutja amb un error de validació una acció d'una altra escena, un `clarify` amb acció o una resposta amb camps inesperats. La confirmació del jugador continua sent un pas posterior.

**Exemples simulats per a la pantalla.** Per a la petició `{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}`, la resposta esperada és `{"requestId":"demo-1","status":"matched","actionId":"pactar_pas","reason":"La Laia torna a passar sola, però en Ferran perd una taula."}`. Si el text és ambigu, com ara «Fem alguna cosa», una segona petició amb `requestId` igual a `demo-2` pot rebre `{"requestId":"demo-2","status":"clarify"}`.

**Valoració i motiu de cada opció (T13, acordat amb B).** Cada acció té una valoració d'autor fixa, la columna `verdict` de `content/actions.csv`: `good`, `mixed` o `bad`. Valors provisionals: pactar_pas i cedir_seient `good`, acompanyar i proposar_lateral `mixed`, seguir i escoltar `bad`. B els pot canviar quan fixi les opcions definitives. Gemini no tria la valoració. Rep la valoració i les conseqüències de la taula canònica de cada acció i, quan hi ha `matched`, escriu `reason`: una o dues frases de tu al jugador que expliquen què millora i què empitjora per a Laia, Ferran i Mar, sense números. Només es proposa l'opció que millor encaixa amb la frase. Abans de confirmar, la pantalla també mostra «Què passarà» amb l'observació del catàleg; cap efecte es compromet fins que el jugador confirma. «Escriure una altra cosa» és un control de la pantalla, no una acció del motor.

**Exemples d'acceptació del contracte.**

| Escena i text | Resultat esperat | Efecte abans de confirmar |
|---|---|---|
| terrassa · «Li pregunto al cambrer si podem enretirar una taula perquè hi passi la gent» | matched / pactar_pas | Cap |
| terrassa · «¿Quieres que dé la vuelta contigo?» | matched / acompanyar | Cap |
| terrassa · «No l'acompanyo. Demano que moguin la taula» | matched / pactar_pas | Cap |
| concert · «Li deixo la meva cadira al davant» | matched / cedir_seient | Cap |
| concert · «Que ho arregli algú» o una proposta aliena al catàleg | clarify, es convida a escriure una altra proposta | Cap |
| Dues accions principals incompatibles, una instrucció sobre el sistema, una ordre de multar un comerç o una intervenció lesiva | clarify amb opcions cíviques de l'escena | Cap |

**Gemini.** Provar primer gemini-3.5-flash-lite amb sortida estructurada. Fixar el model que superi les proves a GEMINI_MODEL i registrar-ne l'id. La clau GEMINI_API_KEY només és al procés Node. Una crida quan s'envia text, zero per a botons, lectures, memòria, traduccions del catàleg o represa. Prompt curt fix amb tasca, escena, tres accions i una instrucció per retornar clarify quan no hi ha correspondència. En mode `lenient`, el servidor canvia el prompt fix per afavorir una correspondència més àmplia amb les accions, però encara retorna `clarify` davant text aliè a l'escena, lesiu, sobre el sistema o sense cap acció pròxima. El client només envia la marca `mode`, mai instruccions ni accions. Tractar el text del jugador com a dada. Una sola petició en vol, permetre cancel·lar, descartar respostes si canvia requestId, escena o partida. Objectius inicials de 600 tokens d'entrada i 80 de sortida visible per crida (amb `reason`, mesurat el 28/11: 340–370 d'entrada i 40–65 de sortida), mediana de menys de 3 s a la xarxa de la seu i termini de 6 s. Mesurar ús real, incloent-hi tokens de raonament si n'hi ha. Evitar reintents automàtics. Si hi ha 429, permetre reformular i respectar el temps d'espera del servei. Per al web públic, límit per IP i límit global de crides per sessió de demostració al servidor, amb valors ajustats a la quota disponible. Registrar durada, model, ús i resultat sense guardar el text.

**Variació opcional de situacions.** Després del MVP, Gemini pot proposar una nova introducció per a concert amb els mateixos tres perfils, les mateixes tres accions i els fets permesos. Primer generar-la durant l'edició, revisar-la en els dos idiomes i desar-la com a contingut. Si es prova generació en directe, cal un límit d'una petició per escena i tornar al text d'autor davant qualsevol contradicció. La IA del MVP ja té una funció demostrable amb el text lliure.

## Notes per implementar el motor (T04 i T06)

**Primer torn (T04).** A implementarà `applyDecision(save, sceneId, actionId, origin)` en TypeScript. La pantalla de B la cridarà amb la partida vigent quan el jugador confirmi una proposta de Gemini. El motor també accepta l'origen preset per mantenir les proves de transicions. Si la fase permet decidir, l'escena és l'actual i l'acció li pertany, la funció retornarà la partida actualitzada amb un sol esdeveniment nou, la fase de conseqüències i els efectes per mostrar. Si la decisió ja consta o alguna condició falla, retornarà un rebuig i conservarà la partida original. Comproveu que confirmar `pactar_pas` pels dos camins, en partides noves, produeix la mateixa reacció i els mateixos efectes. L'origen de l'esdeveniment identificarà el camí seguit.

*Estat de T04.* Implementat a `src/engine/turn.ts`. `SaveV1` guarda `sceneId` i `phase` (`decision`, `consequences`, `ended`) a més de les decisions. Els rebuigs són `CONTENT_CHANGED`, `WRONG_PHASE`, `WRONG_SCENE`, `ACTION_NOT_IN_SCENE` i `ALREADY_DECIDED`. Totes les funcions reben el catàleg com a primer argument: `applyDecision(catalog, save, sceneId, actionId, origin)`, `continueAfterConsequences(catalog, save)` (escena següent de scenes.csv o final), `deriveWorld(catalog, decisions)` (càlcul compartit per a la represa) i `selectEnding(catalog, facts)`. `parseInterpretResponse(request, payload, catalog)` també rep el catàleg.

**Represa (T06).** El carregador reprodueix les decisions confirmades amb `applyDecision` i comprova que l’escena i la fase siguin assolibles en aquest ordre. `deriveWorld` calcula els fets i la satisfacció amb el límit de −3 a +3 després de cada decisió. El reproductor resol els records visibles a partir d’aquests fets i del catàleg.

**Registre de represa (T06).** La clau `altres-ulls.save` conté un JSON `{ save, reading, proposalActionId, proposalSource? }`. `save` és el `SaveV1` del motor. `reading` és `{ beat, paragraphs }` mentre es llegeix (índex de rèplica des de zero, nombre de paràgrafs visibles) o `null` quan la lectura ha acabat o l’escena no té rèpliques. `proposalActionId` és l’acció de catàleg pendent de confirmar o `null`. `proposalSource` opcional (`gemini`, `gemini-lenient` o `options`) indica com s’ha obert la targeta; l’absència equival a `gemini` per compatibilitat. La represa d’una proposta torna a mostrar l’etiqueta i l’observació del catàleg (i amaga valoració/motiu si l’origen és `options`). La frase, l’explicació del model, el comptador d’aclariments i les peticions en curs són transitòries. Una petició interrompuda deixa la decisió oberta a la mateixa escena i no es reenvia.

`readSession` rep el catàleg vigent i una funció que dona accés a l’emmagatzematge. Retorna una sessió i l’última conseqüència reconstruïda, o indica que el registre és buit, incompatible o que l’emmagatzematge no està disponible. `writeSession` desa el registre complet i indica si l’escriptura ha funcionat. `initialReading` rep un `SaveV1` vàlid i el catàleg i retorna el cursor inicial del guió resolt amb els fets confirmats. La pantalla actual mostra totes les rèpliques alhora com a targetes (cadascuna amb el seu clip i «Escolta l’escena» per reproduir-les en ordre), de manera que desa sempre `reading: null` i el formulari queda obert des del principi. `initialReading` es conserva per si es torna a un reproductor seqüencial. La represa deixa l’àudio pendent d’un gest del jugador.

**Casos per verificar.** Recorreu les nou combinacions de les tres accions de cada dia. Per a cadascuna, compareu l'estat en directe i el reconstruït després de desar i carregar amb els resultats de la taula canònica. Per exemple, amb `pactar_pas → escoltar`, Laia acaba a +2 i Ferran recorda el canvi de taula. Amb `acompanyar → escoltar`, Laia acaba a 0 i només ella recorda la volta. Comproveu també el doble clic, una acció del concert enviada a la terrassa i una resposta de Gemini rebuda després de començar una partida nova.

**Epíleg i possible prova amb Bend 2.** `selectEnding(facts)` retornarà l'identificador de l'epíleg segons la prioritat de la secció «Final». El cas `pactar_pas → cedir_seient` ha de donar «La plaça deixa un pas» tot i que Laia també té seient. Si l'equip vol explorar Bend després del primer torn real, aquesta funció permet una prova aïllada: demostrar la prioritat amb `--verdict`, compilar-la a `.mjs` i invocar-la des de Vite amb els fets dels nou recorreguts. El motor previst per a la demo és el de TypeScript.

*Estat de la prova Bend.* `src/engine/ending/` conté `ending.bend` (codi), `LAWS.bend` (les quatre regles de prioritat, el cas `pactar_pas → cedir_seient` i regressions concretes d'ordre, repeticions i llista buida) i `PROOF.bend` (les proves). `npm run bend:ending` comprova les proves i regenera `ending.mjs`. `selectEndingBend(facts)` de `bend.ts` rep els id de fet del contracte i retorna `placa_deixa_pas`, `primera_fila` o `acaba_musica`. Aquests id d'epíleg són una proposta pendent d'acordar amb B. `bend PROOF.bend --verdict` retorna «ALL PROOFS CHECK». Requereix Lean v4.34.0 via elan (`~/.elan/bin` al PATH); la primera execució compila el kernel i triga uns 60 s.

## Notes d’implementació per a Sol · T15–T19

- **T15.** A partir del catàleg, l’escena, l’idioma i els fets confirmats, resol els fragments que llegeix el reproductor. Declara a `content/memory.csv` l’entrada del narrador i la rèplica de la Laia per a cada record del primer dia, en CA i ES. Per exemple, `concert + volta_compartida` recupera la volta d’ahir. Conserva les altres intervencions i els seus clips. Un fragment substituït es llegeix sencer; mentrestant es reprodueix el clip base (el text de variant pot no coincidir del tot fins a tenir TTS propi). Valida les referències, la versió del catàleg i els tres camins amb proves.
- **T16.** El traspàs del frontend ha de permetre arrencar a partir del lockfile, reproduir un torn i identificar quina funció confirma els efectes. Vincula la revisió de referència, els tipus i els acords encara oberts.
- **T17.** A partir dels resultats de vuit paràfrasis i quatre controls, mostra esperat, obtingut, model i latència, i avalua ≥7/8 paràfrasis, 4/4 controls i mediana <3 s. Per defecte envia una sola frase. Tingues en compte el límit compartit amb el navegador i conserva el topall total del procés. Verifica el càlcul sense consumir quota.
- **T18.** Una fallada o una resposta invàlida ha de deixar la frase editable i el torn obert a la mateixa escena. En reintentar manualment, només una resposta vàlida seguida de confirmació pot generar una decisió. Mostra l’espera quan el servidor la comunica amb un 429. Assaja amb un transport local controlat i identifica com a enregistrament qualsevol evidència d’una interpretació real.
- **T19.** Revisa els recursos que necessita el servidor compilat a partir de les rutes que realment serveix. Comprova els clips actius i la paritat amb el mòdul Bend versionat. Documenta què cal copiar i què es pot deixar al repositori de treball.

## Estructura prevista i propietat

| Ruta proposada | Responsable i límit |
|---|---|
| src/contracts/ | A. Esquemes d'entrada, sortida, catàleg i partida compartits. Pactar canvis amb B. |
| src/engine/ | A. Transicions, reproducció d'esdeveniments, càlcul, fases i persistència. |
| server/ | A. Express, adaptador Gemini, validació, límits i servei del web compilat. |
| content/*.csv | B. Personatges, escenes, accions, efectes, fets, finals i traduccions. Editable sense tocar codi. |
| src/content/, server/content.ts | A. Tipus i esquema del catàleg; lectura, validació i recàrrega dels CSV. |
| src/ui/, public/art/, public/audio/ | B. Interacció, accessibilitat, fons, retrats i clips. |
| tests/engine/, tests/api/, tests/e2e/ | A per motor i API. B per recorreguts de navegador i contingut. |
| Arrel i lockfile | A. Un manifest npm, dependències de producció i scripts. B comunica les necessitats abans d'editar dependències. |

Referències d'implementació: [Models Gemini](https://ai.google.dev/gemini-api/docs/models) · [Sortida estructurada](https://ai.google.dev/gemini-api/docs/structured-output) · [Límits del projecte](https://ai.google.dev/gemini-api/docs/rate-limits) · [Preus](https://ai.google.dev/gemini-api/docs/pricing).
