# Convivència en joc · proposta tècnica per a la HackEPS 2026

**Comenceu aquí.** «Convivència en joc» és el títol del repte de la Paeria. El nom del videojoc continua obert. Aquest paquet conté decisions proposades per començar a programar. Les tasques encara són pendents.

## Quina experiència volem defensar?

Una ciutadana et demana que l'acompanyis a travessar una plaça. La pots ajudar ara mateix. Quan hi tornes l'endemà, però, les cadires continuen al mateix lloc. La persona que vol entrar-hi sola encara té el mateix problema. En una altra partida, haver parlat amb qui porta la terrassa canvia la distribució de la plaça i també el nombre de llocs disponibles per al concert. El jugador ha de poder veure aquesta diferència i explicar a qui ha afectat.

**Fets verificats.** La pàgina 4 del PDF de la Paeria exigeix dues situacions de convivència o civisme, tres perspectives com a mínim, accions interactives, efectes diferenciats i ús real d'IA en una demo funcional. El document deixa oberts format, arquitectura i ús concret de la IA. L'equip guanyador rep quatre iPads A16 de 128 GB. La distribució interna queda pendent. La UdL fixa el final del desenvolupament diumenge 29 a les 11.00 i les presentacions a les 11.30, hora de Lleida. [Programa UdL](https://estiu.udl.cat/ca/serveis/oficina/agenda/10a-HackEPS/)

**Decisions de l'equip.** Novel·la visual per a tota la ciutadania, situada a Lleida, amb un ciutadà corrent com a protagonista, diàleg, decisions lliures, memòria i conseqüències. La visió inclou català i castellà, veus i una campanya més llarga. Sou dues persones i reserveu les tres últimes hores per a la demo.

**Supòsits de treball.** Una partida individual, en un sol navegador i una sola pestanya. Dos dies narratius duren 3–5 minuts en total. Els noms, les persones i els conflictes de la plaça de Sant Joan són de ficció. Accés al model, crèdits i qualitat en català pendents d'una prova amb el vostre compte. Els temps de TASKS.md són objectius de l'equip.

## Abast i acceptació

| Prioritat | Lliurable | Quan el donem per bo |
|---|---|---|
| Obligatori per al nostre MVP | Dos dies, un espai recognoscible, tres persones amb necessitats pròpies, quatre opcions disponibles a cada decisió | Es pot recórrer tota la partida en català i arribar a un desenllaç. Cada personatge pot prendre la paraula i cada decisió té una conseqüència observable. |
| Obligatori | Acció lliure interpretada per Gemini i confirmada pel jugador | Una frase nova en llenguatge natural es tradueix en una acció permesa. Una petició ambigua permet precisar-la. El jugador pot obrir la llista d'opcions disponibles de l'escena amb «Ajuda». La llista també apareix després de quatre intents d'aclariment consecutius (respostes `clarify` o coincidències bloquejades). |
| Obligatori | Memòria entre dies, efectes per perfil, dos desenllaços i repetició | Dues partides amb la mateixa decisió del segon dia mostren una diferència atribuïble al primer. Cada reacció explica un efecte concret. |
| Obligatori | Presentació executable, controls accessibles, recursos locals | Ordinador i pantalla mòbil, text llegible, botons amb teclat, llenguatge planer, efectes explicats amb text, partida nova i represa local. Demo presencial possible des del portàtil. |
| Obligatori | Accessibilitat del jugador en català i castellà | Objectiu WCAG 2.2 AA. Es pot recórrer la partida amb el teclat, amb lector de pantalla i sense àudio. Els ajustos de lectura i presentació es conserven independentment de la partida. La narració és voluntària i cada decisió, proposada amb text lliure o triada amb «Ajuda», requereix confirmació. |
| Important | Castellà complet i revisat, segona passada visual i de diàlegs | Mateixes escenes, accions i conseqüències en ambdues llengües. Mostrar el selector quan la traducció estigui completa. |
| Opcional | Tres veus amb ElevenLabs, nom del protagonista, variació d'una escena | Àudio voluntari amb text disponible. Variació dins d'una escena ja provada. Cada extra entra després de superar tots els criteris obligatoris. |
| Ajornat per a la hackató | Generació oberta de campanyes, nous personatges en directe, avatar gràfic, comptes, partides al núvol, estadístiques globals | Reconsiderar quan hi hagi contingut i usuaris que ho justifiquin. |

Evidència dels criteris de hackató (tests, CI, equip, incidències, aprenentatge): [docs/HACKEPS.md](docs/HACKEPS.md).

## Decisions d'arquitectura

| Decisió proposada | Motiu per a aquest joc | Alternativa considerada |
|---|---|---|
| TypeScript a client, servidor i motor | Les mateixes definicions d'escena i acció serveixen als dos desenvolupadors. | Python/FastAPI és raonable si ja disposeu d'un backend propi. En aquest projecte afegeix un segon entorn i obliga a sincronitzar esquemes. C i Java tampoc simplifiquen la interfície web. |
| React, Vite, HTML i CSS, amb el motor fora dels components | La pantalla necessita retrats, diàlegs, focus de teclat i un formulari. Es pot provar el motor sense navegador. | Ren'Py simplifica l'autoria d'una campanya llarga. Godot o Phaser tindrien més sentit amb moviment o animacions que determinessin el joc. Next.js també funcionaria, però aquí només necessitem una ruta d'IA i fitxers estàtics. |
| Node 24 LTS, Express 5, npm i un sol repositori | Un procés serveix el web compilat i la ruta d'IA des del mateix origen. Desenvolupament amb proxy de Vite a Express. A fixa versions compatibles i conserva el lockfile al primer build. | Un backend separat per servei multiplica els punts que poden fallar durant la presentació. |
| Motor de transicions en TypeScript, catàleg local, una partida JSON versionada en localStorage | Dues escenes tenen poques transicions. Una persona pot reprendre la partida amb el mateix navegador i origen. | SQLite seria el pas següent si calgués compartir o administrar partides. PostgreSQL, vectors, RAG i comptes tenen poc rendiment en una història de dos torns. |
| Gemini mitjançant @google/genai al servidor i validació amb Zod | El model interpreta paraules imprevistes. El catàleg fixa quines conseqüències es poden defensar narrativament. | Un LLM que escrigui el torn sencer faria difícil demostrar per què una decisió reapareix més tard. |
| Fons i retrats preparats durant la producció | Una il·lustració de la plaça, dues variants de disposició i tres retrats reutilitzables. Es poden dibuixar o generar, revisar i exportar a WebP amb autoria/procedència anotada. | Demanar imatges o veus a cada torn afegiria esperes i podria canviar la identitat visual dels personatges. |

## Per començar en paral·lel

1. A i B dediquen 30 minuts a llegir els criteris anteriors, confirmar els sis identificadors d'acció de CONTRACTS i revisar les sis conseqüències. Límit de planificació inicial de 45 minuts.
2. A assumeix motor, servidor, contracte i integració. B assumeix escenes, experiència del jugador i demo. Els dos poden treballar amb exemples del contracte abans de la primera crida al model.
3. Per a tasques i dates, llegiu [TASKS.md](TASKS.md). Per construir una peça concreta, llegiu només la secció pertinent de [docs/CONTRACTS.md](docs/CONTRACTS.md). Per a premis, proves, pla B i guió, consulteu [docs/DEMO.md](docs/DEMO.md).
4. AGENTS.md conté les normes de treball. CLAUDE.md remet a aquestes normes. TOOLS.md és la referència opcional de configuració que ja teníeu. El paquet es pot copiar a l'arrel del futur repositori.

Fonts tècniques: [Vite](https://vite.dev/guide/) · [Express i fitxers estàtics](https://expressjs.com/en/starter/static-files/) · [Persistència al navegador](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [Sortida estructurada de Gemini](https://ai.google.dev/gemini-api/docs/structured-output).
