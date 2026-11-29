# Security model and threat model

**Principle: trustdiff analyses untrusted code and configuration without executing it.**

The repository being analysed — especially a pull request — is treated as attacker-controlled. trustdiff's own trust boundary is: the trustdiff code, Node.js, git, and (in diff mode) the base revision's policy.

## Threats and mitigations

| Threat | Mitigation | Tested in |
|---|---|---|
| **Malicious PR silences trustdiff** (edits the policy, disables rules, adds allowlist entries) | Policy is read from the base revision only; any policy change is TD040 (cannot be disabled or allowlisted); allowlist entries require rule/fingerprint + reason; broad entries rejected | `e2e.test.mjs` (policy from base), `rules.test.mjs` (TD040), `config.test.mjs` |
| **Execution of analysed content** (hooks, MCP commands, tasks, scripts, instructions) | No analyser executes anything; commands are pattern-matched text. Lint forbids `eval`, `new Function`, `exec`, `spawn`, `shell: true` and child processes outside `src/sources.ts` | `e2e.test.mjs` ("never executes": would-be side effects are checked to be absent), `scripts/lint.mjs` |
| **Prompt injection against trustdiff** | trustdiff contains no LLM; instruction text is data matched by deterministic rules | by design |
| **Command / option injection via revisions** | refs validated (`isSafeRef`: charset, no leading `-`, no `..`), argument arrays only, `--upload-pack` style args refused | `cli.test.mjs` |
| **Git config executing programs** (`core.fsmonitor`) | every git call runs with `-c core.fsmonitor=false`; only plumbing commands are used (`ls-tree`, `ls-files`, `cat-file`, `rev-parse`, `merge-base`); `GIT_TERMINAL_PROMPT=0` | code review; `sources.ts` |
| **Path traversal** | `--config` must be repo-relative without `..`; symlink targets are resolved inside the repository only; trustdiff only writes the report files you name | `config.test.mjs`, `rules.test.mjs` (symlinks) |
| **Symlink tricks** (agent file linked to content outside the repo, or link loops) | walking never follows links; agent-file links are resolved once, inside the repo; outside → TD050 high; chains → TD050 medium | `rules.test.mjs`, `e2e.test.mjs` (Linux/macOS) |
| **Evasion by size or binary padding** | >1 MB, NUL-containing agent config → TD050 (high/medium), never silently skipped; files >4 MB are not read into memory | `rules.test.mjs`, `e2e.test.mjs` |
| **Denial of service** (ReDoS, huge files, deep nesting, many files) | line caps (4 KB / 5,000 lines), linear scans for comments, YAML nesting limit, file-count and depth limits on walks, git timeouts | `perf.test.mjs` |
| **Report injection** (Markdown/HTML in evidence, @mentions, workflow commands in annotations) | Markdown escaping, unbreakable inline code, `@`/`#` neutralised; workflow-command escaping for annotations | `unit.test.mjs`, `action.test.mjs` |
| **Fake trustdiff comment planted by a contributor** | the Action only edits comments authored by `github-actions[bot]` (or the configured author) | `action.test.mjs` |
| **GitHub token exposure** | token passed via environment only, never printed or interpolated into shell; only used for the comment API call | `action.yml`, `github.ts` |
| **Fork PR permissions** | read-only token is accepted; comment is skipped with a notice; no `pull_request_target` needed | `action.test.mjs` |
| **Secrets in config leaking through reports** | known token formats are masked in evidence in every format | `unit.test.mjs` |
| **Dependency / supply-chain compromise of trustdiff** | zero runtime dependencies; dev dependencies audited in CI; workflow actions pinned by commit SHA; no third-party actions inside `action.yml`; npm publish with provenance (when enabled) | `ci.yml`, `release.yml` |
| **Malicious package installation** | trustdiff never installs, downloads or resolves packages it finds (it only reads `npx …` as text) | by design |

## What trustdiff does not protect against

- Risky behaviour in files trustdiff does not know about, or in scripts that a hook calls (`./setup.sh` is reported as a hook; its contents are not analysed unless it is a skill file).
- Malicious MCP servers or packages themselves — trustdiff reports that a new server appears, not whether it is malicious.
- Developers' user-level agent configuration outside the repository.
- Prompt injection phrased in ways the patterns do not match. TD034 is a tripwire, not a classifier.

## Reporting vulnerabilities

See [SECURITY.md](../SECURITY.md).
