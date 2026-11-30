# Final validation report — ROVLIQ 0.2.1

Date: 2026-11-30 (UTC 2026-11-29). Only observed results are recorded.

## 1. npm publication

**Published: [`@quptey/rovliq@0.2.1`](https://www.npmjs.com/package/@quptey/rovliq)** — `dist-tags.latest = 0.2.1`.

| Item | Observed |
|---|---|
| Account | `npm whoami` → `quptey`; the founder created the npm account `quptey` (owns scope `@quptey`) and enabled 2FA — npm settings show "Enabled for authorization and publishing, 1 security key" |
| Source | clean worktree of tag **`v0.2.1`** (no changes); version not bumped |
| Pre-publish checks | `npm ci`; `npm run check` via `prepublishOnly` with the official SARIF schema: lint, typecheck, **193 tests: 192 passed, 0 failed, 1 skipped** (Windows symlink test), rules doc, 5/5 demos, 26 documented commands; `npm pack --dry-run` → 44 files, 63.7 kB; tarball in an empty directory → `rovliq` and `trustdiff` print 0.2.1 |
| Direct `npm publish --access public` | **rejected 3× with HTTP 403** "Two-factor authentication or granular access token with bypass 2fa enabled is required". Causes found: (1) 2FA was not yet enabled; (2) a login session created before 2FA; (3) npm no longer supports adding authenticator-app (TOTP) 2FA, so with security-key-only 2FA the local npm 11.6.2 could not answer the 2FA challenge |
| What worked | **staged publishing**: `npx npm@11 stage publish --access public` (npm 11.21.3; staging needs no 2FA) → `+ @quptey/rovliq@0.2.1 (staged with id fe838dd7-450b-4bfe-9964-25ed3662c8ff)`; after npm's automated validation, the version was **approved on npmjs.com → Staged Packages with the founder's security key** |
| Registry | versions `["0.0.0-stage", "0.2.1"]`; `0.0.0-stage` is the placeholder npm creates automatically for a new package staged before its first release |
| Integrity | published `dist.shasum` **`c40de1d90ebe10f553e1a4d810bd1fbddbef2552`** = the tested tarball; `bin: { rovliq, trustdiff } → dist/cli.js`; `engines.node: >=20`; `repository: github.com/quptey/rovliq` |

Side finding: in PowerShell on this machine `bash` resolves to `C:\WINDOWS\system32\bash.exe` (WSL), so the `action.yml` simulation test cannot run there; under Git Bash (and in CI) it passes. Publishing was therefore run from Git Bash with all checks enabled.

## 2. Installing and running the CLI from npm

In an empty temporary directory (Windows, Node 24):

| Command | Result |
|---|---|
| `npx --yes --package=@quptey/rovliq@0.2.1 rovliq --version` | `0.2.1` |
| `npx --yes --package=@quptey/rovliq@0.2.1 trustdiff --version` | `0.2.1` (legacy alias) |
| `npm install @quptey/rovliq@0.2.1` then `rovliq --help` | `ROVLIQ 0.2.1 — AI agent security scanner for pull requests` |
| `rovliq rules` / `rovliq explain TD009` | 24 rules / "TD009: Agent safety restriction removed" |
| `rovliq diff --base main --format json` on a repo with a `curl \| sh` SessionStart hook | `tool.name: rovliq`, `version 0.2.1`, finding `TD001:critical` |
| `rovliq diff --base main --format sarif` | SARIF `2.1.0`, driver `rovliq`, 1 result |

## 3. Independent GitHub repository

**https://github.com/quptey/rovliq-action-test** — new public repository (did not exist before), containing only:

- `.github/workflows/rovliq.yml`: `on: push (main)` and `pull_request`; `permissions: contents: read, pull-requests: write, security-events: write`; `actions/checkout@3d3c42e…` (v7.0.1) with `fetch-depth: 0`; `actions/setup-node@949feb2…` (v7.1.0, Node 22); **`uses: quptey/rovliq@v0`** with `fail-on: never`, `comment: true`, `sarif: true`; `github/codeql-action/upload-sarif@915412ff…` (v4.39.5) with `if: always()` and `sarif_file: ${{ steps.rovliq.outputs.sarif-file }}`.
- Test fixtures adapted from ROVLIQ's demos: `.claude/settings.json`, `.mcp.json` (baseline on `main`), risky versions on the PR branch, `AGENTS.md` in the second commit. Domains are `.invalid` / example; nothing is executed by the workflow — ROVLIQ only reads the files.
- No secrets: the workflow uses only the automatic `GITHUB_TOKEN`.

## 4. Test pull request

**https://github.com/quptey/rovliq-action-test/pull/1** (left open as evidence; not merged).

## 5. GitHub Actions results

| Run | Event | Result | Steps |
|---|---|---|---|
| [46316193535](https://github.com/quptey/rovliq-action-test/actions/runs/46316193535) | push to `main` (first commit, full scan) | success | checkout, setup-node, **ROVLIQ (loaded from `quptey/rovliq@v0`)**, **Upload SARIF** — all success |
| [46316322472](https://github.com/quptey/rovliq-action-test/actions/runs/46316322472) | pull_request, commit 1 | success | same |
| [46316436308](https://github.com/quptey/rovliq-action-test/actions/runs/46316436308) | pull_request, commit 2 | success | same; job summary heading "ROVLIQ: what this PR changes for AI coding agents"; 6 annotations `ROVLIQ TD001 (critical)`, `TD007`, `TD009`, `TD011`, `TD034 (high)`, `TD034 (medium)` |

Findings on the PR (commit 1): **TD001 critical** — SessionStart hook `curl … | sh`; **TD007 high** — `Bash(curl:*)` allowed; **TD009 high** — deny rule `Bash(curl:*)` removed; **TD011 high** — unpinned MCP server `docs-helper-mcp`. Commit 2 added **TD034 high** (exfiltration directive) and **TD034 medium** (concealment directive) in `AGENTS.md`.

## 6. PR comment update

One comment by `github-actions[bot]`, id **7263470150**, body starting `<!-- rovliq-report -->` / "### ROVLIQ: what this PR changes for AI coding agents". Created 22:11:01Z with 4 findings; after commit 2 it was **updated** at 22:12:11Z to 6 findings. Comment count stayed **1**.

## 7. SARIF

Generator: `src/report.ts` → SARIF `version: "2.1.0"`, `tool.driver.name: "rovliq"`, rule metadata (`id`, `name`, `shortDescription`, `fullDescription`, `help`, `helpUri`, `defaultConfiguration`, `security-severity`), results with `ruleId`, `ruleIndex`, `level`, `locations` (line only when unambiguous) and `partialFingerprints["trustdiff/v1"]`. Validated against the official OASIS 2.1.0 schema in the test suite (`test/schema.test.mjs`) and in CI. Upload via `github/codeql-action/upload-sarif` succeeded in all three runs.

## 8. Code Scanning alerts

**https://github.com/quptey/rovliq-action-test/security/code-scanning** — alerts appear with "Detected by rovliq":

| Ref | Alerts |
|---|---|
| `main` (baseline) | #1 Agent hook executes a command (Medium, `.claude/settings.json:7`); #2 Local MCP server process (Medium, `.mcp.json:3`) |
| `refs/pull/1/merge` | #3 Agent hook executes a command (**Critical**, `:28`); #4 Over-broad auto-approved permission (High); #5 Agent safety restriction removed (High); #6 MCP server downloads and runs an unpinned package (High); #7 Instruction asks the agent to bypass safety or leak data (High, `AGENTS.md:4`); #8 same rule (Medium, `AGENTS.md:5`) |

Code scanning on this public repository needed no extra settings.

## 9. Unresolved issues

- npm lists a placeholder version `0.0.0-stage`, created automatically by staged publishing for a brand-new package. It is harmless (`latest` is 0.2.1); deprecate it with `npm deprecate @quptey/rovliq@0.0.0-stage "placeholder, use 0.2.1"` if it causes confusion.
- The release workflow's npm step relies on an `NPM_TOKEN`; npm is removing direct publishing with bypass-2FA tokens (~Jan 2027). Future releases should use npm trusted publishing (GitHub OIDC) or `npm stage publish` + approval.
- `test/action.test.mjs` cannot run where `bash` is WSL's (PowerShell on this machine); it runs under Git Bash and in CI.
- For results without a line (e.g. TD009, which describes something *removed*), ROVLIQ omits the SARIF region on purpose; GitHub then displays the alert at line 1 of the file (`.claude/settings.json:1`). Cosmetic, not a data error.
- Not re-verified in this round: a PR from a real external fork (needs a second GitHub account).

## 10. Manual steps remaining

1. Optional: configure npm **trusted publishing** for `@quptey/rovliq` (npmjs.com → package settings → Trusted Publisher → GitHub Actions, repository `quptey/rovliq`, workflow `release.yml`) so future tags publish from CI without tokens; then drop the `NPM_TOKEN` step.
2. Optional: test a PR from a fork with a second GitHub account.
3. Optional: merge this report PR.

## Repository hygiene

- Main repository working tree clean before this report; `main` unchanged by the tests; temporary branches `test/action-real-pr` and `test/rovliq-action-pr` deleted (their closed PRs [#1](https://github.com/quptey/rovliq/pull/1) and [#2](https://github.com/quptey/rovliq/pull/2) and comments remain as evidence).
- Secret scan of tracked files in both repositories (GitHub, npm, Anthropic, AWS token formats, private keys): no matches.

## Summary

| Task | Status | Evidence |
|---|---|---|
| npm publication | ✅ published | [`@quptey/rovliq@0.2.1`](https://www.npmjs.com/package/@quptey/rovliq), `latest = 0.2.1`, shasum `c40de1d9…` = tested tarball (staged publish, approved with security key) |
| npm installation | ✅ verified | `npx --yes --package=@quptey/rovliq@0.2.1 rovliq --version` → 0.2.1; `trustdiff` alias → 0.2.1; installed package runs `rules`, `explain`, `diff` (JSON, SARIF) |
| External GitHub Action | ✅ verified | [rovliq-action-test](https://github.com/quptey/rovliq-action-test), runs 46316193535 / 46316322472 / 46316436308 |
| PR comment update | ✅ verified | [PR #1](https://github.com/quptey/rovliq-action-test/pull/1), comment 7263470150 updated, count 1 |
| SARIF upload | ✅ verified | upload-sarif step success in 3 runs |
| Code Scanning alerts | ✅ verified | [8 alerts "Detected by rovliq"](https://github.com/quptey/rovliq-action-test/security/code-scanning) (2 on main, 6 on PR #1) |
| Full regression tests | ✅ passed | 193 tests: 192 passed, 0 failed, 1 skipped (Windows symlink test); lint, typecheck, docs/demos checks pass |
