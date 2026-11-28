# Pla de treball · 28–29 de novembre, hora de Lleida

**A** és la persona responsable d'integració. **B** és la persona responsable de l'experiència i del contingut. Són rols que us podeu repartir segons la vostra experiència. T0 és el moment que inicieu el treball tècnic. Les hores relatives són estimacions. A les 08.00 de diumenge es congelen les funcionalitats encara que hàgiu començat tard.

| ID | Moment / prioritat | Responsable | Dependències | Resultat que permet tancar la tasca | Estat |
|---|---|---|---|---|---|
| T01 | T0–30 min, màxim 45 / P0 | A, revisió de B | Cap | Sis accions, matriu de conseqüències, contracte i dos exemples acordats. Versions i pressupost d'API comprovables. | Pendent |
| T02 | Fins a T+90 min / P0 | A | T01 | Projecte arrencable, servidor local, contracte importable i primera frase enviada realment a Gemini. Anotar model, temps i resultat. | Base local creada. Contracte importable i prova amb Gemini pendents. |
| T03 | Fins a T+90 min / P0 | B | T01 | Escena de terrassa amb tres testimonis, tres botons i entrada lliure; exemple de resposta local per provar la pantalla. | Frontend fet a la branca andres; accions de mostra etiquetades com a fixture local. Connexió real pendent del motor/API. |
| T04 | T+1.5–3 h / P0 | A | T02, T03 | Juntament amb B, completar al navegador un torn real de text lliure fins a la reacció. Mateix resultat amb el botó equivalent. | Pendent |
| T05 | T+1.5–4 h / P0 | B | T03 | Segona escena i epílegs escrits, dos fons o variants i tres retrats llegibles. Fer una primera revisió de llenguatge i agència dels personatges. | Relats CA/ES del CSV, audio local i UI de pantalla completa incorporats; falta revisió de llenguatge per l’equip. |
| T06 | T+3–5 h / P0 | A | T04; T05 per integrar | Reproducció d'esdeveniments, branques i represa. Nou joc, doble clic i resposta tardana no dupliquen efectes. | Pendent |
| T07 | T+5–6 h / P0 | B | T05, T06 | Primera demo completa en català. A verifica els cinc criteris del jurat i construeix el paquet local. | Pendent |
| T08 | Després de T07 / P1 | B | T07 | Castellà revisat, mòbil i teclat provats, àudio o variant il·lustrada només si aporten comprensió. | Pendent |
| T09 | Després de T07 / P0 | A | T07 | Inici des d'un clon net, límit i timeout d'API, proves de fallada, assaig en xarxa de la seu. URL pública opcional. | Pendent |
| T10 | Fins a ds. 22.00 si s'hi arriba / P1 | B | T07 | Una persona externa juga sense instruccions i explica una conseqüència per perfil. Corregir la confusió observada. | Pendent |
| T11 | Nit fins a dg. 08.00 / P0 | A | T07 | Alternar descans, integrar només canvis provats, congelar versió candidata i conservar còpia local. B deixa guió i materials a punt. | Pendent |
| T12 | Dg. 08.00–11.00 / P0 | B per demo, A per validació tècnica | T07, T09 | 08–09 proves finals, 09–10 correccions bloquejants i comprovació de lliurament, 10–11 dos assajos i lliurament amb marge. Presentacions a les 11.30. | Pendent |

**Camí crític.** Acord del contracte → servidor i primera escena en paral·lel → un torn complet amb IA real → segona situació i memòria → partida completa → assaig i lliurament. Un problema amb les veus, l'art definitiu o el desplegament públic no atura aquesta seqüència.

**Si aneu tard.** Si a T+3 h no hi ha un torn complet, B fa servir retrats provisionals i A treballa exclusivament en la integració. Si a T+6 h falta la segona situació, atureu castellà, veu i serveis secundaris. Escriviu la segona situació amb les mateixes peces visuals i conserveu les seves regles pròpies. Si queden menys de sis hores, reserveu igualment les tres finals i concentreu el temps de construcció en les dues situacions i la prova d'IA real.

**Agents de programació.** A assigna motor/proves i adaptador Gemini a dues branques o worktrees amb directoris diferents. B assigna catàleg bilingüe i interfície a dos agents sobre el contracte congelat. Amb quota limitada, un sol agent per persona. A fa l'única edició del manifest i de l'esquema compartit. B coordina contingut i UI abans de passar el lot a A. Només A integra les branques verificades.

Cada encàrrec inclou els fitxers que pot modificar, una entrada i una sortida d'exemple, un criteri d'acceptació i la comprovació mínima. Astra o un altre model potent pot revisar una vegada el contracte i investigar un bloqueig que travessi components. Codex, Kimi, MiniMax o Cursor poden executar lots aïllats segons quota i disponibilitat. Passat un quart d'hora sense avançar, deixar evidència breu i passar el problema al propietari. Registrar només comprovacions fetes, defectes pendents i pròxim pas.
