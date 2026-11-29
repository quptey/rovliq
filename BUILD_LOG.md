# Build log

## 2026-11-29 — day 1

### Research
- Started from the venture scan (same day) that proposed "Agent Config Governance" (inventory + lockfile + policy for skills/MCP).
- Re-checked competitors before building. Findings:
  - **Lockfiles for skills/MCP are already solved for free**: Vercel `skills-lock.json`, `microsoft/apm` (incl. MCP drift + audit), Sentry `dotagents` (`agents.lock`), `gh skill`, skillfold, skills-lock, skilllock, truecopy, pakx. → Dropped the lockfile wedge.
  - **Enterprise inventory exists**: Endor Labs Coding Agent Governance, GitHub Enterprise AI Controls / agent control plane (GA Feb 2026), Tessl skill inventory, agent-bom.
  - **Static "is this repo safe to open" scanners are crowded and free**: dotclaude-security, codegate, onopen, aisecscan, clauditor, agentshield, deepsafe-scan, repo-guardian, agent-security-scanner-mcp. None showed evidence of paying users.
  - Real, documented attack surface: Check Point CVE-2025-59536 / CVE-2026-21852 (Claude Code project settings), Cursor CVE-2026-26268, "Miasma" worm using SessionStart hooks.
- Gap chosen (not found as a product in this check, **confidence: medium-low**): **PR-time, diff-only review** of agent execution surface across all agents, with policy read from the base branch. Diff mode of codegate/onopen was **not verified**.

### Decisions
- Name: `trustdiff` (npm name availability **not verified**; no network from the build environment).
- TypeScript, Node ≥ 18, **zero runtime dependencies**, deterministic, no LLM, no network, never executes repo content.
- Apache-2.0 (patent grant; fits a future open-core model; no copyleft dependencies).
- Distribution: CLI + composite GitHub Action (dist/ committed). No billing in the MVP.

### Implemented
- Sources: working tree, git revision (`git ls-tree`/`git show`, no shell, validated refs, merge-base).
- Surfaces: Claude Code, Gemini CLI, MCP configs (Claude/Cursor/VS Code/Roo/Kiro), Codex TOML (subset), VS Code tasks/settings/workspaces, Cursor environment.json, instruction files, skills.
- 22 rules (TD001–TD050), command-risk escalation, secret masking, stable fingerprints.
- `scan`, `diff`, `rules`; text/JSON/SARIF/Markdown; `.trustdiff.json` (failOn, allowHosts, ignore) read from base in diff mode; TD040 on policy change.
- GitHub Action: fetch base, run, job summary, single updating PR comment, SARIF.
- Docs, examples (demo.sh, workflow, policy), issue/PR templates, CI, landing page.

### Tests (actually run)
- `npm run typecheck`: pass.
- `npm test`: **35/35 pass** (unit tests for every analyzer with positive + negative cases; diff semantics; policy tamper-resistance; CLI integration on real temp git repos; exit codes; SARIF/Markdown; robustness).
- Manual: `examples/demo.sh` → 1 critical, 4 high, unchanged hook not reported.
- Hostile input: found and fixed two DoS bugs (quadratic regex on unclosed HTML comments and on very long command lines: 13 s → 0.2 s); binary files in skill folders produced a false positive → now skipped. Regression tests added.
- Secret scan of the repo: no token-shaped literals (test tokens are assembled at runtime).
- YAML (action, workflows, issue templates) and JSON validated. Landing page rendered at 1280 px and 375 px with no horizontal overflow.

### Not done / blockers
- **GitHub publication blocked**: `gh auth status` reports the token in `GH_TOKEN` is invalid, so a new repository cannot be created from this environment. The session's GitHub connection can push only to repositories that already exist (`quptey/trustdiff` does not). Once the founder creates an empty public `quptey/trustdiff`, it can be pushed from here. Everything is committed locally.
- npm publish not done (needs founder's npm account; also verify the name).
- CI has not run on GitHub yet (only locally on Node 22). Node 18/20 compatibility not tested locally.
- Owner set to `quptey` in all URLs (from the founder's GitHub account).
- Landing page published as a private claude.ai artifact (preview); not deployed to a public domain.
- No real users, no interviews, no payment evidence yet.
