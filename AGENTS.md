# Hackathon engineering instructions

## Goal and scope
- Ship a working, demonstrable MVP within the hackathon deadline. Prioritize core user flows, judging criteria and demo reliability over feature count or architectural perfection.
- Follow `PROJECT.md` for requirements and decisions, and `TASKS.md` for ownership and status, if present. Do not invent missing product requirements.
- Prefer simple, reversible decisions. Ask only when a missing decision affects the product, shared contracts, safety, cost or irreversible work; otherwise state assumptions briefly and proceed.
- Stay within the assigned task. Defer optional features, unrelated refactors, speculative abstractions and premature optimization.

## Implementation workflow
- GPT-6.2 Astra handles design and review. Before handing off a function, Astra writes a short implementation note in the relevant spec or a code comment describing its inputs, expected output and any non-obvious rule.
- Astra delegates implementation to a GPT-6.2 Sol subagent (`gpt-6.2-sol`, medium reasoning). Give Sol a specific, testable function to write and verify. For larger tasks, Astra first identifies the affected components and breaks the work into simple functions.
- Astra can edit documentation and comments directly.
- Implement coherent functional batches: related UI, business logic, API and persistence changes may be done together. Avoid both one edit per turn and a single unverified rewrite of the entire project.
- Get one complete end-to-end user flow working early, then extend it. Keep the application runnable at integration checkpoints.
- Prefer existing dependencies, conventions and utilities. Add a dependency only when it materially simplifies delivery; keep lockfiles in sync.
- Keep code readable for the team. Comment non-obvious decisions and business rules, not every line. Temporary TODOs must be specific and tracked if they affect the MVP.
- When changing a shared API, schema or data model, update its consumers and contract documentation in the same batch. Coordinate breaking changes first.
- Use synthetic demo data. Clearly identify mocks and incomplete features; never present them as working integrations.

## Verification: fast by default
- Do not require strict TDD, exhaustive coverage or a full test suite after every edit. Implement a coherent batch, then verify it before marking it done.
- After each functional batch, run the cheapest meaningful check: affected tests, compilation/typecheck, or a smoke test of the changed flow. For visual changes, inspect the actual UI when possible.
- Add focused regression tests for critical business rules, permissions, data integrity, and risky calculations. Check security-sensitive or destructive changes immediately.
- Run the full available test suite, build and critical end-to-end smoke flows at integration milestones, before merging risky cross-cutting changes, and before the final demo. Skip unrelated expensive checks between milestones.
- Keep passing test output short. On failure, inspect the relevant error, fix the root cause, and rerun affected checks. After repeated unsuccessful attempts, change approach or report the blocker.
- Never delete, weaken or fake tests to obtain a pass. Never claim verification that was not performed. Record deferred checks and known failures.

## Token and time budget
- Read only the files and sections needed for the current task. Use targeted search and diffs; avoid whole-repository dumps, generated files, dependency directories, full logs and repeated reads of unchanged context.
- Batch related edits and independent tool operations where sensible. Do not rerun an unchanged check without a reason.
- Use existing scripts and deterministic tools for mechanical work. Return concise findings instead of copying source files or verbose command output into chat.
- Follow the Astra–Sol workflow above for code. Run delegations in parallel only when their deliverables are independent.
- If context is becoming unwieldy, persist a short handoff with completed work, decisions, failures and next steps, then resume in a fresh session if appropriate.

## Tooling and context efficiency
- Prefer RTK for supported noisy shell commands (Git, tests, builds, linters and logs) if installed; use native commands when a hook already rewrites them. Do not double-wrap commands. Bypass filtering for exact diagnostics, security checks, missing details or machine-readable output; preserve exit status.
- Prefer targeted `rg`/`rg --files`, `fd`, bounded file reads and `jq` for JSON. Use `ast-grep` for syntax-aware searches and Serena for symbol/reference lookup when available and useful. Do not index or dump the entire repository by default.
- If Context Mode is configured, use its indexed search or sandbox for large logs, API responses and browser output. Retrieve only relevant results; inspect raw evidence when needed.
- Use Context7 or official version-matched documentation for unfamiliar or changed APIs. Query only the specific library and question. Never send secrets or private source to external documentation services.
- For web UI, prefer existing Playwright/browser tooling for targeted smoke flows; avoid repeated screenshots and full traces unless debugging.
- Tools are optional; fall back to native equivalents when unavailable. Do not install tools, modify agent configuration or activate MCP servers without operator approval. See `TOOLS.md` only for setup or troubleshooting.

## Team and Git
- Inspect the working tree before editing. Preserve existing user and teammate changes.
- Work on the assigned branch or worktree. Avoid concurrent edits to the same files or shared contracts without coordination.
- Use small, coherent commits at meaningful verified checkpoints if committing is authorized. Do not commit unrelated changes, secrets or generated artifacts unless required.
- Do not force-push, reset shared history, overwrite teammate work, merge or deploy without authorization.
- Update the assigned task in `TASKS.md` at handoff or completion if the team uses it; avoid rewriting the whole tracker.

## Safety and demo readiness
- Never hardcode or commit secrets, credentials or personal data. Use environment variables and a safe `.env.example`.
- Validate untrusted inputs; enforce permissions server-side where applicable. Do not bypass security to make a demo work.
- Prefer local, disposable test data. Ask before paid services, external data transfers, production access or destructive commands.
- Maintain runnable setup instructions and document changed configuration, APIs and demo limitations. Prefer a repeatable startup and demo seed workflow.
- During final stabilization, stop adding features and prioritize broken flows, integration, deployment readiness and demo rehearsal.

## HackEPS handoff
- Read PROJECT.md and your assigned row in TASKS.md first. Read docs/CONTRACTS.md before touching a boundary. A owns the shared schema. B owns scene content and the player interface.
- Proposed npm scripts for the scaffold: dev, check, test, build and start. Verify them in package.json before reporting results. Reset the demo from the player's New game control.
- Keep model interpretation separate from game state. Only the engine commits a confirmed action. Scripted and replayed turns must remain distinguishable from live model calls.

## Completion report
- State what changed, checks actually run and their results, remaining risks or deferred checks, and any next action. Be concise; do not paste entire diffs.

- Name one integration owner. Only that person merges shared-contract changes
  and resolves integration conflicts; feature owners keep their branches tested.
- Timebox debugging and blockers. After 15–20 minutes without progress,
  report the evidence and escalate, simplify or switch approach.

## Accessibility requirements

Accessibility is a core product requirement of Altres Ulls.

All frontend changes must target WCAG 2.2 Level AA, including all applicable Level A criteria, with additional Level AAA improvements wherever practical.

Consult `docs/ACCESSIBILITY.md` before implementing or modifying user-facing functionality.

Every gameplay feature must remain usable without a mouse, audio, color perception or visual access to the screen.

New functionality must not introduce accessibility regressions. Use semantic HTML, accessible focus management, appropriate contrast and accessible asynchronous states.

Never claim accessibility conformance without sufficient evidence. Document failed, deferred and untested requirements explicitly.

<!-- entire-agent:begin -->
Read .entire/agent-guide.md for this repository's workflow, source inspection, and verification guidance.
@.entire/agent-guide.md
<!-- entire-agent:end -->
