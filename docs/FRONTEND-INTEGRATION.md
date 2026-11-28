# Frontend integration notes

The UI currently targets the shared `POST /api/interpret` contract in `docs/CONTRACTS.md`: `matched` returns one canonical `actionId`, while `clarify` asks the player to rephrase or use the scene's authored actions. The current scaffold only exposes `/api/health`; live interpretation is therefore not connected yet.

The frontend prompt also requests four dynamic proposal cards, each with optional explanatory fields and one “write again” choice. That response does not exist in the shared contract. `src/types/api.ts` defines a separate `FourOptionResponse` shape for future coordination; `src/services/aiService.ts` and the components must not treat that shape as a live response until the backend owner confirms it.

Before connecting the four-card flow, confirm with the backend owner:

- Whether the endpoint will keep `matched` / `clarify` or return `options`.
- Stable option identifiers, which option is the “write again” action, and whether selectable options always map to one of the six canonical action IDs.
- Which explanation fields are optional and whether explanatory text is authored, model generated, or catalog-derived.
- How a confirmed choice reaches the engine and what result/event shape the frontend receives for rendering consequences and the ending.
- Whether the action buttons may be used as the agreed offline/replay route while interpretation is unavailable.

The four-card UI can be previewed after an interpretation error through the clearly labeled development fixture in `src/content/developmentFixtures.ts`. The sample explanations are authored for UI review, not model output.

The current local gameplay branch is a **development fixture** in `src/services/gameService.ts`, based on the documented canonical examples. It exists so the UI can be reviewed without the engine or Gemini. The interface labels that route and does not present fixture content as an AI response. Replace the fixture gateway with the shared engine adapter when its owner exposes the boundary; do not copy engine rules into components.
