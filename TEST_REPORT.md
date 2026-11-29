# Test report — trustdiff 0.2.0

Actual results, run on 2026-11-30. Environment: **Windows 11 Home, Node.js 24.12.0, git 2.55.0.windows.5**. Linux, macOS and Node 20/22 have **not** been run yet: they are configured in `.github/workflows/ci.yml` and will run on the first push (the repository is not on GitHub yet — see RELEASE_REPORT.md). Docker was not available locally.

## Summary

| Check | Command | Result |
|---|---|---|
| Lint (security invariants + hygiene) | `npm run lint` | pass — 19 source files, 34 text files |
| Typecheck | `npm run typecheck` | pass |
| Build | `npm run build` | pass (Windows; the old `chmod` build failed on Windows and was fixed) |
| Tests | `npm test` | **191 tests: 190 passed, 0 failed, 1 skipped** |
| Rules doc current | `node scripts/gen-rules-doc.mjs --check` | pass |
| Demo scenarios | `node examples/run-demos.mjs --check` | 5/5 produce the expected exit codes and rules, outputs match the recorded files |
| Documented commands | `node scripts/check-docs.mjs` | 24 commands found in README/docs, 20 run (0 failed), 4 skipped because they contain placeholders |
| Package install | `npm pack` + `npm install <tgz>` + `npx trustdiff --version / rules` | pass (Windows, Node 24) |
| SARIF schema | official OASIS `sarif-schema-2.1.0.json` via `SARIF_SCHEMA` | pass |

## By file

| File | What it covers | Tests | Pass | Fail | Skip |
|---|---|---|---|---|---|
| `test/rules.test.mjs` | per-rule matrix: positive + negative for every rule; for 29 JSON cases also formatting/minified, reversed field order, JSONC comments, malformed, empty (`""`, `{}`, `[]`, `null`) and >600 KB files; Codex TOML; Markdown rules incl. Unicode (Cyrillic, CJK, emoji ZWJ, Persian ZWNJ, BOM); TD009 removal semantics; TD040; TD050 oversize/binary/symlink; "every rule has a test" | 126 | 126 | 0 | 0 |
| `test/unit.test.mjs` | JSONC, classification, pinning, command risk, masking, analyzers, line numbers, diff semantics, policy tamper resistance, reports, Markdown escaping, linear-time regressions (from 0.1.0, updated) | 28 | 28 | 0 | 0 |
| `test/config.test.mjs` | YAML subset (supported/rejected features with line numbers, nesting limit), policy validation, allowlist reasons/expiry, rule overrides, suppression listing, legacy JSON, lookup order, path traversal | 5 | 5 | 0 | 0 |
| `test/cli.test.mjs` | version/help, usage errors and option injection, exit codes, SARIF/Markdown files, policy from base, scan, invalid policy (from 0.1.0) | 7 | 7 | 0 | 0 |
| `test/e2e.test.mjs` | built CLI on real temp git repos: `scan --base` = `diff`, JSON shape, **never executes analysed content**, working tree vs HEAD (untracked, git-ignored), nested dirs, renames, deletions, changed commands, policy from base with allowlist expiry, `--strict`/`--fail-on`/output files, Unicode/space/quote paths and 30-level nesting, symlinks, oversize, git errors, non-git dirs, `GITHUB_BASE_REF`, `rules`/`explain`, shallow clone without merge-base | 11 | 10 | 0 | 1 |
| `test/action.test.mjs` | comment client vs. mock GitHub API (create → update → no-op, pagination over 250 comments, planted look-alike comment ignored, skipIfNew, 403, invalid input, body limit), annotation escaping; **the shell steps of `action.yml` executed with bash** in a simulated Actions environment: risky PR, existing comment updated not duplicated, clean PR (no comment) and stale comment refresh, fork PR | 9 | 9 | 0 | 0 |
| `test/schema.test.mjs` | JSON reports vs `schema/report.schema.json` (Ajv 2020, strict); SARIF vs official schema; SARIF lines only when known, fingerprints, rule metadata, reported lines point at the right text | 3 | 3 | 0 | 0 |
| `test/perf.test.mjs` | hostile inputs (unclosed comments ×50k, 400 KB lines, 100k brackets, 200k zero-width chars, 20k allow rules, huge TOML arrays) each < 3 s; repository with 5,000 source files and 300 agent files | 2 | 2 | 0 | 0 |

**Skipped:** `e2e: symlinked agent config …` on Windows (creating symlinks requires Developer Mode/admin). The same logic is covered by an in-memory symlink test in `rules.test.mjs`, which passed; the real-filesystem version will run on Linux/macOS CI.

## Performance (measured)

| Scenario | Result |
|---|---|
| `diff --base main`, 5,000 source files + 300 agent files | 0.9–2.0 s (varies with machine load), was ≈10 s before batching git reads |
| `scan`, same repository | 0.7–1.5 s |
| Worst hostile input | all < 3 s budget |

## Failures found and fixed during testing

| Found by | Problem | Fix |
|---|---|---|
| rules matrix (field order) | TD008 fingerprint changed when JSON keys were reordered | key-sorted evidence |
| TD034 tests | exfiltration directive downgraded because the URL contained "example" | URLs removed before the "documentation" check |
| e2e (Windows) | test used `"` in a file name (invalid on Windows) | platform-specific name |
| action tests | harness deadlock (synchronous child process blocked the in-process mock server) | async step runner (test-only issue) |
| old suite | TD050 severity expectation | intentional change (parse errors are medium) |

## Not tested yet (honest gaps)

- Linux and macOS, Node 20 and 22: configured in CI, not yet run.
- The Action on a **real** GitHub pull request (comment, summary, SARIF upload, fork PR): simulated locally; the `action` CI job and a real test PR are needed after the repository is published.
- `npx --yes github:quptey/trustdiff`: needs the public repository.
- npm registry install: not published.
