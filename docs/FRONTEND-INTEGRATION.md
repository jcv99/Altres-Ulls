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

Decisions start as free text (PROJECT.md, T18/T22). After three consecutive `clarify` responses the next request uses lenient interpretation; after the fourth, the screen also offers the currently available scene actions as a neutral preset list. Selecting one opens the normal confirmation card without a verdict or Gemini reason and records a confirmed decision with `origin: preset`.

Open points for B are the per-character lines in the epilogues (T05) and the review of the provisional Spanish epilogue texts (T08). Cast presentation and fixed interface strings have CA/ES resources in the client.

## Accessibility implementation notes

- Browser accessibility tests receive the real local catalog and a controlled `/api/interpret` transport. They return deterministic matched, clarify and failure responses, must never call Gemini, and must be able to reach every game phase with keyboard and pointer input.
- The accessibility provider stores validated version-1 preferences under `altres-ulls.accessibility.v1` and applies them to the document root. Reader mode uses the same React game instance and leaves drafts and in-flight interpretations intact. Game saves and decisions use the existing engine path.
- Native dialogs receive an opening control, labelled content and an optional initial-focus target. `showModal()` provides inertness and Escape; closing restores focus to the opener.
- Narration receives the currently resolved beats, locale, rate and voice. Recorded pause/resume retains clip position. When a memory variant differs from its recording, the dialogue shows the current story and separately labels the recorded transcript. Synthetic narration reads the current story and only starts from a player action. Opening accessibility settings pauses playback until the player explicitly resumes. Browser speech support, language packs and online processing vary by browser and device.
- Story history receives the active catalog, locale and confirmed decision events. It derives each entry’s effects from the decisions in order and displays the localized scene, action, observation, satisfaction changes and any new fact.
- Replacing a game asks for confirmation while a resumable game is active. Cancelling keeps the save and any draft in the current view. A new game replaces the save after its catalog loads successfully.
