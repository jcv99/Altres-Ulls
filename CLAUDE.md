@AGENTS.md

# Claude Code-specific workflow

- Use the shared instructions above; keep project-wide rules in AGENTS.md only.
- Use plan mode for ambiguous architecture or shared-contract changes, not routine implementation.
- Keep one session per coherent feature. Use `/clear` when switching to unrelated work, after recording any necessary handoff. Use `/compact` when continuing the same task and context grows large.
- When compacting, preserve acceptance criteria, decisions, modified files, test failures, deferred checks and the next step. Drop repeated tool output and superseded plans.
- Use `/usage` to monitor limits and `/context` to inspect context when needed. The operator chooses model and effort; prefer economical models for routine work and stronger reasoning for difficult problems.
- Use subagents only when their isolated work is worth the extra token cost.
- If RTK or Context Mode hooks are enabled, let them intercept normal commands. Do not stack wrappers or duplicate tool calls; fall back to raw output when required.

<!-- entire-agent:begin -->
<!-- Entire agent instructions are inherited through AGENTS.md. -->
<!-- entire-agent:end -->
