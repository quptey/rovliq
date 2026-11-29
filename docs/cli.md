# CLI reference

```text
trustdiff scan [path] [options]             Everything risky in the agent config of a directory
trustdiff scan --base <ref> [options]       Only what changed since <ref> (same as "diff")
trustdiff diff [--base <ref>] [options]     Only findings introduced by a change
trustdiff rules [--format json]             List rules
trustdiff explain <rule-id>                 Explain one rule
```

## Modes

### `scan` — the whole tree

Walks the directory (default `.`), finds agent files, reports every finding. Symbolic links are listed but not followed while walking; a link to an agent file inside the directory is analysed through its target, a link pointing outside is reported (TD050). Git-ignored files **are** included (a personal `.claude/settings.local.json` is real exposure for the person running the scan). Works outside git repositories.

```bash
trustdiff scan
trustdiff scan path/to/repo --format json --output report.json
```

### `diff` / `scan --base` — only what a change adds

Compares a base revision with the head (default: the working tree) and reports findings present in head but not in base, plus restrictions removed (TD009) and policy changes (TD040).

```bash
trustdiff diff --base main              # branch vs main (merge-base)
trustdiff scan --base main              # identical
trustdiff diff --base HEAD              # uncommitted + untracked changes
trustdiff diff --base v1.2.0 --head v1.3.0
trustdiff diff --base origin/main --no-merge-base
```

- **Base default:** `origin/$GITHUB_BASE_REF`, `$GITHUB_BASE_REF`, `origin/main`, `main`, `origin/master`, `master` (first that exists).
- **Merge-base:** by default the comparison starts at `git merge-base <base> <head>`, so commits on main after you branched are not attributed to you. In a shallow clone without a merge-base, trustdiff warns and compares against the base tip.
- **Head = working tree:** tracked and untracked files as git sees them (`git ls-files --cached --others --exclude-standard`), so git-ignored local settings are not counted as part of your change.
- **Head = revision (`--head`):** read from git objects without checkout.
- **Renames** with identical content are shown as renamed and introduce nothing. **Deleted** agent files are listed; deleting a settings file that had `deny` rules reports TD009.
- **Changed values** (a server's command, a hook) are marked `(changed)` and show the previous value.

## Options

| Option | Meaning |
|---|---|
| `--base <ref>` | base revision (see defaults above) |
| `--head <ref>` | head revision (default: working tree) |
| `--repo <path>` | repository (default: current directory; the git top-level is used) |
| `--no-merge-base` | compare against the base tip |
| `--format <f>` | `text` (default), `json`, `sarif`, `markdown` |
| `--output <file>` | write the main report to a file (no colours) |
| `--sarif <file>` / `--markdown <file>` / `--json <file>` | additionally write that format |
| `--config <file>` | policy path relative to the repository root; read from the **base** revision in diff mode |
| `--fail-on <sev>` | `critical`, `high`, `medium`, `low`, `info`, `never` (default: policy `failOn`, else `high`) |
| `--strict` | same as `--fail-on low`; cannot be combined with `--fail-on` |
| `--no-color` | disable ANSI colours (also `NO_COLOR=1`; colours are only used on a TTY) |
| `-h`, `--help` / `-v`, `--version` | help / version |

Revisions are validated (`[A-Za-z0-9._/~^@{}:-]`, no leading `-`, no `..`) before they reach git, and git is always invoked with an argument array, never through a shell.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | passed: nothing at or above the threshold (or `--fail-on never`) |
| 1 | findings at or above the threshold |
| 2 | usage error, invalid policy, git error (e.g. base not found, not a git repository) |

## Output formats

- **text** — summary, changed files, findings with *why it matters*, evidence, previous value, fix, fingerprint, suppressed findings with reasons, policy warnings, and `Result: PASSED/FAILED`.
- **markdown** — the PR comment / job summary. Starts with `<!-- trustdiff-report -->` (the Action uses it to find and update its own comment). Hostile evidence is escaped so it cannot break the table, inject HTML or @-mention people.
- **json** — see [schema/report.schema.json](../schema/report.schema.json). `mode` is `scan` or `diff`.
- **sarif** — SARIF 2.1.0; see [github-action.md](github-action.md#sarif--code-scanning).

## Examples

```bash
# CI without the GitHub Action (any CI system)
trustdiff diff --base "origin/$TARGET_BRANCH" --markdown trustdiff.md --sarif trustdiff.sarif

# Local pre-push check
trustdiff scan --base main --strict

# Explain a finding
trustdiff explain TD009
```
