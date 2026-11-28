# Demostració, riscos i premis

## Guió de tres minuts

| Temps | Què feu davant del jurat | Què ha de quedar demostrat |
|---|---|---|
| 0.00–0.35 | Obriu la plaça i escolteu tres rèpliques curtes. «Jo hi vull arribar sola», diu Laia. Ferran necessita espai per servir i Mar busca un lloc per al públic. | Tres interessos concrets en un espai compartit de Lleida. |
| 0.35–1.20 | Convideu algú a proposar amb les seves paraules com parlaria amb Ferran. Envieu la frase en directe, ensenyeu l'acció interpretada i confirmeu-la si reflecteix la proposta. | La IA té una funció visible. Una formulació nova té conseqüències al joc. Si la proposta queda fora de les sis accions del catàleg, el joc demana aclariment. |
| 1.20–2.10 | Mostreu la taula retirada, la reacció de Ferran i la de Laia. L'endemà torna a aparèixer Laia. Trieu quedar-vos a escoltar el concert. | Dos dies, un record concret i conseqüències diferents sense una puntuació moral total. |
| 2.10–3.00 | Reinicieu, acompanyeu Laia pel camí alternatiu i torneu a escoltar el concert. Avui us reconeix, però continua trobant el pas estret. | Amb la mateixa decisió final i un primer dia diferent, canvien l'accés, la reacció i el desenllaç. |

Si el jurat proposa una altra acció vàlida, seguiu la branca corresponent i feu servir la repetició per mostrar la diferència. Prepareu una segona pestanya independent en un perfil de navegador separat per saltar al concert en una partida ja jugada si el temps de presentació és curt. Indiqueu que és una partida preparada.

## Proves i desplegament

| Risc | Prova d'acceptació durant el desenvolupament | Resposta si falla |
|---|---|---|
| Branques incoherents | Vitest recorre les 3 × 3 combinacions. Verificar epíleg i fets, aplicar efectes només una vegada i comparar els dos recorreguts del guió. | Corregir la taula o transició abans de polir la pantalla. |
| Classificació equivocada o una resposta invàlida | 12 frases redactades per l'altra persona: dues paràfrasis per escena en cada llengua (8), una negació, una doble intenció, una acció inviable i una fora de tema. Registrar resultat esperat, obtingut i latència. Les 4 de control han de donar l'acció o aclariment previst. Objectiu mínim de 7/8 en paràfrasis i 4/4 en controls. | Ajustar les descripcions de les accions o provar un Flash disponible més capaç amb el mateix esquema. Confirmació humana sempre. Provar un ID d'una altra escena i camps addicionals amb proveïdor simulat. |
| Clau, quota, connexió o latència | Fer una crida real a l'inici i abans de l'assaig. Provar 429, bloqueig del proveïdor, resposta malformada i timeout amb una simulació identificada. El torn queda obert i es pot reformular en cada cas. | Canviar de xarxa o provar un altre model autoritzat amb quota. Reservar una captura o enregistrament d'una crida reeixida amb el resultat real. Mostrar també la partida local executable i distingir explícitament l'evidència enregistrada de la inferència en directe. |
| Pèrdua de progrés o duplicat | Refrescar abans i després de confirmar, fer doble clic, reiniciar durant una crida, carregar un desament incompatible i bloquejar localStorage. | Conservar el torn davant d'un error, tornar a oferir les opcions i continuar en memòria si cal. |
| Text massa petit, confusió o estereotips | Prova a 360 px i a projector; completar amb teclat i àudio desactivat. Una persona aliena explica qui guanya espai, qui cedeix una taula i què canvia demà. Revisar que tots tres personatges també expressin desitjos i puguin decidir. | Escurçar testimonis, augmentar contrast, donar més temps de lectura, substituir comptadors poc clars per una observació concreta. |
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
