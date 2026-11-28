# Frontend integration notes

The player screen from the `andres` branch (welcome, cast, full-screen square, dialogue cards, consequences and epilogue) now runs on the shared catalog, engine and interpretation route. There are no local gameplay fixtures left.

| Concern | Source |
|---|---|
| Scenes, scripts, actions, effects, facts, day-two memory, endings | `GET /api/catalog` (`content/*.csv`), validated with `catalogSchema` |
| Dialogue cards and clips | `buildSceneBeats` in `src/content/scene-audio.ts`; clips served from `content/{scene}/{locale}/` at `/audio/...` |
| Free-text interpretation | `POST /api/interpret`, validated with `parseInterpretResponse`; HTTP failures mapped by `src/ui/interpretation-failure.ts` |
| Confirming a decision, consequences, ending | `applyDecision`, `deriveWorld`, `continueAfterConsequences`, `selectEnding` in `src/engine/turn.ts` |
| Save and resume | `readSession` / `writeSession` in `src/engine/session.ts` |
| Portraits, roles, colours, scene backdrops | `src/ui/presentation.ts` (presentation only, no game rules) |

Decisions are free text only (PROJECT.md, T18): the preset action grid and the four-option preview were removed. If the team later agrees on a four-option response, the `AiOptionsPanel` component and its types are still on the `andres` branch.

Open points for B: per-character lines in the epilogues (T05), review of the provisional Spanish epilogue texts (T08), and moving the cast presentation copy into the catalog if it needs translating.
