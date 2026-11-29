# Test report

Only results that were actually observed are listed. This is automated testing of a pre-1.0 tool, **not** an independent security audit.

## 0.2.1 (rename to ROVLIQ) — local, Windows 11, Node 24.12.0, git 2.55

| Command | Result |
|---|---|
| `npm ci` | pass |
| `npm run lint` | pass (19 source, 34 text files) |
| `npm run typecheck` / `npm run build` | pass |
| `npm test` (inside `npm run check`) | **193 tests: 192 passed, 0 failed, 1 skipped** (Windows symlink test). 2 new tests cover rename compatibility: legacy `.trustdiff.yml` policy, and an old `<!-- trustdiff-report -->` comment updated in place |
| `npm run check` | pass: rules doc current, 5/5 demos match, 26 documented commands run (0 failed) |
| SARIF vs official OASIS 2.1.0 schema | pass |
| `npm pack` → `quptey-rovliq-0.2.1.tgz` (44 files) | pass |
| Install tarball in an empty directory | `rovliq --version` and `trustdiff --version` → 0.2.1; `--help`, `rules` (24), `explain TD034`, `scan` (exit 1 on a risky hook), `diff --base main --format json` (`tool.name: rovliq`, TD001 critical), `--format sarif` (driver `rovliq`, 1 result) |

GitHub CI and the real-PR check for 0.2.1 are recorded in FINAL_LAUNCH_REPORT.md.

## 0.2.0 — verified results

### Local (Windows 11 Home, Node.js 24.12.0, git 2.55.0.windows.5)

| Check | Result |
|---|---|
| `npm run lint` (security invariants + hygiene) | pass |
| `npm run typecheck`, `npm run build` | pass |
| `npm test` | **191 tests: 190 passed, 0 failed, 1 skipped** (the real-filesystem symlink test is skipped on Windows; it runs on Linux/macOS CI) |
| SARIF vs official OASIS 2.1.0 schema | pass |
| JSON reports vs `schema/report.schema.json` | pass |
| 5 demo scenarios (`examples/run-demos.mjs --check`) | 5/5 expected exit codes and rules; recorded output matches |
| Documented commands (`scripts/check-docs.mjs`) | all runnable commands passed; placeholder commands skipped |
| `npm pack` + install from tarball + `--version`, `rules` | pass |

### GitHub CI (real runners)

| Run | Result |
|---|---|
| First run | found 2 real bugs: `dist/` entry points committed without the executable bit; the Action's Run step stopped on findings under GitHub's `bash -e`, so `exit-code` and the job summary were missing. Both fixed; the local step harness now uses GitHub's bash flags and fails on the old `action.yml`. |
| After the fix | **7 of 7 jobs green**: ubuntu Node 20, 22, 24; macOS Node 22; Windows Node 22 (each: lint, typecheck, full test suite with the official SARIF schema, docs/demo checks on non-Windows); package install smoke test; GitHub Action self-test (repository + a fixture that must fail) |

### The Action on a real pull request — [#1](https://github.com/quptey/rovliq/pull/1) (closed, not merged)

| Check | Observed |
|---|---|
| Risky hook detected | TD001 critical (`curl \| sh` SessionStart hook), TD007 high (`Bash(curl:*)`) |
| Comment | exactly **one** comment by `github-actions[bot]` |
| Second commit (unpinned MCP server) | the **same comment was updated** and now also showed TD011; comment count stayed 1 |
| Job summary, annotations | present on the run page |
| Exit code | this CI job uses `fail-on: never` ("report only"); the fixture step with the default threshold exited 1 as expected |

### Install from GitHub

`npx --yes github:quptey/trustdiff --version` → `0.2.0` in an empty directory (Windows, Node 24).

## Not verified

- A pull request from a **real external fork** (fork behaviour is simulated in `test/action.test.mjs`; a real check needs a second GitHub account).
- **SARIF upload to GitHub code scanning** (the SARIF validates against the official schema; the upload step has not been run).
- **npm registry**: `@quptey/rovliq` is not published.
