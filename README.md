# Altres Ulls

Videojoc narratiu per al repte «Convivència en joc» (HackEPS 2026 · Paeria de Lleida): dues situacions a la plaça, tres perspectives, decisions en text lliure interpretades per intel·ligència artificial i conseqüències que tornen l’endemà.

[![CI](https://github.com/jcv99/Altres-Ulls/actions/workflows/ci.yml/badge.svg)](https://github.com/jcv99/Altres-Ulls/actions/workflows/ci.yml)

| Document | Contingut |
|---|---|
| [PROJECT.md](PROJECT.md) | Abast MVP, decisions d’arquitectura i alternatives descartades |
| [TASKS.md](TASKS.md) | Pla, rols A/B i estat de cada lliurable |
| [docs/CONTRACTS.md](docs/CONTRACTS.md) | Contracte compartit (API, CSV, efectes) |
| [docs/DEMO.md](docs/DEMO.md) | Guió de 3 min, riscos i reserva local |
| [docs/HACKEPS.md](docs/HACKEPS.md) | Evidència dels criteris de hackató (tests, CI, aprenentatge, incidències) |
| [Presentació de HackEPS 2026 (PowerPoint, 53 MB)](https://raw.githubusercontent.com/jcv99/Altres-Ulls/f7ed20f283537136b03c9548b4de908ecc27ebd9/Altres%20Ulls%20-%20HackEPS%202026.pptx) | Diapositives del projecte |
| [HANDOFF.md](HANDOFF.md) | Com reproduir un torn a la pantalla |

## Equip

| Rol | Responsabilitat | GitHub |
|---|---|---|
| **A** · integració | Motor, servidor, contracte, proves, CI i tancament de branques | [jcv99](https://github.com/jcv99) |
| **B** · experiència | Guió, CSV, UI del jugador, demo i revisió editorial | [Md915](https://github.com/Md915) |

Només A integra canvis de contracte. B pot editar contingut i pantalla sobre el contracte congelat. Tasques i acceptació: [TASKS.md](TASKS.md).

## Arrencada

Entorn provat: **Node.js 24.22.0** i **npm 12.2.3**.

```sh
npm ci
npm run dev
```

Obriu http://127.0.0.1:5173. El servidor exposa `GET /api/health`. En desenvolupament, Vite serveix les actualitzacions en calent al mateix port HTTP que el joc. Podeu establir `PORT` per executar una segona instància de proves.

Versió compilada:

```sh
npm run build
npm start
```

Scripts: `dev`, `check`, `test`, `build`, `start`, `smoke`.

## Tràiler

El tràiler té un projecte Remotion propi dins el repositori. [Guia del tràiler](trailer/README.md).

## Arquitectura modular

```
content/*.csv          →  catàleg validat (personatges, escenes, accions, memòria, finals)
src/contracts/         →  esquemes compartits client ↔ servidor (Zod)
server/                →  Express: catàleg, /api/interpret (Gemini), límits, àudio estàtic
src/engine/            →  torn, sessió localStorage, selecció de final (TS + prova Bend)
src/ui/ + main.tsx     →  pantalla del jugador: benvinguda, protagonistes, targetes de diàleg amb àudio, entrada lliure, confirmació humana, conseqüències i epíleg
public/art/            →  il·lustracions i retrats (l’àudio es serveix des de content/{escena}/{locale}/)
tests/                 →  API, motor, contingut i fallades d’IA (sense clau real)
```

La IA **interpreta**; el motor **confirma**. Les partides scriptades o amb proveïdor simulat es distingeixen de les crides en viu. Justificació de cada decisió: [PROJECT.md](PROJECT.md#decisions-darquitectura).

## Contingut del joc en CSV

Personatges, escenes, accions, efectes, fets, memòria i finals són a `content/*.csv` (UTF-8, `,` o `;`). Afegir una escena o personatge és afegir files; no cal tocar codi. Columnes: [docs/CONTRACTS.md](docs/CONTRACTS.md#contingut-en-csv).

En arrencar, el servidor valida els CSV i s’atura amb fitxer i línia si fallen. Amb `npm run dev`, desar un CSV el recarrega; si és invàlid, es manté la versió anterior. «Nova partida» o recarregar la pàgina agafa el catàleg nou; la partida en curs conserva la versió amb què va començar.

«Nova partida» reinicia; «Reprendre» recupera el progrés al mateix navegador i origen. Si el catàleg ha canviat, el joc ofereix començar de nou. Si el navegador bloqueja l’emmagatzematge, es pot jugar en memòria fins a tancar o recarregar.

## Interpretació amb Gemini

Copieu `.env.example` a `.env`, ompliu `GEMINI_API_KEY` i `GEMINI_MODEL`, i reinicieu. `GET /api/health` indica si estan configurades. Sense clau es pot jugar la demo local i passar tots els tests.

```sh
curl -i http://127.0.0.1:5173/api/interpret \
  -H 'Content-Type: application/json' \
  -d '{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}'
```

`matched` proposa una acció i un `reason`; el jugador confirma abans dels efectes. `clarify` demana reformular. Contracte i errors: [docs/CONTRACTS.md](docs/CONTRACTS.md).

Límits per defecte: 10 crides/IP/minut (`INTERPRET_PER_IP_PER_MINUTE`) i 100 per procés (`INTERPRET_SESSION_LIMIT`). `0` bloqueja. Reiniciar el servidor renova els comptadors.

## Accessibilitat

Obriu «Accessibilitat» des de la barra de cada pantalla per ajustar el text, l’espaiat, l’amplada, el tema, el moviment i la narració. «Mode de lectura» mostra els diàlegs complets en una columna. Els ajustos se separen de la partida desada. L’historial recull les decisions que heu confirmat.

Podeu jugar tota la partida amb el teclat i el text de l’escena. La reproducció de les gravacions i la narració sintètica comencen quan les demaneu. Les veus sintètiques i el dictat depenen del navegador i de la llengua. El navegador o el servei de veu pot processar dades en línia. Sempre podeu llegir l’escena i escriure la proposta.

A la pantalla de conseqüències es pot escoltar la frase de l’acció confirmada amb la mateixa veu enregistrada que narra les escenes si el clip està disponible en l’idioma actiu. Per a les accions sense clip, es pot fer servir la veu sintètica del navegador quan està disponible. Els clips en català i castellà es publiquen amb el joc des de `public/narrator/consequences/`. Per generar clips pendents, executeu `node --env-file-if-exists=.env scripts/narrate.ts --consequences` amb la clau d’ElevenLabs configurada. Si editeu una frase d’una acció existent, afegiu `--action ID --force` per actualitzar-ne els dos clips.

## Proves i CI

```sh
npm run check   # TypeScript
npm test        # node --test (API, motor, catàleg, fallades)
npm run build   # check + Vite
npm run test:a11y  # Playwright i axe, amb interpretació simulada
```

La suite d’accessibilitat engega un servidor separat sense clau de Gemini. Si el navegador de proves no està instal·lat, executeu `npx playwright install chromium`. Podeu indicar un executable amb `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Consulteu el recorregut amb teclat i les comprovacions manuals a [docs/DEMO.md](docs/DEMO.md#recorregut-amb-teclat-i-sense-àudio-del-joc).

CI (GitHub Actions): instal·lació amb lockfile, `check`, `test`, `build` i `test:a11y` amb Chromium a cada push i pull request. [Workflow](.github/workflows/ci.yml).

Prova real amb quota (servidor engegat):

```sh
npm run smoke              # una frase
npm run smoke -- --all     # bateria de 12 (objectiu ≥7/8 paràfrasis, 4/4 controls, mediana <3 s)
```

Registre local 28/11: [docs/assaig-gemini.txt](docs/assaig-gemini.txt). Reserva executable i captura davant caiguda de Gemini: [DEMO.md](docs/DEMO.md#reserva-local) · [HANDOFF.md](HANDOFF.md).

Si la ruta respon `503 AI_UNAVAILABLE`, el registre del servidor inclou `providerStatus`. Un `402` indica crèdit AI Studio esgotat: https://ai.studio/projects. Incidències i solucions: [docs/HACKEPS.md](docs/HACKEPS.md#incidències-i-solucions).
