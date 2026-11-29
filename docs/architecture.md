# Architecture

```
            ┌──────────── FileSource ────────────┐
            │ WorkTreeSource   (scan: filesystem)│
            │ GitWorkTreeSource(diff head: git   │
            │                   ls-files view)   │
            │ GitRefSource     (git objects,     │
            │                   batched cat-file)│
            └──────────────┬─────────────────────┘
                           │ listFiles / info / read
                    surface.ts  classify by path → SurfaceFile[]
                           │    (symlinks resolved inside the repo,
                           │     oversize / binary marked "skipped")
                           ▼
              analyzers/   index.ts   per-kind JSON/TOML/Markdown analysis
                           common.ts  command risk, env, MCP, hooks, secrets, emit()
                           text.ts    instructions (Unicode, comments, directives)
                           codex.ts   TOML subset
                           pair.ts    base↔head comparison (TD009)
                           │
                           ▼  Finding { ruleId, severity, file, line?, key, evidence, fingerprint, … }
                    engine.ts  scan(): all findings
                               diff(): changed files only → introduced / resolved,
                                       renames, "modified" annotation, TD040
                               policy: overrides + allowlist → suppressed (with reason)
                           │
                           ▼
                    report.ts  text · markdown · SARIF     (JSON = the result object)
                    cli.ts     argument parsing, base resolution, exit codes
                    action.ts + github.ts   annotations, PR comment (Action only)
```

## Key decisions

- **Zero runtime dependencies.** The Action runs the committed `dist/` directly, and a security tool should not pull a dependency tree into every CI run. JSONC, the TOML subset and the YAML policy subset are small purpose-built readers with strict failure modes.
- **No execution, ever.** Analysers treat every value as text. The only subprocess is `git` (argument arrays, `core.fsmonitor=false`, prompts disabled, timeouts).
- **Fingerprints, not line diffs.** `sha256(ruleId, file, logical key, normalised evidence)` truncated to 16 hex chars. Re-ordering keys, re-formatting JSON or moving lines produce identical fingerprints; changing a value produces a new one. Evidence that is an object is serialised with sorted keys.
- **"Modified" vs "added".** If exactly one base finding of the same rule sits at the same logical key (e.g. `mcpServers.db`), the new finding is marked `modified` and carries the previous evidence.
- **Pair rules.** Some risks only exist as a *difference* (a deny rule deleted). `analyzePair(base, head)` runs on modified and deleted files.
- **Skipped is not clean.** Oversized, binary, unparsable and outward-pointing symlinked agent files produce TD050 instead of disappearing.
- **Lines only when unambiguous.** A line number is reported only when the located text occurs exactly once in the file.
- **Policy from base.** `cli.ts` loads the policy from the base `FileSource`; `engine.diff` reports policy changes (also for custom `--config` paths).

## Adding a rule

1. Add metadata to `src/rules.ts` (id, name, category, severity, description, remediation).
2. Emit it from an analyser with `emit(ctx, { ruleId, severity, title, detail, evidence, key, locate })`. Choose a `key` that identifies the logical item, not its position.
3. Add positive, negative and edge cases to `test/rules.test.mjs` (the last test fails if a rule has no test).
4. Add detection/false-positive notes to `scripts/gen-rules-doc.mjs` and run it.

## Adding an agent file

Add a matcher in `src/surface.ts` (`kind`, `agent`, path test), an analyser branch in `analyzers/index.ts`, a `classify` test, and a row in the README table.
