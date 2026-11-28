# Altres Ulls

Entorn provat amb Node.js 24.22.0 i npm 12.2.3. Per començar, instal·leu les dependències i engegueu el servidor de desenvolupament.

```sh
npm ci
npm run dev
```

Obriu http://127.0.0.1:5173. El servidor també exposa `GET /api/health`.

Per provar la versió compilada, executeu `npm run build` i després `npm start`.

## Contingut del joc en CSV

Personatges, escenes, accions, efectes, fets i finals són a `content/*.csv`. Es poden editar amb un full de càlcul (exportar en CSV UTF-8, amb `,` o `;`). Afegir una escena, una acció o un personatge només requereix afegir files; no cal tocar codi. Les columnes i les regles són a [docs/CONTRACTS.md](docs/CONTRACTS.md#contingut-en-csv).

En arrencar, el servidor valida tots els CSV i s'atura amb la llista d'errors (fitxer i línia) si n'hi ha. Amb `npm run dev`, desar un CSV el recarrega al moment; si el canvi és invàlid, es mostren els errors i es manté la versió anterior. La pantalla agafa el contingut nou amb «Nova partida» o recarregant la pàgina. La partida en curs continua amb la versió amb què va començar.

## Interpretació amb Gemini

Per activar la interpretació, copieu `.env.example` a `.env`, ompliu `GEMINI_API_KEY` i `GEMINI_MODEL` amb la clau i el model habilitat al vostre compte, i reinicieu el servidor. `GET /api/health` indica si ambdues variables estan configurades. Sense aquestes variables es pot arrencar la demo i executar totes les proves locals.

Amb el servidor configurat, aquesta petició envia una frase de prova al model i consumeix una crida del compte.

```sh
curl -i http://127.0.0.1:5173/api/interpret \
  -H 'Content-Type: application/json' \
  -d '{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}'
```

Una proposta `matched` inclou l'acció que haurà de confirmar el jugador i un `reason` breu de Gemini. Abans de confirmar, la pantalla mostra què farà el joc, què passarà i la valoració de l'acció amb aquesta explicació. Una resposta `clarify` demana reformular la frase. El contracte de la ruta i els errors estan documentats a [docs/CONTRACTS.md](docs/CONTRACTS.md).

Els valors inicials són 10 crides per IP i minut (`INTERPRET_PER_IP_PER_MINUTE`) i 100 per procés (`INTERPRET_SESSION_LIMIT`). Ajusteu-los a la quota de la demo. Admeten enters no negatius i el valor zero bloqueja les crides. Reiniciar el servidor renova els comptadors.

Executeu `npm test` per provar la ruta i l'adaptador amb respostes simulades. A és el responsable d'integració.

## Prova real i assaig a la xarxa de la seu

Amb el servidor engegat, `npm run smoke` consulta `/api/health` i envia una frase real (una crida). `npm run smoke -- --all` envia les sis frases d'acceptació del contracte i mostra resultat esperat, obtingut i latència. Per a un altre servidor, afegiu `--url http://host:port`. El codi de sortida és 1 si alguna frase falla. Executeu-lo a la xarxa de la seu abans de l'assaig.

Si la ruta respon `503 AI_UNAVAILABLE`, el registre del servidor (`Gemini interpretation`) inclou `providerStatus`. Un `402` vol dir que el projecte d'AI Studio no té crèdit prepagat: cal recarregar-lo a https://ai.studio/projects.
