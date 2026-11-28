# Traspàs del frontend

B és responsable del guió i de la pantalla. A és l’única persona que integra canvis de contracte. La pantalla de referència permet jugar els dos dies en català. [Torn de referència abans de T15](https://github.com/jcv99/Altres-Ulls/blob/85723feb475ef6c78e9bd18fd875fdfaf7767ff2/src/main.tsx) · [Pantalla actual](src/main.tsx)

## Reproduir un torn

1. Amb Node 24, executeu `npm ci` i `npm run dev`. Obriu `http://127.0.0.1:5173`. Per activar Gemini, configureu al servidor `GEMINI_API_KEY` i `GEMINI_MODEL` segons `.env.example` i reinicieu-lo. Cada enviament al model consumeix quota.
2. Llegiu la terrassa. Les targetes mostren totes les intervencions; cada una té el seu clip i «Escolta l’escena» les reprodueix en ordre. El formulari és obert des del principi. Escriviu «Li demano al cambrer que enretiri una taula per poder passar». La proposta «Demanar al Ferran que mogui una taula per obrir el pas» correspon a `pactar_pas`. La previsualització explica el canvi d’accés i què hi perd en Ferran. Podeu reformular o confirmar.
3. Confirmeu i comproveu els canvis de la Laia (+2), en Ferran (−1) i la Mar (0). «Continuar» obre el concert. La Laia hi arriba sola. Repetiu amb «Nova partida» i acompanyeu-la a fer la volta. Amb la mateixa acció del segon dia, quedar-vos a escoltar, veureu dos accessos i dos títols de final diferents.

## Dades que necessita la pantalla

| Ruta | Ús |
|---|---|
| `GET /api/catalog` | En començar la partida, valideu el JSON amb `catalogSchema` i conserveu-ne la versió fins a la partida nova. `scenes` ordena els dies i les accions disponibles. `characters` identifica els testimonis, `actions` conté textos i efectes, `facts` els records, `memory` les variants i `endings` els finals per prioritat. Els textos localitzats tenen camps `ca` i `es`. |
| `GET /audio/{sceneId}/{locale}/{fitxer}.mp3` | El reproductor resol el guió i els clips locals. Un fragment que canvia pel record del primer dia es presenta per escrit. |
| `POST /api/interpret` | Envieu `{requestId, sceneId, locale, text}` (1–280 caràcters). Valideu el JSON amb `parseInterpretResponse(request, payload, catalog)`. `matched` inclou `actionId` i `reason`. `clarify` demana una reformulació. Un error conserva el torn per reintentar-lo manualment. |
| `GET /api/health` | Indica si el servidor té la configuració de Gemini. Per verificar accés i quota cal una interpretació real. |

## Crides al motor

| Crida | Resultat |
|---|---|
| `newGame(catalog, runId, locale = 'ca')` | Crea `SaveV1` a la primera escena, en fase `decision`. |
| `applyDecision(catalog, save, sceneId, actionId, 'gemini')` | Només en confirmar. Si `ok` és cert, pinta els `effects` i conserva `save` i `event`. En cas de rebuig, `reason` explica el motiu i es conserva la partida. |
| `deriveWorld(catalog, save.decisions)` | Reconstrueix `facts` i `satisfaction`. Passeu els fets confirmats al reproductor del dia següent. |
| `continueAfterConsequences(catalog, save)` | Avança de `consequences` a la propera escena o a `ended`. |
| `selectEnding(catalog, facts)` | Retorna el primer final aplicable segons la prioritat d’`endings.csv`. |

**Acords pendents.** A i B tenen pendent la revisió de la valoració d’autor i del detall de la previsualització (T13). Continua vigent l’entrada lliure durant una caiguda de Gemini (T18). El desament al navegador (T06), els textos dels epílegs (T05) i l’activació del castellà (T08) tenen seguiment propi. [Contracte i taula d’efectes](docs/CONTRACTS.md) · [Tasques i responsables](TASKS.md)
