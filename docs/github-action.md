# GitHub Action

## Minimal setup

```yaml
# .github/workflows/rovliq.yml
name: rovliq
on:
  pull_request:

permissions:
  contents: read
  pull-requests: write

jobs:
  rovliq:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
      - uses: quptey/rovliq@v0
```

`quptey/rovliq@v0` is a moving major tag created by the release workflow; for maximum supply-chain safety pin a release commit SHA instead (`uses: quptey/rovliq@<sha> # v0.2.0`).

## What happens on each run

1. **Base revision** — `inputs.base` if set; otherwise the PR's base commit (`github.event.pull_request.base.sha`); for `push` events the previous commit (`github.event.before`); otherwise the whole tree is scanned. If the checkout is shallow, the Action fetches the missing history (`--depth 200`). If the base still cannot be found it warns and falls back to a full scan.
2. **Analysis** — `rovliq diff --base <base>` (or `scan .`) with the policy read from the base revision.
3. **Job summary** — the Markdown report is appended to `$GITHUB_STEP_SUMMARY`.
4. **Annotations** — up to 50 findings become inline `error`/`warning`/`notice` annotations (values are escaped so file content cannot inject workflow commands).
5. **PR comment** — one comment, identified by the `<!-- rovliq-report -->` marker (comments written as `<!-- trustdiff-report -->` before the rename are updated too) **and** the comment author (default `github-actions[bot]`), is created or updated. It is not created for PRs that do not touch agent files; an existing comment is updated so stale findings disappear. Comments over GitHub's 65,536-character limit are truncated with a pointer to the job summary.
6. **Exit code** — the step fails when findings reach `fail-on`; output `exit-code` is `0`, `1` or `2`.

## Inputs

| Input | Default | Description |
|---|---|---|
| `base` | `""` | base revision; see above |
| `fail-on` | `""` | `critical` \| `high` \| `medium` \| `low` \| `info` \| `never`; default: policy `failOn`, else `high` |
| `comment` | `true` | post/update the PR comment (needs `pull-requests: write`) |
| `sarif` | `true` | write a SARIF file |
| `sarif-file` | `rovliq.sarif` | SARIF path (relative to `working-directory`) |
| `config` | `""` | policy path relative to the repository root; read from the base revision |
| `annotations` | `true` | emit inline annotations |
| `working-directory` | `.` | repository directory |
| `github-token` | `${{ github.token }}` | token for the PR comment |

## Outputs

| Output | Description |
|---|---|
| `exit-code` | `0` passed, `1` findings at or above `fail-on`, `2` error |
| `findings` | number of new findings |
| `sarif-file` | SARIF path (empty when `sarif: false`) |
| `json-file`, `markdown-file` | paths of the JSON and Markdown reports in `$RUNNER_TEMP` |

## SARIF / code scanning

```yaml
permissions:
  contents: read
  pull-requests: write
  security-events: write

steps:
  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    with:
      fetch-depth: 0
  - uses: quptey/rovliq@v0
    id: rovliq
  - uses: github/codeql-action/upload-sarif@915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5
    if: always() && steps.rovliq.outputs.sarif-file != ''
    with:
      sarif_file: ${{ steps.rovliq.outputs.sarif-file }}
      category: rovliq
```

`if: always()` matters: the ROVLIQ step fails when it finds something, and you still want the upload. Code scanning on private repositories requires GitHub Advanced Security / Code Security.

## Pull requests from forks

For `pull_request` events from forks, GitHub gives the workflow a **read-only** `GITHUB_TOKEN` and no secrets. ROVLIQ does not try to work around this:

- the comment step detects the fork (`head.repo.full_name != github.repository`) and skips with a notice;
- the full report is in the **job summary** and the logs, annotations still appear, and the check still passes or fails.

Do **not** switch to `pull_request_target` to get comments on forks unless you understand the risk: that event runs with a write token and secrets. ROVLIQ itself never executes PR content, but other steps in such a workflow might. If you do use `pull_request_target`, check out the PR head explicitly and keep ROVLIQ the only step that touches it.

## Permissions

| Permission | Needed for |
|---|---|
| `contents: read` | checkout |
| `pull-requests: write` | the PR comment (optional; without it the comment step only warns) |
| `security-events: write` | SARIF upload (optional) |

The Action itself uses no third-party actions and no secrets.

## Requirements and data flow

- Runner with **bash and Node.js ≥ 20** (GitHub-hosted runners qualify; the Action fails with a clear error otherwise).
- Network use: `git fetch` from your own repository for shallow checkouts, and the GitHub API for the PR comment. Job summary, annotations and the SARIF file stay in GitHub Actions; SARIF goes to code scanning only with an explicit `upload-sarif` step. Nothing is sent to a ROVLIQ server. See [privacy.md](privacy.md).

## Migrating from `quptey/trustdiff`

The repository was renamed; `uses: quptey/trustdiff@v0` keeps working through GitHub's redirect, but switch to `uses: quptey/rovliq@v0`. Existing trustdiff PR comments are updated in place, and `.trustdiff.yml` policies are still read.

## Other CI systems

Use the CLI directly:

```bash
git fetch origin main
npx --yes github:quptey/rovliq diff --base origin/main --markdown rovliq.md --sarif rovliq.sarif
```

## Testing

`test/action.test.mjs` executes the shell steps of `action.yml` with bash in a simulated Actions environment against a mock GitHub API: risky PR, update-not-duplicate, clean PR, stale comment refresh, fork PR, permission errors, comment-body limits, annotation escaping. The `action` job in `.github/workflows/ci.yml` runs the Action from the repository on GitHub-hosted runners.
