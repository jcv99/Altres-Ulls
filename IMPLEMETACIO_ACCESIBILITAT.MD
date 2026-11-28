Accessibility implementation plan for Altres Ulls

   I’m interpreting “as little frontend-agnostic as possible” as: make the plan specific to this React/Vite frontend, its components, styles, game state, and user flows.

   The target should be WCAG 2.2 AA as the baseline, plus reader mode, narration, cognitive supports, and personalization beyond AA. Automated tools alone cannot establish accessibility, so the plan includes manual keyboard and
   screen-reader verification.

   No code has been changed yet.

   1. Current starting point

   The frontend is concentrated in:

   • src/main.tsx: welcome, characters, situation selection, story, confirmation, consequences, ending, audio, and dictation.
   • src/styles.css: all visual presentation, responsive layouts, focus, and reduced-motion rules.
   • src/ui/dictation.ts: browser speech recognition.
   • src/ui/presentation.ts: portraits, artwork, and currently Catalan-only cast copy.
   • src/engine/session.ts: versioned game persistence.
   • src/content/scene-audio.ts: resolved dialogue and recorded audio.
   • src/provisional-text.ts: fixed UI text, currently not fully localized.

   Useful foundations already exist:

   • Native buttons and form controls are widely used.
   • The proposal has a programmatic label.
   • Toggle states often use aria-pressed or aria-expanded.
   • Decorative images frequently have empty alternative text.
   • Dialogue is available as text and does not require audio.
   • Dictation leaves text editable before submission.
   • A reduced-motion media query exists.
   • A general :focus-visible style exists.
   • Game progress has careful save/resume behavior.

   Important problems to address:

   1. Semantic structure
       • Character cards are large buttons containing headings, paragraphs, details, and blockquotes (src/main.tsx:214).
       • Dialogue text itself is wrapped in a button (src/main.tsx:653), causing story content to be announced as a control.
       • There is no skip link or consistent route-level focus management.
       • index.html always declares lang="ca", even when the game is in Spanish.

   2. Dialogs and transitions
       • The character dialog does not provide reliable initial focus, Escape handling, focus containment, background inertness, or trigger-focus restoration (src/main.tsx:250).
       • Welcome → situations → game → consequences → ending transitions do not deliberately move focus or announce the new view.
       • The entire confirmation area is a live region, which risks excessively verbose announcements.

   3. Forms and status messages
       • The textarea loses its visible outline because the later .story-response textarea { outline:none } rule overrides the general focus rule.
       • The textarea becomes disabled while submitting, potentially disrupting focus.
       • The retry countdown uses role="status" while changing every second, risking continuous screen-reader announcements.
       • Some error messages expose internal values such as HTTP status codes instead of prioritizing a useful recovery instruction.

   4. Typography and contrast
       • Numerous labels are only 7–10px.
       • Static contrast spot checks found:
           • #77796f on the paper background: 4.05:1, below 4.5:1 for normal text.
           • Proposal placeholder: 3.12:1.
           • Dialogue control label: 3.67:1.
           • Privacy text: 3.16:1.
       • Text over artwork cannot reliably guarantee contrast without a sufficiently opaque surface.

   5. Reflow and motor access
       • The story uses fixed viewport heights, nested scrolling, and a horizontally scrolling dialogue rail.
       • Expanded dialogue receives another inner scroll area.
       • Several controls are approximately 25–29px, below the recommended 44×44px target.
       • Text truncation and fixed-height artwork/layout regions need testing at high zoom and with increased text spacing.

   6. Personalization and narration
       • There is no accessibility preferences model or reader mode.
       • Recorded audio exists, but there is no browser text-to-speech fallback.
       • The control labelled as pausing audio currently stops playback and restarting resets the clip.
       • There is no dedicated browser accessibility test setup in package.json.

   ────────────────────────────────────────────────────────────────────────────────

   2. Non-negotiable design constraints

   The implementation must preserve the existing product and game rules:

   • Decisions remain free text only. Do not introduce preset action buttons as an accessibility shortcut.
   • Only applyDecision may commit a decision.
   • Reader mode, narration, themes, and spacing changes must never advance or reset the story.
   • Accessibility settings must not call Gemini or consume API quota.
   • Accessibility preferences must remain separate from SaveV1; changing accessibility settings must not invalidate a saved game or alter its content version.
   • Existing saved games must remain readable without migration.
   • Catalan and Spanish must receive equivalent controls, messages, help, and narration behavior.
   • Text transcripts remain available whenever audio exists.
   • No setting may remove the only way to perceive essential information.
   • No automatic narration, audio, or animation on page load.
   • Browser accessibility features must progressively degrade to the existing fully usable text interface.
   • Avoid new runtime dependencies. Native HTML, CSS, React, Zod, Web Speech APIs, and browser media APIs are sufficient.

   ────────────────────────────────────────────────────────────────────────────────

   3. Target user experience

   Add a consistently placed “Accessibilitat / Accesibilidad” button to:

   • The normal top bar.
   • The story HUD.
   • Consequences and ending screens.

   Also expose a separate reader-mode toggle for quick access. Both must have visible text where space permits and accessible names in compact layouts.

   The accessibility settings dialog should contain these groups:

   1. Reading
       • Reader mode.
       • Text size.
       • Font.
       • Line, letter, word, and paragraph spacing.
       • Content width.
       • Reading guide.

   2. Appearance
       • System, light, dark, sepia, and high-contrast themes.
       • Reduced visual effects and transparency.
       • Hide decorative images.

   3. Motion
       • Follow system preference.
       • Reduce all nonessential motion.
       • Disable typewriter-like presentation if introduced later.

   4. Listening and speaking
       • Recorded audio or browser text-to-speech where available.
       • Playback/narration speed.
       • Voice selection when supported.
       • Current-paragraph highlighting.
       • Dictation help and availability.

   5. Support
       • How to play with keyboard.
       • How free-text decisions and confirmation work.
       • Story history.
       • Restore accessibility defaults.

   Preferences apply immediately without closing the dialog. Opening settings should pause narration/audio so it does not compete with interaction; it should not resume automatically.

   Avoid custom single-key shortcuts by default because they can interfere with speech input and assistive technology.

   ────────────────────────────────────────────────────────────────────────────────

   4. Technical architecture

   Preference model

   Add a standalone, Node-testable module such as src/ui/accessibility/preferences.ts.

   A suitable versioned model is:

   ```ts
     type AccessibilityPreferencesV1 = {
       schemaVersion: 1;
       readerMode: boolean;
       textScale: 100 | 112 | 125 | 150 | 175 | 200;
       font: 'default' | 'sans' | 'serif';
       lineSpacing: 'normal' | 'relaxed' | 'large';
       letterSpacing: 'normal' | 'wide' | 'wider';
       wordSpacing: 'normal' | 'wide';
       paragraphSpacing: 'normal' | 'large';
       contentWidth: 'normal' | 'narrow' | 'wide';
       theme: 'system' | 'light' | 'dark' | 'sepia' | 'high-contrast';
       motion: 'system' | 'reduced';
       decorativeImages: 'shown' | 'hidden';
       reducedTransparency: boolean;
       readingGuide: 'off' | 'paragraph';
       narrationRate: 0.75 | 1 | 1.25 | 1.5 | 2;
       narrationVoiceURI: string | null;
       narrationHighlight: boolean;
     };
   ```

   Behavior:

   • Validate stored data with the existing Zod dependency.
   • Store under a separate key such as altres-ulls.accessibility.v1.
   • Fall back to safe defaults for invalid or unavailable storage.
   • Keep preferences in memory when storage is blocked.
   • Do not mark the game save as unavailable merely because preference storage failed.
   • Never store proposal text, dictated text, transcripts, or model responses in this record.
   • Listen to system color-scheme and reduced-motion changes while the corresponding setting remains system.
   • Treat forced-colors mode as an operating-system presentation that should take precedence over decorative theme choices.

   React integration

   Add a small provider/hook in src/ui/accessibility/AccessibilityProvider.tsx:

   • Load preferences before the first application render where practical.
   • Provide preferences and update/reset functions.
   • Apply resolved preferences through data attributes and CSS custom properties on the root element.
   • Update document.documentElement.lang.
   • Update document.title for the current screen or scene.
   • Do not key or remount Game when preferences change.

   Suggested focused additions:

   • src/ui/accessibility/AccessibilitySettings.tsx: native settings form in a dialog.
   • src/ui/accessibility/AccessibleDialog.tsx: shared native <dialog> wrapper.
   • src/ui/accessibility/announcer.ts: concise polite/assertive announcement helpers.
   • src/ui/narration.ts: recorded-audio and speech-synthesis behavior.
   • src/ui/i18n.ts: typed CA/ES interface strings.
   • src/accessibility.css: tokens, themes, reader layout, and accessibility overrides.

   Only extract the relevant portions of src/main.tsx; avoid a general frontend rewrite.

   Styling strategy

   Use root attributes such as:

   ```text
     data-reader="true"
     data-theme="high-contrast"
     data-font="sans"
     data-motion="reduced"
   ```

   Use CSS variables for typography, surfaces, text, borders, focus, and spacing.

   Do not implement text enlargement by scaling the entire application with CSS transform. Text must enlarge while the layout reflows naturally.

   ────────────────────────────────────────────────────────────────────────────────

   5. Implementation phases

   Phase 0 — Establish a reproducible accessibility baseline

   Before visual changes:

   • Add browser accessibility testing with @playwright/test and @axe-core/playwright as development dependencies, keeping the lockfile synchronized.
   • Add a test:a11y script rather than mixing browser tests into the current Node test runner.
   • Use the real local catalog and intercept /api/interpret with deterministic responses. Accessibility tests must not consume Gemini quota.
   • Capture baseline browser scenarios:
       • Welcome.
       • Characters, collapsed and expanded.
       • Situation selection.
       • Story decision.
       • Pending interpretation.
       • Matched proposal.
       • Clarification and failure.
       • Consequences.
       • Ending.
       • Character dialog.
   • Record existing keyboard, contrast, reflow, and announcement defects.

   Exit condition: the browser harness can reach every screen without real model calls and report accessibility violations reliably.

   Phase 1 — Semantic HTML, focus, localization, and announcements

   This is the highest-priority phase.

   Navigation and page structure

   • Add a first-focusable skip link targeting the active <main>.
   • Give each main region a stable ID.
   • Ensure each screen has one clear h1 and logical heading levels beneath it.
   • Move focus to the new screen’s h1 with tabIndex={-1} after:
       • Entering situation selection.
       • Starting or resuming a game.
       • Reaching consequences.
       • Continuing to another scene.
       • Reaching the ending.
   • Do not focus headings when only changing font, theme, spacing, or reader mode.
   • Give artwork and landmarks labels only when they add useful structure.

   Character and situation cards

   Replace the current all-encompassing character button with:

   • An <article>.
   • A heading.
   • Descriptive paragraphs outside the button.
   • A dedicated expand/collapse button using aria-expanded and aria-controls.
   • A separate details region with a stable ID.

   Situation cards should similarly expose their title, description, duration, and cast as content rather than flattening everything into one large control. The action remains a normal button that starts the selected situation.

   Dialogue

   For each beat:

   • Keep speaker, role, and paragraphs in an <article>.
   • Render paragraphs as actual paragraphs rather than newline-joined text inside a button.
   • Use a sibling expand/collapse button with aria-expanded and aria-controls.
   • Remove the inner scroll area from expanded dialogue.
   • Ensure the accessible text matches what is visually available.
   • Give each audio control a speaker-specific name and state.

   Dialogs

   Build the character and settings dialogs on native <dialog>:

   • Connect aria-labelledby and optionally aria-describedby.
   • Show with showModal() so the background becomes inert.
   • Set useful initial focus.
   • Support Escape through the native cancel flow.
   • Contain Tab navigation.
   • Restore focus to the opening control.
   • Provide a visible close button.
   • Never make backdrop clicking the only dismissal method.
   • Ensure small-screen dialogs remain scrollable without trapping the page behind them.

   Dynamic messages

   Use persistent, dedicated live-region nodes:

   • Polite: interpretation started, proposal ready, scene changed, preferences reset.
   • Assertive: actionable submission or storage errors.
   • Do not mark the whole proposal confirmation area as live.
   • After a matched interpretation, announce a short message and focus its heading for review.
   • “Escriure una altra cosa” returns focus to the textarea.
   • Do not announce the character counter on every keystroke.
   • Keep the visible retry countdown out of live regions; announce once when retry becomes available.
   • Mark busy regions with aria-busy.
   • Hide decorative spinners from assistive technology.
   • Use readOnly rather than disabling the focused textarea during interpretation where feasible.
   • Associate errors with the textarea using stable descriptive IDs and aria-invalid.

   Localization

   • Move fixed interface copy into a typed CA/ES resource module.
   • Localize verdictLabels; it is currently Catalan-only.
   • Localize cast presentation copy in src/ui/presentation.ts, or move it into content only if the team intentionally changes that boundary.
   • Update the document language and title when locale or screen changes.
   • Localize all new settings, help, errors, audio states, and accessibility announcements.

   Exit condition: the entire game can be completed with keyboard only, every screen has a sensible focus starting point, and no story text is exposed as an actionable control.

   Phase 2 — Visual accessibility, reflow, motion, and input targets

   In src/styles.css and the new accessibility stylesheet:

   • Convert meaningful text sizes from fixed pixels to rem-based tokens.
   • Establish readable defaults:
       • Approximately 1rem or larger for body text.
       • Avoid 7–10px essential labels.
       • Maintain comfortable line height.
   • Ensure browser default-font settings and zoom are respected.
   • Meet at least:
       • 4.5:1 for normal text.
       • 3:1 for large text.
       • 3:1 for focus indicators and essential control boundaries.
   • Put text over artwork on opaque or predictably contrasted surfaces.
   • Create explicit light, dark, sepia, and high-contrast tokens.
   • Add @media (forced-colors: active) rules using system colors.
   • Preserve borders and state indicators in forced-colors mode.
   • Never rely on olive/clay/blue alone to distinguish characters or outcomes.
   • Add textual meaning to satisfaction changes, such as “increases”, “decreases”, or “no change”; retain numeric values.
   • Give progress information textual form, such as “Moment 1 of 2”, rather than relying on the decorative line.

   Layout changes:

   • Remove the story’s nested page/dock/dialogue scrolling where possible.
   • Let the document own vertical scrolling.
   • Replace the horizontal dialogue rail with a responsive grid or vertical list.
   • Remove maximum-height restrictions on expanded story text.
   • Allow speaker names, roles, buttons, and status messages to wrap.
   • Prevent fixed-height art from constraining enlarged text.
   • Add scroll-margin where sticky UI could obscure focused elements.
   • Support portrait and landscape without requiring a particular orientation.

   Input changes:

   • Aim for 44×44px targets for language, audio, microphone, clear, close, and text-only buttons.
   • Preserve at least the WCAG 2.2 minimum target requirements in exceptional dense layouts.
   • Do not require hover, dragging, multipoint gestures, or precise pointer movement.
   • Restore a strong visible focus indicator for the story textarea and every native settings control.

   Motion changes:

   • Keep prefers-reduced-motion, but explicitly remove nonessential animation rather than relying only on near-zero durations.
   • Disable smooth scrolling, hover translation, microphone pulsing, spinner animation where a static busy indicator suffices, and future typewriter effects in reduced mode.
   • Do not autoplay narration when scenes change.

   Exit condition: no horizontal page scrolling or clipped content at 320 CSS px, at 200% text zoom, at 400% browser zoom/reflow, and under the WCAG text-spacing override values.

   Phase 3 — Persistent accessibility settings

   Implement the provider, storage, and settings dialog.

   Requirements:

   • Native fieldset, legend, label, select, radio, and checkbox controls.
   • Every setting has a visible label and current value.
   • Immediate preview without losing focus or scroll position.
   • Reset affects preferences only, never the game.
   • Storage failure produces a concise nonblocking message.
   • Preferences survive reload, resume, language change, and New Game.
   • Changing preferences never aborts an interpretation or commits an action.
   • Controls remain usable while the model is processing.
   • Dialog layout works at 360px and 400% zoom.
   • No external font downloads; use existing and system font stacks.
   • Describe font choices neutrally. Do not claim a particular font universally “fixes dyslexia”.

   Exit condition: every preference round-trips safely, invalid stored data cannot break startup, and storage denial leaves all settings usable for the current tab.

   Phase 4 — Reader mode

   Reader mode should be an alternate layout of the same rendered state, not a separate route or duplicated game.

   In story scenes:

   • Use a solid reading surface.
   • Remove decorative backdrop, shade, ornamental symbols, and unnecessary artwork.
   • Keep the scene title, location, day, memory, situation, all dialogue, proposal controls, and privacy information.
   • Display all dialogue vertically and fully expanded.
   • Remove line clamping and inner text scrolling.
   • Limit measure to a comfortable default while retaining a user width setting.
   • Increase paragraph separation.
   • Keep audio, text-to-speech, and dictation controls adjacent to their content.
   • Preserve the current proposal and pending interpretation.
   • Keep accessibility settings and New Game available.

   On other screens:

   • Welcome becomes a straightforward reading and start page.
   • Character details become simple stacked articles.
   • Consequences and endings use a single readable column.
   • Story history and help use the same typography settings.

   Reading guide:

   • Highlight one paragraph at a time without covering surrounding text.
   • Support pointer and keyboard selection.
   • Do not use a mouse-following ruler as the only mechanism.
   • Avoid automatic scrolling unless the user explicitly enables it later.
   • Keep the guide optional and independent of screen-reader operation.

   Exit condition: toggling reader mode before, during, and after a proposal preserves text, focus as far as practical, game state, and confirmation behavior.

   Phase 5 — Recorded audio, text-to-speech, and dictation

   First correct recorded audio behavior:

   • Distinguish Play, Pause, Resume, Stop, and Replay accurately.
   • Pausing must not reset the clip to zero.
   • Expose current clip and playing state programmatically.
   • Allow speed adjustment.
   • Keep the matching transcript visible.
   • Stop safely on scene, locale, run, or unmount changes.
   • Handle rejected play() promises without losing state or producing an unhandled rejection.
   • Do not communicate meaningful events through sound alone.

   Add browser text-to-speech through speechSynthesis:

   • Read the currently resolved scene text, including memory variants.
   • Support current-beat and whole-scene narration.
   • Provide play, pause, resume, stop, speed, and available matching voices.
   • Cancel narration on language, scene, run, or content changes.
   • Handle missing Catalan or Spanish voices with a clear message while leaving text and recorded audio available.
   • Label synthetic narration distinctly from recorded voice audio.
   • Do not claim that browser voices are always processed locally; behavior depends on the browser and selected voice.
   • Start only from a user action.

   Highlighting:

   • Prefer paragraph- or beat-level highlighting, which can be tracked reliably.
   • Do not promise word-level highlighting where browser boundary events are inconsistent.
   • Never auto-scroll in a way that moves keyboard focus or disrupts reading.

   Dictation improvements:

   • Announce listening started and stopped once.
   • Keep the editable text fallback visible.
   • Associate dictation errors with the proposal.
   • Explain browser/language limitations and potential browser cloud processing in both locales.
   • Ensure microphone controls meet target-size and visible-focus requirements.

   Exit condition: the complete game works with sound off; narration never starts unexpectedly; unsupported speech features leave a fully usable text path.

   Phase 6 — Cognitive support, recovery, and story history

   • Provide concise visible instructions for the free-text decision flow.
   • Explain that Gemini proposes an interpretation and nothing happens until confirmation.
   • Use consistent names and positions for controls.
   • Replace raw error-first messages with:
       1. What happened.
       2. Whether the proposal was preserved.
       3. What the user can do next.
   • Keep the current no-time-limit reading and decision model.
   • Do not turn the server retry delay into a game timer.
   • Add a story-history dialog derived from confirmed decisions and the current catalog:
       • Scene title.
       • Confirmed action label.
       • Observation.
       • Effects and remembered facts.
   • Do not add another persistence structure for history.
   • Do not include discarded free text or unconfirmed Gemini output.
   • Warn before replacing an active game, while avoiding unnecessary confirmation loops.
   • Keep help and accessibility settings in consistent locations.
   • Ensure repeated entry is unnecessary when returning to a scene.

   Optional later enhancement:

   • An easy-read mode should use authored and reviewed CA/ES alternatives, not silent live AI rewriting.
   • Add a small authored glossary for difficult civic or accessibility terms.
   • Clearly distinguish simplified text from the original and allow switching without losing progress.

   Phase 7 — Verification, documentation, and release gate

   Run after each coherent batch:

   ```sh
     npm run check
     npm test
     npm run build
     npm run test:a11y
   ```

   The browser suite should cover:

   • Keyboard-only completion of a full game.
   • Every interactive element reachable and operable.
   • Visible focus and sensible focus order.
   • Dialog Escape, containment, inert background, and focus restoration.
   • No keyboard trap.
   • Correct accessible names and roles.
   • Reader mode in decision, proposal, consequences, and ending states.
   • Preference persistence across reload and New Game.
   • Corrupt preferences and blocked storage.
   • Both CA and ES document language and interface text.
   • No unintended decision after changing any preference.
   • No Gemini request from accessibility controls.
   • Reduced-motion and forced-colors behavior.
   • 360px mobile layouts and 320px reflow.
   • 200% and 400% zoom.
   • Increased text spacing without clipping.
   • Audio disabled, playback rejection, and missing speech synthesis.
   • Axe scans of every major state, theme, and reader combination.

   Set the release bar at zero unresolved critical or serious axe violations, but do not treat that as proof of complete accessibility.

   Manual verification remains required:

   • Complete the game with keyboard only.
   • Complete it without audio.
   • Test at least one real screen-reader/browser combination available to the team:
       • Orca + Firefox on Linux.
       • NVDA + Firefox or Chrome on Windows.
       • VoiceOver + Safari on macOS/iOS.
   • Check that announcements are concise and occur once.
   • Verify high contrast/forced colors and reduced motion with operating-system settings.
   • Test touch targets on a real or emulated narrow touchscreen.
   • Test CA/ES dictation and narration separately because browser support differs.
   • If possible, run a short session with users who regularly use accessibility features; automated and developer testing cannot substitute for that feedback.

   Update existing documentation rather than creating a parallel accessibility specification:

   • README.md: settings, browser limitations, and verification commands.
   • docs/FRONTEND-INTEGRATION.md: preference, reader, dialog, and narration boundaries.
   • PROJECT.md: accessibility acceptance behavior if the team adopts this scope.
   • TASKS.md: the assigned implementation and verified results.
   • docs/DEMO.md: keyboard/no-audio demo path and known browser limitations.

   ────────────────────────────────────────────────────────────────────────────────

   6. Delivery priority

   If implementation must be sequenced under time pressure:

   1. P0: semantics, focus, dialogs, localization, form announcements, contrast, reflow, keyboard, targets, reduced motion.
   2. P0: preferences and reader mode.
   3. P1: recorded-audio corrections and reliable text-to-speech.
   4. P1: story history, richer help, reading guide.
   5. P2: authored easy-read content, glossary, advanced narration highlighting.

   Do not start with text-to-speech while keyboard, focus, semantics, and contrast remain broken. Reader mode must enhance an accessible baseline, not conceal an inaccessible normal interface.

   7. Definition of done

   The accessibility work is complete only when:

   • All screens and game states work with keyboard, touch, mouse, text-only use, and supported screen readers.
   • Focus is visible, logical, restored after dialogs, and moved deliberately after view transitions.
   • Dynamic updates are announced concisely without repeated countdown or full-panel narration.
   • Text enlargement, spacing, themes, and reader mode do not clip or hide functionality.
   • There is no page-level two-dimensional scrolling at the agreed reflow sizes.
   • Meaning is never dependent solely on color, sound, motion, or artwork.
   • Recorded audio has equivalent visible text, and narration is always user initiated.
   • Accessibility preferences persist independently and fail safely.
   • No helper changes game decisions, saved-game compatibility, or the free-text contract.
   • CA and ES expose equivalent functionality.
   • Existing checks, build, new browser tests, and the full end-to-end game flow pass.
   • Manual assistive-technology results and remaining browser limitations are recorded honestly.

   Review passes applied

   1. Coverage pass: added low vision, blindness, hearing, motor, cognitive, speech, motion sensitivity, forced colors, localization, recovery, and text-spacing requirements—not just reader mode.
   2. Architecture pass: kept preferences outside SaveV1, avoided API and game-contract changes, retained free-text-only decisions, and avoided unnecessary runtime dependencies.
   3. Interaction pass: resolved focus transitions, native dialog behavior, nested scrolling, live-region verbosity, audio-state accuracy, and preservation of in-progress proposals.
   4. Verification pass: added every game state, both languages, zoom/reflow, storage failure, reduced motion, automated scans, manual screen-reader checks, and an explicit rule not to equate automated success with full accessibility.
