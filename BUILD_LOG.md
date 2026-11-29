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

## 2026-11-30 — day 2: audit and 0.2.0

### Phase 1 — audit
- Verified the claims of day 1 by running them: 35/35 tests pass, typecheck passes, CLI works. Found 19 bugs including two evasion bugs (symlinked and oversized/NUL-padded agent files skipped silently) and no detection of removed restrictions. Details: AUDIT_REPORT.md.
- Naming: GitHub `quptey/trustdiff` free; **npm `trustdiff` taken by an unrelated project**; several "trustdiff" repos in the same space. Decision: keep the repo/Action name, scoped npm package `@quptey/trustdiff`, recommend a rename before wide launch (NAMING.md).

### Phase 2 — competitors
- Read primary sources for CodeGate, Snyk Agent Scan, Microsoft APM, Cisco DefenseClaw, DiffGate. None states a PR/base-vs-head mode for agent config; Snyk requires a token and sends data to its API. COMPETITIVE_ANALYSIS.md.

### Phases 3–8 — implementation
- Rule catalogue in code (src/rules.ts), remediation for every finding; TD009 removed restrictions; TD034 context-aware injection directives; Cursor hooks and more instruction locations.
- Sources: symlink-aware listing, oversize/binary reporting, git-ignored files excluded from diffs, batched `git cat-file` (10 s → 0.9 s on 300 agent files), hardened git invocation.
- Diff engine: renames, deletions, changed-vs-added with previous value.
- Policy: strict YAML subset, per-rule settings, allowlist with reason + expiry, suppressed findings and warnings in reports.
- CLI: `scan --base`, `--strict`, `--config`, `--json`, `explain`.
- Action: PR base SHA, shallow fetch, annotations, Node comment client (author check, pagination, size limit), fork handling, more inputs/outputs.
- Reports: why/fix, PASSED/FAILED, JSON schema, SARIF without fabricated lines.

### Phases 9–12 — demos, tests, docs, CI
- 5 demo scenarios recorded from the real CLI (examples/demos/), checked by `run-demos.mjs --check`.
- 191 tests (190 pass, 1 skipped on Windows). TEST_REPORT.md.
- Docs: README (20 sections), docs/{installation,cli,github-action,rules,configuration,architecture,security-model,privacy,troubleshooting,limitations}.md; generated rules reference; documented commands executed by scripts/check-docs.mjs.
- CI matrix Linux/Windows/macOS × Node 20/22/24, security lint, audit, pack smoke test, Action self-test; release workflow; actions pinned by SHA.
- Landing page: removed `npx trustdiff` (would run the other npm package), updated versions.

### Phase 13 — publication: blocked
- No GitHub CLI and the built-in browser is not signed in to GitHub; passwords are not entered by the agent. Everything is committed locally. RELEASE_REPORT.md has the exact steps.

### Phases 15–16 — launch prep
- Show HN, Reddit, Product Hunt, X, LinkedIn, Dev.to drafts (docs/launch.md); 30-contact selection sheet and messages (docs/outreach.md); 15-question interview script, paid-feature research and pilot offer (docs/business.md). Nothing has been sent or posted.
