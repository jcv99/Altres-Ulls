# Optional agent tooling — operator setup

Install and test before the hackathon. None of these tools is an application runtime dependency. Use stable releases, inspect third-party installers and hooks, and keep personal agent configuration out of the repository.

## 1. Baseline CLI tools (recommended)

Fedora:
```sh
sudo dnf install ripgrep fd-find jq
```
Arch/CachyOS:
```sh
sudo pacman -S --needed ripgrep fd jq
```

Check availability: `rg --version`, `fd --version`, `jq --version`.

## 2. RTK (recommended)

Install Rust Token Killer from https://github.com/rtk-ai/rtk/releases or follow https://www.rtk-ai.app/docs/getting-started/installation/. Do not use bare `cargo install rtk`: a different crate has the same name.

```sh
rtk --version
# Preview changes before enabling global integrations
rtk init -g --dry-run
rtk init -g --codex --dry-run
# Enable the integrations you actually use
rtk init -g
rtk init -g --codex
rtk init --show
```

Restart agents; verify from a real repository using a simple `git status` and check `rtk gain`. Hooks may differ by agent and installed version. If a command needs exact output, `rtk bypass <command>` is an explicit passthrough. Review `git diff` without compression when details matter. Use `rtk gain` to monitor command-output savings, not total billing savings.

## 3. Optional additions (choose only when useful)

- **ast-grep** — structural search: https://ast-grep.github.io/ . Install from official releases or documented package manager; verify with `ast-grep --version` (some installations expose `sg`). Example: `ast-grep --lang ts -p 'console.log($$$ARGS)'`.
- **Context Mode** — large logs and indexed retrieval: https://github.com/mksglu/context-mode . Claude Code: `claude plugin marketplace add mksglu/context-mode`, then `claude plugin install context-mode@context-mode`. For Codex use the current https://github.com/mksglu/context-mode/blob/main/docs/install/codex.md guide. Start with RTK alone; if adding Context Mode, test both hooks on the same commands and ensure errors and exit status remain visible.
- **Serena** — symbol-aware navigation: https://github.com/oraios/serena . Configure only if the repository becomes large enough to justify indexing and language-server setup.
- **Context7** — current library documentation: https://github.com/upstash/context7 . Install only when needed; avoid sending private code or credentials. Prefer narrow, version-specific queries.
- **Playwright** — targeted browser smoke tests: https://playwright.dev/ . Install in the chosen web stack only if needed. Keep browser dependencies ready before the demo.
- **ccusage** — token accounting (operator tool): https://github.com/ccusage/ccusage . With Node.js available, `npx ccusage@latest claude daily` or `npx ccusage@latest codex daily`; reports depend on local logs and do not replace the provider's quota meter.

## Preflight

1. Confirm agents launch, authenticate and can run commands in the repository.
2. Verify RTK compresses output and failing commands still report failures; confirm raw passthrough works.
3. Run a small search/edit/test workflow with the selected optional tools before relying on them. Disable conflicting or unreliable hooks.
4. Check provider usage limits and keep a fallback agent ready. Do not spend hackathon time configuring optional tools if native commands work.
