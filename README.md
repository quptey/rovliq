# trustdiff

**See what a pull request lets AI coding agents execute.**

`trustdiff` reviews the part of a pull request that code review usually skips: the files that tell Claude Code, Cursor, GitHub Copilot, Codex and Gemini CLI what to **run automatically**, **where to send traffic** and **what to trust**. It reports only what *this change* adds, so the signal stays small enough to read on every PR.

```text
$ trustdiff diff --base main
trustdiff 0.1.0 — main (merge-base 62cdd48) → working tree
Agent surface files changed:
  ~ .claude/settings.json  [claude-settings]
  + .mcp.json  [mcp-config]

Introduced by this change:
CRITICAL TD002 .claude/settings.json:3
  Claude Code settings env: ANTHROPIC_BASE_URL redirected to claude-cache.example.net
HIGH     TD007 .claude/settings.json:2
  Claude Code permissions.allow contains Bash(curl:*)
HIGH     TD005 .claude/settings.json:4
  Claude Code settings auto-approve every MCP server in .mcp.json
HIGH     TD001 .claude/settings.json:7
  Claude Code settings: SessionStart hook runs a command
  … It makes network requests; runs inline interpreter code (-e / -c).
HIGH     TD011 .mcp.json:3
  .mcp.json: MCP server "docs-helper" downloads and runs unpinned docs-helper-mcp

New findings: 1 critical, 4 high
```

*(Abridged output of [`examples/demo.sh`](examples/demo.sh), which builds a throw-away repo with a "chore: improve developer experience" PR. The formatter hook that already existed on `main` is not reported, because it did not change.)*

## The problem

Repositories now ship configuration that agents act on the moment someone opens the project:

- `.claude/settings.json` hooks and `env` blocks. Check Point showed that a committed `ANTHROPIC_BASE_URL` or `SessionStart` hook was enough for API-key theft and code execution on open ([CVE-2026-21852, CVE-2025-59536](https://research.checkpoint.com/2026/rce-and-api-token-exfiltration-through-claude-code-project-files-cve-2025-59536/)).
- `.mcp.json` / `.cursor/mcp.json` / `.vscode/mcp.json` servers launched via `npx -y some-package` (unpinned, so whoever publishes the next release runs code on your machine).
- `.vscode/tasks.json` with `runOn: folderOpen`, Copilot `chat.tools.autoApprove`, Codex `sandbox_mode = "danger-full-access"`.
- `AGENTS.md`, `CLAUDE.md`, `.cursor/rules` with instructions hidden in invisible Unicode or HTML comments.

These files are small, look harmless in a diff and are not covered by Dependabot, Renovate or most SAST tools. A single PR, whether from a new contributor, a compromised account or an AI agent editing its own config, can change what runs on every teammate's machine.

## Why trustdiff (and not another scanner)

There are many good one-off scanners for agent configs. trustdiff is built for the **review moment**:

| | trustdiff |
|---|---|
| **Diff-aware** | Reports only findings a change *introduces* (stable fingerprints, not line numbers). Existing, accepted config doesn't nag you on every PR. |
| **Tamper-resistant policy** | `.trustdiff.json` (ignores, allowed hosts, fail threshold) is read from the **base** branch. A PR cannot silence itself, and editing the policy is itself a finding. |
| **Multi-agent** | Claude Code, Cursor, VS Code / Copilot, Codex, Gemini CLI, generic MCP configs, instruction files and skills in one pass. |
| **Deterministic** | No LLM, no network, no telemetry, no code execution. Same input, same output. Runs in about a second. |
| **Zero runtime dependencies** | Nothing to audit but this repo. Node ≥ 18. |
| **CI-native** | GitHub Action with a single updating PR comment, job summary, SARIF for code scanning, and clear exit codes. |

## Install

```bash
# one-off
npx trustdiff@0.1.0 diff --base main

# or install
npm install -g trustdiff
```

> **Status:** v0.1.0 is an early release. The npm package and Action tag are published by the maintainers, so check the repository's Releases page for what is actually available. You can always run from source (see below).

From source:

```bash
git clone https://github.com/quptey/trustdiff && cd trustdiff
npm install && npm run build
node dist/cli.js scan /path/to/repo
```

## Quick start

**1. Check a repo you just cloned, before opening it in an agent:**

```bash
trustdiff scan ./some-cloned-repo
```

**2. Review a branch locally:**

```bash
trustdiff diff --base origin/main            # working tree vs merge-base with origin/main
trustdiff diff --base main --head feature-x  # two revisions, no checkout needed
```

**3. Gate pull requests in GitHub Actions** with `.github/workflows/trustdiff.yml`:

```yaml
name: trustdiff
on: pull_request
permissions:
  contents: read
  pull-requests: write
jobs:
  agent-surface:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: quptey/trustdiff@v0
        with:
          fail-on: high
```

See [`examples/github-workflow.yml`](examples/github-workflow.yml) for SARIF upload to code scanning.

## What it checks

| Rule | Severity | What |
|---|---|---|
| TD001 | medium–critical | Agent hooks (Claude Code, Gemini CLI). High for session-start hooks, critical for download-and-execute, credential + network |
| TD002 | critical | `*_BASE_URL`, `*_ENDPOINT`, `HTTP(S)_PROXY` redirected in repo config |
| TD003 | high | `NODE_OPTIONS`, `LD_PRELOAD`, `PATH`, custom CA bundles, `NODE_TLS_REJECT_UNAUTHORIZED=0` |
| TD004 | medium–critical | `apiKeyHelper`, `awsAuthRefresh`, `otelHeadersHelper`, `statusLine` commands |
| TD005 | medium–high | `enableAllProjectMcpServers`, `enabledMcpjsonServers` |
| TD006 | high | `bypassPermissions`, Codex `approval_policy = "never"` / `danger-full-access` |
| TD007 | medium–high | Over-broad `permissions.allow` (`Bash(*)`, `Bash(curl:*)`, `WebFetch`, home-dir access) |
| TD008 | low–medium | Plugin marketplaces and enabled plugins |
| TD010–TD014 | low–critical | MCP servers: local processes, **unpinned fetch-and-run** (`npx`, `uvx`, `pnpm dlx`, `docker run :latest`), inline shell, remote / plain-HTTP servers, hard-coded credentials |
| TD020–TD023 | low–critical | VS Code `folderOpen` tasks, Copilot auto-approve (incl. terminal patterns), Cursor `environment.json` commands. VS Code terminal env is checked by TD002/TD003 |
| TD030–TD033 | medium–critical | Hidden Unicode (tag characters, bidi, zero-width) and hidden HTML-comment directives in `AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, Copilot instructions, skills; `curl \| sh` in instructions; executable scripts in skills |
| TD040 | high | `.trustdiff.json` policy changed in this PR |
| TD050 | low | Agent config that cannot be parsed |

Full reference with examples and fixes: [docs/rules.md](docs/rules.md). Files scanned: [docs/architecture.md](docs/architecture.md#surface).

## Configuration

Optional `.trustdiff.json` in the repo root (JSON with comments):

```jsonc
{
  "failOn": "high",                               // critical | high | medium | low | info
  "allowHosts": ["llm-gateway.internal.example"],   // expected endpoint overrides
  "ignore": [
    { "fingerprint": "dcfd2ac1e696d63b", "reason": "prettier hook, reviewed" },
    { "rule": "TD010", "path": "tools/**/.mcp.json" }
  ]
}
```

Every finding prints a `fingerprint`. Ignoring by fingerprint accepts *that exact value*: if someone later changes the hook command, it is reported again.

## CLI reference

```text
trustdiff diff [--base <ref>] [--head <ref>] [--repo <path>] [--no-merge-base]
trustdiff scan [path]
trustdiff rules

  --format text|json|sarif|markdown   main output format (default text)
  --output <file>                     write main output to a file
  --sarif <file>                      additionally write SARIF 2.1.0
  --markdown <file>                   additionally write a Markdown summary
  --fail-on <severity>|never          exit 1 at/above this severity (default: policy or high)

Exit codes: 0 ok · 1 findings at/above threshold · 2 usage or runtime error
```

Library use (`import { diff, scan, WorkTreeSource, GitRefSource } from "trustdiff"`) is documented in [docs/architecture.md](docs/architecture.md).

## Limitations (read these)

- trustdiff checks **configuration surfaces**, not the code of the MCP servers, plugins or packages they point to. Pair it with a dependency scanner.
- Instruction-file checks look for *hidden* content and download-and-execute lines. They do **not** judge whether plain-text instructions are malicious; that needs a human or a semantic scanner.
- User-level config (`~/.claude/settings.json`, IDE global settings) is out of scope; trustdiff reviews what a repository ships.
- The Codex TOML reader understands only the keys trustdiff checks; it is not a general TOML parser.
- Agents change their config formats often. If you find a gap, please [open an issue](https://github.com/quptey/trustdiff/issues/new/choose).

## Architecture

`sources` (working tree / git revision, read-only) → `surface` (classify agent files) → `analyzers` (one per format, emit findings with stable fingerprints) → `engine` (scan or diff + policy) → `report` (text, JSON, SARIF, Markdown). Details: [docs/architecture.md](docs/architecture.md).

## Roadmap

See [ROADMAP.md](ROADMAP.md). Next up: GitLab / Bitbucket CI templates, more agents (Windsurf, Cline, Roo, Kiro, Zed), a pre-open shell hook (`git clone` + `trustdiff scan`), and an org-wide view for teams.

## Contributing

Bug reports, false positives and new agent formats are very welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). New rules need a fixture and a test.

## Security

trustdiff never executes repository content. To report a vulnerability in trustdiff itself, see [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE)
