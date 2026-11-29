# Audit report — trustdiff 0.1.0 (as received)

Audit date: 2026-11-29/30. Input: `trustdiff-0.1.0.zip` with 5 local commits (`b365ff9` … `d23466b`), never pushed. Method: read every source file, ran the build and tests, ran the CLI on real temporary git repositories and hostile inputs, compared claims in README/BUILD_LOG with behaviour. The README was not taken as evidence.

## Verified claims

| Claim | Result |
|---|---|
| 35 tests pass | **True** — 35/35 on Windows 11, Node 24.12 (`npm test`) |
| Typecheck passes | True |
| 22 rules exist and have tests | True, but tests covered mainly positive cases; several rules had no negative or edge tests |
| CLI works on real repositories | True for `scan`, `diff`, `rules` |
| Base-branch detection | True (`origin/$GITHUB_BASE_REF`, `origin/main`, `main`, …), merge-base used |
| Policy read from base | True |
| PR comment updates instead of duplicating | Logic present in `action.yml` (gh CLI); never executed anywhere |
| SARIF works | Produced valid-looking SARIF; never validated against the schema |
| Published to GitHub / npm | **No.** Repository did not exist; npm name `trustdiff` belongs to another project |

## Bugs found (all fixed in 0.2.0)

| # | Severity | Bug |
|---|---|---|
| 1 | **critical (evasion)** | Symlinked agent files were skipped by the working-tree reader; in diff mode a symlinked `.claude/settings.json` appeared as **deleted** and its target was never analysed |
| 2 | **critical (evasion)** | Agent files over 1 MB, or containing a NUL byte, were silently skipped — a PR could pad a malicious config to hide it |
| 3 | high | Git blobs larger than the `maxBuffer` (64 MB) made reads fail silently (file treated as missing) |
| 4 | high | Removed restrictions (deleted `deny` rules, disabled sandbox, deleted settings file) were not detected at all |
| 5 | high | MCP `command: "npx -y pkg"` (no `args`) bypassed unpinned-package detection |
| 6 | medium | SARIF always emitted `startLine: 1` when the line was unknown (fabricated location) |
| 7 | medium | Line numbers used the first textual occurrence, which can point at the wrong place |
| 8 | medium | Action could be made to PATCH a comment planted by another user (marker match only); with `continue-on-error` this silently prevented the real comment |
| 9 | medium | Fork PRs: comment step failed with 403 instead of a clear notice |
| 10 | medium | False positive: `process.env.X` treated as reading a `.env` file (credential access → high) |
| 11 | medium | False positive: TD031 fired on any HTML comment containing "token", "secret", "curl" (e.g. TODO notes) |
| 12 | medium | False positive: emoji ZWJ sequences and Persian/Indic ZWNJ reported as hidden characters |
| 13 | medium | False positive: `*_BASE_URL: "${VAR}"` (developer's own env) reported as critical redirection |
| 14 | low | `rm -rf ~/` and `rm -rf /*` not recognised as destructive |
| 15 | low | `bash ./server.sh` labelled "inline shell script" (TD012) |
| 16 | low | TD008 fingerprint depended on JSON key order |
| 17 | low | `npm run build` used `chmod`, failing on Windows; `node --test test/*.test.mjs` relies on shell globbing (fails in cmd.exe) |
| 18 | low | `git ls-tree` without `--full-tree`, and `diff` run from a subdirectory, mixed path roots |
| 19 | perf | One `git show` process per base file (≈10 s for 300 agent files on Windows) |

Found during 0.2.0 development by the new tests (also fixed): exfiltration directive downgraded to "documentation" because the URL contained the word "example".

## Missing functions (implemented in 0.2.0)

`scan --base`, `--strict`, `--config`, `explain`; YAML policy with per-rule settings and an allowlist requiring reasons, with expiry; suppressed findings shown with reasons; rename detection; changed-vs-added findings with the previous value; git-ignored files excluded from diffs; Cursor hooks; more instruction-file locations; context-aware injection directives (TD034); removed restrictions (TD009); remediation text for every finding; PASSED/FAILED result; JSON schema; Action inputs `sarif`, `config`, `annotations`; annotations; comment pagination and size limit; release workflow.

## Security issues in the tool itself

- (fixed) Evasion bugs 1–3 above.
- (fixed) Comment hijack (8).
- (hardened) `git` now runs with `core.fsmonitor=false`, `GIT_TERMINAL_PROMPT=0`, timeouts; refs containing `..` rejected.
- (checked, OK) No `eval`, no shell, no network in the CLI; inputs to `action.yml` passed through env, not interpolated. Now enforced by `scripts/lint.mjs`.

## Technical debt (remaining)

- Hand-written parsers (JSONC, TOML subset, YAML subset) — deliberate (zero dependencies) but need fuzzing beyond the current hostile-input tests.
- `dist/` committed — required by the composite Action; CI checks it is current.
- Text-pattern command analysis; no shell tokenizer.
- Codex TOML subset does not handle multi-line arrays.

## Rule audit

| Rule | 0.1.0 state | Action |
|---|---|---|
| TD001 hooks | OK | Cursor hooks added; tests: empty command, malformed, order |
| TD002 endpoints | FP on `${VAR}` | fixed; negative tests |
| TD003 exec env | OK | negative tests |
| TD004 helpers | OK | whitespace-only value test |
| TD005 auto-approve MCP | OK | negative tests |
| TD006 bypass | missing `acceptEdits` | added (medium) |
| TD007 broad allow | missing `additionalDirectories` | added |
| TD008 plugins | order-dependent fingerprint | fixed |
| TD009 | did not exist | new: removed restrictions |
| TD010–TD013 MCP | string-command bypass, TD012 mislabel | fixed |
| TD014 secrets | OK | negative test with variable reference |
| TD020, TD021, TD023 | OK | negative tests |
| TD030 Unicode | FP on emoji / Persian | fixed |
| TD031 comments | FP on TODO notes | narrowed |
| TD032 skill scripts | OK | tests |
| TD033 curl-pipe | FP on negated sentences | negation handling |
| TD034 | did not exist | new: context-aware directives |
| TD040 policy | OK | now also for YAML and custom `--config` paths; cannot be disabled/allowlisted |
| TD050 unanalysable | parse errors only | now oversize, binary, symlinks |

## Priority of fixes (as executed)

1. Evasion bugs (1–3) and removed-restriction detection (4) — they make the core promise false.
2. False positives (10–13) — they make developers ignore the tool.
3. Action correctness (8, 9, comment tests) and SARIF correctness (6, 7).
4. Configuration/allowlist, reports, docs.
5. Performance (19), Windows build (17).
