# Altres Ulls

Videojoc narratiu en català i castellà per al repte «Convivència en joc» de HackEPS 2026 (Paeria de Lleida). Explora 11 situacions de convivència a Lleida, amb tres perspectives per situació i 62 escenes en total. Pots escriure una proposta perquè Gemini la interpreti o triar una acció des d’«Ajuda». La decisió que confirmes canvia les reaccions dels personatges i pot tenir conseqüències en escenes posteriors.

[![CI](https://github.com/jcv99/Altres-Ulls/actions/workflows/ci.yml/badge.svg)](https://github.com/jcv99/Altres-Ulls/actions/workflows/ci.yml)

| Document | Contingut |
|---|---|
| [PROJECT.md](PROJECT.md) | Abast MVP, decisions d’arquitectura i alternatives descartades |
| [TASKS.md](TASKS.md) | Pla, rols A/B i estat de cada lliurable |
| [docs/CONTRACTS.md](docs/CONTRACTS.md) | Contracte compartit (API, CSV, efectes) |
| [docs/DEMO.md](docs/DEMO.md) | Guió de 3 min, riscos i reserva local |
| [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | Auditoria WCAG 2.2, comprovacions i criteris pendents |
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

El projecte requereix **Node.js 24.x**. Entorn provat amb Node.js 24.22.0 i npm 12.2.3.

```sh
npm ci
npm run dev
```

Obriu [el joc al port 5173](http://127.0.0.1:5173), trieu una situació i llegiu l’escena. Podeu completar la partida sense clau de Gemini si trieu les accions des d’«Ajuda» i les confirmeu.

En desenvolupament, Vite serveix les actualitzacions en calent al mateix port HTTP que el joc. Podeu establir `PORT` per executar una segona instància de proves.

Versió compilada:

```sh
npm run build
npm start
```

## Tràiler i demostració

- [Veure el tràiler a YouTube](https://youtu.be/RzgE1EQ3PIg)
- [Veure la demostració del joc a YouTube](https://youtu.be/SoeaY1l-8PA)

El tràiler té un projecte Remotion propi dins el repositori. [Guia del tràiler](trailer/README.md).

## Arquitectura modular

```
content/*.csv          →  catàleg validat (situacions, personatges, escenes, accions, memòria, finals)
src/contracts/         →  esquemes compartits client ↔ servidor (Zod)
server/                →  Express: catàleg, /api/interpret (Gemini), límits, àudio estàtic
src/engine/            →  torn, sessió localStorage, selecció de final (TS + prova Bend)
src/ui/ + main.tsx     →  pantalla del jugador: benvinguda, protagonistes, targetes de diàleg amb àudio, entrada lliure, confirmació humana, conseqüències i epíleg
public/art/            →  il·lustracions i retrats (l’àudio es serveix des de content/{escena}/{locale}/)
tests/                 →  API, motor, contingut i fallades d’IA (sense clau real)
```

Gemini interpreta la proposta, el jugador la confirma i el motor n’aplica els efectes. Les partides scriptades o amb proveïdor simulat es distingeixen de les crides en viu. [Decisions d’arquitectura](PROJECT.md#decisions-darquitectura).

## Contingut del joc en CSV

Situacions, personatges, escenes, accions, efectes, fets, memòria i finals són a `content/*.csv` (UTF-8, `,` o `;`). Les files enllacen els elements del catàleg per identificador i el text es publica en català i castellà. [Columnes i regles del catàleg](docs/CONTRACTS.md#contingut-en-csv).

En arrencar, el servidor valida els CSV i s’atura amb fitxer i línia si fallen. Amb `npm run dev`, desar un CSV el recarrega; si és invàlid, es manté la versió anterior. «Nova partida» o recarregar la pàgina agafa el catàleg nou; la partida en curs conserva la versió amb què va començar.

«Nova partida» reinicia; «Reprendre» recupera el progrés al mateix navegador i origen. Si el catàleg ha canviat, el joc ofereix començar de nou. Si el navegador bloqueja l’emmagatzematge, es pot jugar en memòria fins a tancar o recarregar.

## Interpretació amb Gemini

Copieu `.env.example` a `.env`, configureu `GEMINI_API_KEY` i `GEMINI_MODEL`, i reinicieu el servidor. `GET /api/health` mostra la configuració local. Per verificar l’accés al model, feu una interpretació real.

```sh
curl -i http://127.0.0.1:5173/api/interpret \
  -H 'Content-Type: application/json' \
  -d '{"requestId":"demo-1","sceneId":"terrassa","locale":"ca","text":"Podem moure una taula?"}'
```

`matched` proposa una acció i un `reason`; el jugador confirma abans dels efectes. `clarify` demana reformular. Contracte i errors: [docs/CONTRACTS.md](docs/CONTRACTS.md).

Límits per defecte: 10 crides/IP/minut (`INTERPRET_PER_IP_PER_MINUTE`) i 100 per procés (`INTERPRET_SESSION_LIMIT`). `0` bloqueja. Reiniciar el servidor renova els comptadors.

## Accessibilitat

Obriu «Accessibilitat» des de la barra de cada pantalla per ajustar el text, l’espaiat, l’amplada, el moviment i la narració, o per triar entre els temes clar, fosc, sèpia i contrast alt. Els ajustos de presentació s’apliquen també als avisos, diàlegs i confirmacions, i es desen independentment de la partida. «Mode de lectura» mostra els diàlegs complets en una columna. L’historial recull les decisions que heu confirmat.

Podeu jugar tota la partida amb el teclat i el text de l’escena. La reproducció de les gravacions i la narració sintètica comencen quan les demaneu. Les veus sintètiques i el dictat depenen del navegador i de la llengua. El navegador o el servei de veu pot processar dades en línia. Sempre podeu llegir l’escena i escriure la proposta.

A la pantalla de conseqüències, la veu sintètica del navegador pot llegir l’acció confirmada, el fet recordat i les reaccions quan hi ha una veu disponible. Si hi ha un clip en l’idioma actiu, també podeu escoltar l’acció confirmada amb la veu enregistrada del narrador. Els clips en català i castellà es publiquen amb el joc des de `public/narrator/consequences/`. Per generar clips pendents, executeu `node --env-file-if-exists=.env scripts/narrate.ts --consequences` amb `ELEVENLABS_API_KEY` configurada. Si editeu una frase d’una acció existent, afegiu `--action ID --force` per actualitzar-ne els dos clips.

## Proves i CI

```sh
npm run check   # TypeScript
npm test        # node --test (API, motor, catàleg, fallades)
npm run build   # check + Vite
npm run test:a11y  # Playwright i axe, amb interpretació simulada
```

La suite d’accessibilitat engega un servidor separat al port 5178 sense clau de Gemini. Si el port està ocupat, indiqueu-ne un altre amb `PLAYWRIGHT_DEV_PORT`. Si el navegador de proves no està instal·lat, executeu `npx playwright install chromium`. Podeu indicar un executable amb `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. [Recorregut amb teclat i comprovacions manuals](docs/DEMO.md#recorregut-amb-teclat-i-sense-àudio-del-joc).

CI (GitHub Actions): instal·lació amb lockfile, `check`, `test`, `build` i `test:a11y` amb Chromium a cada push i pull request. [Workflow](.github/workflows/ci.yml).

Prova real amb quota (servidor engegat):

```sh
npm run smoke              # una frase
npm run smoke -- --all     # bateria de 12 (objectiu ≥7/8 paràfrasis, 4/4 controls, mediana <3 s)
```

Registre local 28/11: [docs/assaig-gemini.txt](docs/assaig-gemini.txt). Reserva executable i captura davant caiguda de Gemini: [DEMO.md](docs/DEMO.md#reserva-local) · [HANDOFF.md](HANDOFF.md).

Si la ruta respon `503 AI_UNAVAILABLE`, el registre del servidor inclou `providerStatus`. Un `402` indica crèdit AI Studio esgotat: https://ai.studio/projects. Incidències i solucions: [docs/HACKEPS.md](docs/HACKEPS.md#incidències-i-solucions).
