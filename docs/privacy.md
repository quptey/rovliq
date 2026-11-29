# Privacy and network behaviour

ROVLIQ has no server, no account system and no telemetry. What happens to your data depends on where you run it.

## Local CLI (`rovliq scan`, `rovliq diff`)

- **No telemetry**: no usage counts, crash reports or file names are collected. If telemetry is ever added it will be opt-in and documented here first.
- **No network requests**: the CLI reads files and runs the local `git` binary (plumbing commands only). It does not contact GitHub, npm, MCP servers or any other host.
- **No LLM**: analysis is deterministic pattern matching.
- **No execution**: hooks, MCP commands, tasks, scripts and instructions found in the repository are never run, installed or downloaded.
- **No uploads or downloads of repositories**: ROVLIQ only analyses the directory or git revisions you point it at.
- **Output only where you ask**: `--output`, `--sarif`, `--markdown`, `--json`, or stdout.
- **Secrets are masked**: token-shaped values found in agent config appear as their first characters plus `…[masked]` in every format.

(Installing via `npx --yes github:quptey/rovliq` downloads ROVLIQ itself from GitHub through npm — that is npm's network access, not ROVLIQ's.)

## GitHub Action (`uses: quptey/rovliq@v0`)

- Runs entirely **inside your GitHub Actions runner**, on your checkout.
- May fetch missing git history from your own repository (`git fetch origin …`) when the checkout is shallow.
- Uses the **GitHub REST API** (`GITHUB_API_URL`) with the workflow token to list its own PR comments and create or update one comment. Turn this off with `comment: false`. For fork PRs the comment is skipped.
- Writes the report to the **job summary** and emits **workflow annotations** (visible to anyone who can see the workflow run).
- Writes a **SARIF file** on the runner. It is uploaded to GitHub code scanning **only if your workflow adds** `github/codeql-action/upload-sarif`.
- Sends **nothing to any ROVLIQ-operated service** — none exists.

On public repositories, PR comments, job summaries and annotations are public, like any other CI output. Secrets are masked in all of them.
