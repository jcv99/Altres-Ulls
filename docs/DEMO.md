# Demostració, riscos i premis

## Guió de tres minuts

| Temps | Què feu davant del jurat | Què ha de quedar demostrat |
|---|---|---|
| 0.00–0.35 | Obriu la plaça i escolteu tres rèpliques curtes. «Jo hi vull arribar sola», diu Laia. Ferran necessita espai per servir i Mar busca un lloc per al públic. | Tres interessos concrets en un espai compartit de Lleida. |
| 0.35–1.20 | Convideu algú a proposar amb les seves paraules com parlaria amb Ferran. Envieu la frase en directe, ensenyeu l'acció interpretada i confirmeu-la si reflecteix la proposta. | La IA té una funció visible. Una formulació nova té conseqüències al joc. Si la proposta queda fora de les sis accions del catàleg, el joc demana aclariment. |
| 1.20–2.10 | Mostreu la taula retirada, la reacció de Ferran i la de Laia. L'endemà torna a aparèixer Laia. Trieu quedar-vos a escoltar el concert. | Dos dies, un record concret i conseqüències diferents sense una puntuació moral total. |
| 2.10–3.00 | Reinicieu, acompanyeu Laia pel camí alternatiu i torneu a escoltar el concert. Avui us reconeix, però continua trobant el pas estret. | Amb la mateixa decisió final i un primer dia diferent, canvien l'accés, la reacció i el desenllaç. |

Si el jurat proposa una altra acció vàlida, seguiu la branca corresponent i feu servir la repetició per mostrar la diferència. Prepareu una segona pestanya independent en un perfil de navegador separat per saltar al concert en una partida ja jugada si el temps de presentació és curt. Indiqueu que és una partida preparada.

## Recorregut amb teclat i sense àudio del joc

1. Deixeu els controls d’àudio i dictat sense activar. Premeu Tab i Enter per saltar al contingut principal, i continueu amb Tab fins a «Començar la història».
2. Trieu una situació amb Tab i Enter. El focus passa al títol de l’escena. Recorreu els testimonis o activeu «Mode de lectura» per veure els paràgrafs complets.
3. Escriviu la proposta i activeu «Enviar proposta». Si Gemini troba una acció, el focus passa al títol de la interpretació. Llegiu-la i activeu «Confirmar decisió» o «Escriure una altra cosa».
4. Llegiu els canvis en text, continueu fins a la següent escena i repetiu el torn fins a l’epíleg. Des d’«Accessibilitat» podeu consultar l’historial de les decisions confirmades.

La suite `npm run test:a11y` usa el catàleg local i simula les respostes de Gemini. Les veus disponibles i el dictat s’han de comprovar al navegador de la demo per a cada llengua. Si la veu o el micròfon no estan disponibles, el text de l’escena i el camp de la proposta continuen funcionant.

### Registre de verificació d’accessibilitat

- `npm run check`, `npm test` (106 proves), `npm run build` i `npm run test:a11y` (35 proves) han passat. Les 39 anàlisis amb axe de la suite completa no han detectat infraccions en els estats comprovats.
- La passada inicial amb la base de semàntica i focus detectava desplaçament horitzontal a 360 px en ampliar la lletra i l’espaiat. També s’ha corregit l’enllaç de salt, que amb Orca movia la pàgina però deixava el focus a l’enllaç.
- Orca 51.2 i Firefox 161 a Fedora, amb el teclat i la parla del lector de pantalla activa. S’ha completat la partida de la plaça en català amb dues confirmacions i sense àudio del joc. S’han comprovat el salt al contingut, el focus dels títols, el retorn de focus amb Escape i l’avís de proposta llesta una vegada per torn. Les interpretacions eren simulades.
- Firefox amb zoom del navegador al 200% i al 400%. L’escena i el diàleg d’accessibilitat cabien sense desplaçament horitzontal, també amb una finestra de 291 píxels CSS al 400%. Chromium comprova a més 320 i 360 píxels CSS, espaiat de text, tacte emulat, colors forçats i moviment reduït emulats.
- Un perfil de Firefox amb les animacions de GTK desactivades ha activat el moviment reduït. Amb la substitució de colors del navegador, Firefox també ha activat els colors forçats amb el tema del joc en mode «Segueix el sistema».
- A Firefox s’han iniciat i aturat veus sintètiques del navegador en català i castellà. A Chromium una gravació MP3 real ha mantingut el punt de reproducció en pausar i reprendre. Els errors de reproducció i el dictat s’han provat amb respostes simulades.
- Queden pendents la prova amb un micròfon físic en els dos idiomes, els colors forçats activats des de l’escriptori i la revisió amb persones usuàries de tecnologia d’assistència. Les comprovacions fetes cobreixen recorreguts concrets del joc.
- T22. Després de quatre intents consecutius (respostes `clarify` o coincidències bloquejades), apareixen les opcions disponibles. El flux s’ha verificat amb Gemini simulat en proves E2E. La bateria real del mode tolerant és a [assaig-gemini-lenient.txt](assaig-gemini-lenient.txt). Queda pendent provar la llista només amb teclat, amb Orca i Firefox, i al 200 % de zoom o a 360 px en una escena de cinc o més accions.
- Auditoria WCAG 2.2 del 28/11 (registre complet a [ACCESSIBILITY.md](ACCESSIBILITY.md)): es va mesurar el contrast real del text painted sobre la il·lustració, mida de text i mida dels objectius en 12 pantalles, perquè axe no avala el contrast sobre imatge. S'hi van trobar i corregir deu defectes: el comptador de caràcters dins de `aria-describedby` (repetia la descripció a cada tecla), l'etiqueta del lloc pintada sobre la il·lustració (1,3:1 a 360 px), el text de necessitat de les conseqüències (4,34:1), 38 textos essencials entre 8 i 10 px, caselles de 16 px, el botó de nova partida reduït a 29 px, glifs decoratius exposats al lector de pantalla, `aria-label` sobre un `div` genèric, la pèrdua de l'etiqueta del lloc en mode lectura i el «×» del tancar. La mesura posterior dóna 0 fallides de contrast i 0 textos per sota de 12 px. Les regressions són a `tests/e2e/readability.spec.ts` (6 proves).

## Proves i desplegament

| Risc | Prova d'acceptació durant el desenvolupament | Resposta si falla |
|---|---|---|
| Branques incoherents | Vitest recorre les 3 × 3 combinacions. Verificar epíleg i fets, aplicar efectes només una vegada i comparar els dos recorreguts del guió. | Corregir la taula o transició abans de polir la pantalla. |
| Classificació equivocada o una resposta invàlida | 12 frases redactades per l'altra persona: dues paràfrasis per escena en cada llengua (8), una negació, una doble intenció, una acció inviable i una fora de tema. Registrar resultat esperat, obtingut i latència. Les 4 de control han de donar l'acció o aclariment previst. Objectiu mínim de 7/8 en paràfrasis i 4/4 en controls. | Ajustar les descripcions de les accions o provar un Flash disponible més capaç amb el mateix esquema. Confirmació humana sempre. Provar un ID d'una altra escena i camps addicionals amb proveïdor simulat. |
| Clau, quota, connexió o latència | Fer una crida real a l'inici i abans de l'assaig. Provar 429, bloqueig del proveïdor, resposta malformada i timeout amb una simulació identificada. El torn queda obert i es pot reformular en cada cas. | Canviar de xarxa o provar un altre model autoritzat amb quota. Reservar una captura o enregistrament d'una crida reeixida amb el resultat real. Mostrar també la partida local executable i distingir explícitament l'evidència enregistrada de la inferència en directe. |
| Pèrdua de progrés o duplicat | Refrescar abans i després de confirmar, fer doble clic, reiniciar durant una crida, carregar un desament incompatible i bloquejar localStorage. | Conservar el torn davant d'un error, tornar a oferir les opcions i continuar en memòria si cal. |
| Text massa petit, confusió o estereotips | Prova a 360 px i a projector; completar amb teclat i àudio desactivat. Una persona aliena explica qui guanya espai, qui cedeix una taula i què canvia demà. Revisar que tots tres personatges també expressin desitjos i puguin decidir. | Escurçar testimonis, augmentar contrast, donar més temps de lectura, substituir comptadors poc clars per una observació concreta. |
| Dictat per micròfon (botó «Dicta») | El reconeixement el fa el navegador, sense Gemini. Comprovat el 28/11: Firefox 161 i Chromium 158 de Fedora només dicten castellà al dispositiu (`ca-ES` no disponible). El català necessita Google Chrome o Edge, que envien l'àudio al núvol de Google. Provar el micròfon a `localhost` abans de l'assaig; des d'una IP de xarxa sense HTTPS el navegador el bloqueja. | Escriure la proposta. Per a la demo en català, obrir el joc a Chrome o Edge. |
| Diferències entre portàtils i allotjament | Des d'un clon net, instal·lar amb el lockfile, executar proves, compilar, arrancar Node i jugar dues escenes. Repetir sense internet contra localhost ja iniciat. | Executar la còpia local compilada amb recursos empaquetats i restablir la connexió per interpretar el text. El vídeo serveix de suport si Gemini no està disponible. El jurat sempre ha de poder interactuar amb el joc. |

**Execució prevista.** Un sol procés Express serveix dist i /api al mateix origen. Scripts que ha de definir T02: npm ci per instal·lar a partir del lockfile existent, npm run dev en desenvolupament, npm run check i npm test per verificar, npm run build i npm start per a la demo. Port configurable amb PORT. El README del futur projecte ha de registrar les versions que realment s'hagin provat, les variables de servidor, els passos de reinici i les limitacions. El control «Nova partida» és la llavor reproduïble. Per a la presentació local, fixeu l'origen i el port per recuperar sempre el mateix desament. Si desplegueu, useu el mateix build en un servei Node amb HTTPS ja disponible; els secrets s'injecten al servidor i els fitxers d'art i àudio se serveixen localment. Reviseu que l'arxiu compilat del client no contingui claus. Pengeu una URL o feu un enviament només com a part del lliurament autoritzat per l'equip.

## Reserva local

Per preparar una carpeta executable des de l’arrel del projecte, feu el build i copieu els fitxers següents. El portàtil de la demo necessita Node 24. Les dependències de producció s’instal·len durant la preparació i es conserven amb la còpia per a l’assaig sense xarxa.

```sh
npm run build
demo_dir=$(mktemp -d)
mkdir -p "$demo_dir"/src "$demo_dir"/content "$demo_dir"/docs
cp -R dist server package.json package-lock.json .env.example "$demo_dir"/
cp -R src/content src/contracts "$demo_dir"/src/
cp -R content/*.csv content/terrassa content/concert "$demo_dir"/content/
cp docs/captura-gemini-real.png docs/assaig-gemini.txt "$demo_dir"/docs/
(cd "$demo_dir" && npm ci --omit=dev --no-audit --no-fund)
echo "$demo_dir"
```

Des de la carpeta preparada, `npm start` obre el servei a `http://127.0.0.1:5173`. Per interpretar en directe, configureu les dues variables de Gemini de `.env.example` al portàtil. El paquet conté els 20 MP3 dels dos dies i idiomes i els CSV amb les variants de memòria. Els vuit MP3 de `content/OLD NO USE/`, `content/Archive.tar.gz` i el document de referència `repte hackEPS 2026.pdf` a l’arrel queden fora de la còpia. La selecció de final utilitza el motor TypeScript compilat al client. Al repositori, `node --test tests/engine/ending-bend.test.ts` comprova la paritat amb el mòdul Bend ja compilat.

Si falla una interpretació, mostreu que la frase segueix al camp de text i que encara sou a la mateixa escena. Si hi ha un temps d’espera, deixeu-lo passar. Quan torni la connexió, premeu «Torna-ho a provar» i confirmeu si la proposta encaixa. Mentre duri la fallada es pot llegir l’escena local i mostrar la captura com a evidència enregistrada.

**Captura d’una interpretació real, 28/11.** Després d’un 503 simulat al navegador, s’ha reenviat la frase «Li demano al cambrer que enretiri una taula per poder passar.» al servidor local. Gemini (`gemini-3.5-flash-lite`) ha retornat `matched / pactar_pas`. La captura correspon al moment anterior a la confirmació. [Obrir la captura](captura-gemini-real.png)

## Patrocinadors

Estimacions de temps addicional per al vostre equip; no són compromisos del proveïdor. Les nou categories i els mecanismes descrits provenen de la [fitxa oficial de MLH](https://www.mlh.com/events/hackeps) i del correu adjunt.

| Categoria i prioritat | Què justificaria presentar-s'hi | Temps, cost i risc |
|---|---|---|
| Gemini API · principal integració | Permet intervenir amb una frase pròpia, incloses negacions i paràfrasis. Presentar l'entrada, la sortida validada i l'efecte al joc. | 60–90 min per primera integració, més avaluació. Clau i quota de projecte. Consultar model, preu i crèdits efectius a AI Studio abans de gastar. |
| ElevenLabs · després del joc complet | Un botó permet escoltar els testimonis amb una veu coherent per personatge. Generar inicialment tres clips en català amb Eleven v3, escoltar-ne la pronunciació i empaquetar-los amb el text. | 30–60 min si ja hi ha accés. Hi ha codi promocional anunciat; import, disponibilitat i drets del pla s'han de comprovar al compte. Verificar amb MLH si els clips pregenerats compleixen les condicions del premi. |
| Entire · només si ja és operatiu a l'inici | Fer un traspàs real amb Sessions, reutilitzar Graph i conservar una mesura comparable de tokens en una tasca equivalent. Brain o Trails si ja els feu servir. | 15 min màxim de configuració. Codi anunciat; cap estalvi garantit. Compartiu només sessions aptes per a l'equip. Si no està a punt, Git i els documents ja cobreixen el traspàs. |
| Vultr · condicional | Servir l'aplicació des d'una instància que l'equip ja sàpiga administrar. | 30–60 min amb compte operatiu. MLH anuncia crèdits, saldo i caducitat pendents. Evitar donar d'alta serveis de pagament per al premi. |
| DEV Writing Challenge · posterior | Explicar amb un exemple per què una mateixa decisió reapareix l'endemà i com vau mesurar la interpretació. | 45–90 min després de la demo. Selecció editorial mensual; comprovar les dates de publicació. |
| Mastra · ajornat | La categoria valora agents autònoms i fluxos amb diversos passos. Aquí una classificació per torn cobreix el cas. | Afegiria orquestració i proves sense millorar les dues escenes. |
| Auth0 · ajornat | Seria útil per reprendre la partida en un altre dispositiu. | Compte de proveïdor, flux d'identitat i suport a errors de sessió. La partida individual es desa al navegador. |
| Tiger Data · ajornat | Tindria interès amb dades de moltes partides i preguntes d'anàlisi. | Necessita base remota, esquema i volum d'esdeveniments. Els indicadors del jugador es calculen localment. |
| Solana · descartat per al prototip | No s'ha identificat cap intercanvi d'actius que ajudi a entendre el conflicte. | Afegiria carteres i dependències externes a una partida de dos torns. |

**Premis i disponibilitat.** El repartiment dels quatre iPads, l'elegibilitat concreta dels dos participants per al premi JMR, la compatibilitat de premis i els saldos dels comptes no estan acreditats en la documentació consultada. El val JMR de 250 € per participant prové del context de l'equip. Una persona pot confirmar aquests punts i el canal/hora de lliurament al taulell durant el desenvolupament de l'altra. La selecció tècnica ja permet avançar.

**Fonts oficials.** [Programa i terminis UdL](https://estiu.udl.cat/ca/serveis/oficina/agenda/10a-HackEPS/) · [Categories MLH](https://www.mlh.com/events/hackeps) · [Idiomes i models ElevenLabs](https://elevenlabs.io/docs/overview/models/) · [Google AI Studio i quotes](https://ai.google.dev/gemini-api/docs/rate-limits). El PDF «Repte HackEPS 2026. Ajuntament de Lleida», especialment la pàgina 4, és la referència dels mínims de la demo.
