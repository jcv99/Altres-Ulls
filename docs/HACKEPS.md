# Evidència per als criteris de la hackató

Recomanacions basades en el barem documentat el 2025 (el 2026 a Devpost no publica el detall). No són puntuacions oficials.

| Criteri | Com el demostrem en aquest repositori |
|---|---|
| Commits freqüents i descriptius | Historial de Git amb missatges que expliquen *per què* canvia cada peça (contracte → IA → motor → contingut → UI → prova). |
| README complet | [README.md](../README.md): arrencada, arquitectura, proves, variables, limitacions i enllaços. |
| Tests automatitzats | `npm test` (`node --test`) sobre API, motor, catàleg i fallades d’IA. CI a `.github/workflows/ci.yml`. |
| Arquitectura modular | Capes separades: `content/` (CSV), `src/contracts/`, `src/engine/`, `server/`, `src/ui/`. El model no confirma accions; només ho fa el motor. |
| Integració contínua (CI/CD) | GitHub Actions: `npm ci`, `npm run check`, `npm test`, `npm run build` a cada push/PR. |
| Participació de tots els membres | Rols A (integració) i B (contingut/UI) a [TASKS.md](../TASKS.md). GitHub: `jcv99` i `Md915`. Cada persona fa commits al seu lot. |
| Aprendre tecnologies noves | Gemini structured output, Bend (prova de paritat dels finals), Express 5, catàleg CSV viu. Detall a sota. |
| Documentar errors i solucions | Secció «Incidències» d’aquest fitxer + [docs/assaig-gemini.txt](assaig-gemini.txt) + reserva a [DEMO.md](DEMO.md). |
| Justificar decisions tècniques | Taula a [PROJECT.md](../PROJECT.md#decisions-darquitectura) i contracte a [CONTRACTS.md](CONTRACTS.md). |
| Consultar els mentors | Secció «Mentors» d’aquest fitxer (anotar data, mentor i decisió). |

## Aprenentatge durant la hackató

| Tecnologia / pràctica | Què hem après | On es veu |
|---|---|---|
| Gemini (`@google/genai`) + sortida estructurada | El model classifica frases lliures cap a un catàleg tancat; Zod valida abans d’ensenyar la proposta. | `server/gemini.ts`, `src/contracts/interpret.ts` |
| Confirmació humana | La IA proposa; només `applyDecision` del motor confirma i aplica efectes. | `src/engine/turn.ts`, pantalla |
| Catàleg CSV validat | Contingut editable sense tocar codi; errors amb fitxer i línia a l’arrencada. | `server/content.ts`, `content/*.csv` |
| Bend | Regles de final comprovades amb un mòdul compilat i paritat TypeScript. | `src/engine/ending/`, `tests/engine/ending-bend.test.ts` |
| Resiliència de demo | 429/503/504, captura real i paquet local sense dependre de la xarxa per jugar. | [DEMO.md](DEMO.md#reserva-local), `src/ui/interpretation-failure.ts` |

## Incidències i solucions

| Problema | Evidència | Solució |
|---|---|---|
| Quota / 429 mentre es prova al navegador i amb smoke | Límits per IP i procés; smoke atura i mostra espera | `INTERPRET_PER_IP_PER_MINUTE`, `INTERPRET_SESSION_LIMIT`; separació de proves |
| `503 AI_UNAVAILABLE` / tall de xarxa | Pantalla conserva el text i l’escena | Reintent manual; captura real de `pactar_pas` a DEMO |
| Projecte AI Studio sense crèdit (`402`) | Registre del servidor | Recàrrega a https://ai.studio/projects |
| Resposta ambigua o doble intenció | Bateria 12 frases: 4/4 controls → `clarify` | Prompt + catàleg; el jugador reformula |
| Desament incompatible després de canviar el catàleg | Proves de sessió | Oferta de «Nova partida»; partida en curs conserva la versió inicial |
| Paritat Bend vs TypeScript als finals | Test de paritat | Motor TS a la demo; Bend com a comprovació |

Registre real 28/11: 12/12 frases, paràfrasis 8/8, controls 4/4, mediana 749,73 ms ([assaig-gemini.txt](assaig-gemini.txt)).

## Mentors

Anoteu cada consulta (qui, quan, què vau demanar, què vau decidir). Exemple de format:

| Data | Mentor / canal | Pregunta | Decisió aplicada |
|---|---|---|---|
| _pendent_ | _mentor HackEPS / MLH_ | _…_ | _…_ |

## Arquitectura en una mirada

```
Navegador (React)          Servidor (Express)           Contingut
┌─────────────────┐        ┌──────────────────┐         ┌────────────┐
│ Diàlegs i àudio │  HTTP  │ /api/catalog     │◄────────│ content/*.csv
│ entrada lliure  │───────►│ /api/interpret   │──Gemini─►│ memory.csv  │
│ confirmació     │        │ /api/health      │         │ àudio MP3   │
│ localStorage    │        │ validació Zod    │         └────────────┘
└────────┬────────┘        └──────────────────┘
         │
         ▼
   src/engine (turn, session, ending)
   ← només el motor confirma l’acció
```

Detall de decisions i alternatives: [PROJECT.md](../PROJECT.md#decisions-darquitectura).
