# Altres Ulls

Entorn provat amb Node.js 24.22.0 i npm 12.2.3. Per començar, instal·leu les dependències i engegueu el servidor de desenvolupament.

```sh
npm ci
npm run dev
```

Obriu http://127.0.0.1:5173. El servidor també exposa `GET /api/health`.

Per provar la versió compilada, executeu `npm run build` i després `npm start`.

## Interpretació amb Gemini

Per activar la interpretació, copieu `.env.example` a `.env`, ompliu `GEMINI_API_KEY` i `GEMINI_MODEL` amb la clau i el model habilitat al vostre compte, i reinicieu el servidor. `GET /api/health` indica si ambdues variables estan configurades. Sense aquestes variables es pot arrencar la demo i executar totes les proves locals.

Amb el servidor configurat, aquesta petició envia una frase de prova al model i consumeix una crida del compte.

```sh
curl -i http://127.0.0.1:5173/api/interpret \
  -H 'Content-Type: application/json' \
  -d '{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}'
```

Una proposta `matched` inclou l'acció que haurà de confirmar el jugador. Una resposta `clarify` demana reformular la frase. El contracte de la ruta i els errors estan documentats a [docs/CONTRACTS.md](docs/CONTRACTS.md).

Els valors inicials són 10 crides per IP i minut (`INTERPRET_PER_IP_PER_MINUTE`) i 100 per procés (`INTERPRET_SESSION_LIMIT`). Ajusteu-los a la quota de la demo. Admeten enters no negatius i el valor zero bloqueja les crides. Reiniciar el servidor renova els comptadors.

Executeu `npm test` per provar la ruta i l'adaptador amb respostes simulades. La validació amb el compte de Gemini i la connexió amb la pantalla de joc queden pendents. A és el responsable d'integració.
