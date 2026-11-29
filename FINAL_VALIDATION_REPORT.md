# Final validation report — ROVLIQ 0.2.1

Date: 2026-11-30 (UTC 2026-11-29). Only observed results are recorded.

## 1. npm publication

**Not published.** `npm whoami` → `ENEEDAUTH` (this machine is not logged in to npm). `npm view @quptey/rovliq` → 404, so 0.2.1 has never been published. An `npm login --auth-type=web` session was started for the founder; the first one ended with an npm-internal "Exit handler never called" error before sign-in, a second one is waiting. It is also unverified whether an npm user or organisation named `quptey` exists (the registry's user endpoint requires auth; a maintainer search for `quptey` returned 0 packages).

Ready for publication (verified): `npm ci`, `npm run check` (193 tests: 192 passed, 0 failed, 1 skipped), `npm pack --dry-run` → `@quptey/rovliq@0.2.1`, 44 files, 63.7 kB; tarball installed into an empty directory → `rovliq --version` and `trustdiff --version` print `0.2.1`.

## 2. Installing and running the CLI from npm

Not possible until published. Verified alternatives: tarball install (above) and `npx --yes github:quptey/rovliq --version` → `0.2.1` (verified earlier for v0.2.1).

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

- **npm package not published** (authentication / account, see §1).
- For results without a line (e.g. TD009, which describes something *removed*), ROVLIQ omits the SARIF region on purpose; GitHub then displays the alert at line 1 of the file (`.claude/settings.json:1`). Cosmetic, not a data error.
- Not re-verified in this round: a PR from a real external fork (needs a second GitHub account).

## 10. Manual steps remaining

1. Complete `npm login` (browser) with an account that owns the `@quptey` scope — the user or organisation must be named `quptey`; create it at npmjs.com if it does not exist; enable 2FA.
2. Then: `npm publish --access public` from a clean checkout of `v0.2.1` (or add an `NPM_TOKEN` secret and re-run the release workflow), and verify `npm view @quptey/rovliq version` and `npx --yes --package=@quptey/rovliq@0.2.1 rovliq --version`.
3. Optional: test a PR from a fork with a second GitHub account.

## Repository hygiene

- Main repository working tree clean before this report; `main` unchanged by the tests; temporary branches `test/action-real-pr` and `test/rovliq-action-pr` deleted (their closed PRs [#1](https://github.com/quptey/rovliq/pull/1) and [#2](https://github.com/quptey/rovliq/pull/2) and comments remain as evidence).
- Secret scan of tracked files in both repositories (GitHub, npm, Anthropic, AWS token formats, private keys): no matches.

## Summary

| Task | Status | Evidence |
|---|---|---|
| npm publication | ❌ not done | `npm whoami` → ENEEDAUTH; `npm view @quptey/rovliq` → 404 |
| npm installation | ⚠️ tarball only | `npm pack` tarball → `rovliq` / `trustdiff` 0.2.1; registry install impossible until published |
| External GitHub Action | ✅ verified | [rovliq-action-test](https://github.com/quptey/rovliq-action-test), runs 46316193535 / 46316322472 / 46316436308 |
| PR comment update | ✅ verified | [PR #1](https://github.com/quptey/rovliq-action-test/pull/1), comment 7263470150 updated, count 1 |
| SARIF upload | ✅ verified | upload-sarif step success in 3 runs |
| Code Scanning alerts | ✅ verified | [8 alerts "Detected by rovliq"](https://github.com/quptey/rovliq-action-test/security/code-scanning) (2 on main, 6 on PR #1) |
| Full regression tests | ✅ passed | 193 tests: 192 passed, 0 failed, 1 skipped (Windows symlink test); lint, typecheck, docs/demos checks pass |
