# Final launch report — ROVLIQ 0.2.1

Date: 2026-11-30 (UTC 2026-11-29). Every item below was observed; unverified items are listed as such.

## 1. Names

| | Before | After |
|---|---|---|
| Brand | trustdiff | **ROVLIQ** |
| GitHub | `quptey/trustdiff` | **https://github.com/quptey/rovliq** (renamed in place) |
| npm package | `@quptey/trustdiff` (planned) | **`@quptey/rovliq`** (planned, not published) |
| CLI | `trustdiff` | **`rovliq`** (`trustdiff` kept as an alias) |
| GitHub Action | `quptey/trustdiff@v0` | **`quptey/rovliq@v0`** |

Name checks (npm registry, GitHub API): `rovliq` and `@quptey/rovliq` free on npm, `quptey/rovliq` free on GitHub, 0 GitHub repositories named "rovliq". Not a trademark search. Details: [NAMING.md](NAMING.md).

## 2. Repository rename

- Renamed through GitHub settings (not a new repository). Verified after the rename: all 9 commits on `main`, branches `main` and test branches, tags `v0` and `v0.2.0`, release v0.2.0 present.
- `https://github.com/quptey/trustdiff` → **301** to `https://github.com/quptey/rovliq`; `api.github.com/repos/quptey/trustdiff` → 301; `raw.githubusercontent.com/quptey/trustdiff/v0/action.yml` → 200.
- Local git remote set to `https://github.com/quptey/rovliq.git`.

## 3. What changed in code (rename only — no detection logic, rule, severity or Action behaviour changed)

- `package.json`: name `@quptey/rovliq`, version 0.2.1, bins `rovliq` and `trustdiff` → `dist/cli.js`, description, keywords, repository URLs; `package-lock.json` regenerated.
- User-visible strings: reports, help, errors, annotations, PR comment heading say ROVLIQ / `rovliq`; SARIF driver name and JSON `tool.name` are `rovliq`; policy surface kind `rovliq-config`.
- Compatibility kept: `.trustdiff.yml/.yaml/.json` policies still read (`.rovliq.*` first); the Action updates comments carrying the old `<!-- trustdiff-report -->` marker instead of adding a second one; SARIF `partialFingerprints` key `trustdiff/v1` unchanged so code-scanning alerts keep matching. Two tests added for these.
- `action.yml`: name "ROVLIQ AI Agent Security Scanner", SEO description (123 chars); minimum Node.js aligned to **≥ 20** (it checked ≥ 18 while package.json required ≥ 20).
- Docs, examples, workflows, issue templates, landing page, generated rules reference and recorded demos updated. History documents (BUILD_LOG, AUDIT_REPORT, CHANGELOG entries ≤ 0.2.0) keep the old name.
- Two errors introduced by the automated rename were found in review and fixed: a broken `steps.trustdiff.outputs` reference in the example workflow, and a false sentence claiming npm `rovliq` belonged to another project.

## 4. README

New title **"ROVLIQ — AI Agent Security Scanner for Claude Code, MCP & Cursor"** and subtitle; order: problem → what it detects → supported tools → dangerous-change example → how detection works → Quick Start → GitHub Action → common questions ("How do I detect dangerous Claude Code hooks?", "scan MCP server security in a PR", "detect AI agent permission escalation", "dangerous changes in `.claude/settings.json`", "GitHub Action for AI agent security") → configuration → risk levels → demos → platforms → limitations → privacy (local CLI vs GitHub Action) → contributing. All technical content of the previous README retained.

## 5. GitHub SEO metadata (verified via API)

- **Description:** "AI agent security scanner for pull requests. Detect risky Claude Code hooks, MCP server configurations, Cursor rules, AI agent permissions, prompt injection and security policy changes. CLI + GitHub Action."
- **Topics (15):** ai-agent-security, ai-coding-agents, claude-code, claude-code-security, cursor, devsecops, gemini-cli, github-actions, github-copilot, mcp, mcp-security, openai-codex, prompt-injection, pull-request-security, security-scanner.
- **Keywords used in README/docs (only where they describe real features):** AI agent security scanner, AI coding agent security, AI agent configuration security, AI agent permissions / permission escalation, Claude Code security, Claude Code hooks security, Claude Code permissions/settings, MCP security, MCP server security, MCP configuration security, unpinned MCP server, Cursor rules, Codex, Gemini CLI, GitHub Copilot, GitHub Action, pull request security scanner, prompt injection detection, AI agent supply chain security, DevSecOps.

## 6. GitHub search (repository search API, unauthenticated, minutes after the metadata change)

| Query | Total results | ROVLIQ |
|---|---|---|
| `rovliq` | 1 | **#1** |
| `topic:claude-code-security` | 4 | **#3** |
| `claude code hooks pull request` | 19 | **#12** |
| AI agent security scanner | 946 | not in top 100 |
| Claude Code security | 5,873 | not in top 100 |
| Claude Code hooks security | 626 | not in top 100 |
| MCP security scanner | 1,090 | not in top 100 |
| MCP server security | 4,901 | not in top 100 |
| GitHub Action AI security | 581 | not in top 100 |
| Cursor security scanner | 184 | not in top 100 |
| mcp security github action | 220 | not in top 100 |
| AI agent permissions, AI agent configuration security, `topic:mcp-security`, `topic:ai-agent-security` | — | not measured (HTTP 403, anonymous rate limit) |

Reading: the repository is indexed and found by name, topic and specific phrasing. For broad queries GitHub's best-match ranking weighs stars, activity and age; a new repository with 0 stars does not reach the top 100 from metadata alone. Search indexes also lag recent changes. No ranking is promised; no stars, reviews or users were created.

## 7. Local tests (Windows 11, Node 24.12.0)

`npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` — pass. `npm test`: **193 tests, 192 passed, 0 failed, 1 skipped** (symlink e2e test, Windows only). `npm run check` — pass (rules doc current, 5/5 demos, 26 documented commands, SARIF vs official schema). Details: [TEST_REPORT.md](TEST_REPORT.md).

## 8. npm package checks

`npm pack` → `quptey-rovliq-0.2.1.tgz` (44 files). Installed in an empty directory: `rovliq --version` and `trustdiff --version` → 0.2.1; `--help`, `rules` (24 rules), `explain TD034`, `scan` (exit 1 on a risky hook), `diff --base main --format json` (`tool.name: rovliq`), `--format sarif` (valid, driver `rovliq`) — all work. `npx --yes github:quptey/rovliq --version` → 0.2.1; `npx --yes github:quptey/rovliq#v0.2.1 explain TD011` works.

**npm publication: not done.** Missing: an npm account or organisation named `quptey` and an `NPM_TOKEN` repository secret (the release workflow publishes with provenance only when that secret exists).

## 9. GitHub CI

- Rename commit `4ef01ac` on `main`: **7/7 jobs green** (ubuntu Node 20/22/24, macOS Node 22, Windows Node 22, package install, Action self-test).
- Test PR run: 7/7 green.

## 10. The Action on a real pull request — [quptey/rovliq#2](https://github.com/quptey/rovliq/pull/2) (closed, not merged)

| Check | Observed |
|---|---|
| Dangerous hook (`curl … \| sh` SessionStart) | TD001 **critical** |
| Unpinned MCP server (second commit) | TD011 **high** |
| Comments | **one** comment by `github-actions[bot]` with `<!-- rovliq-report -->` and heading "ROVLIQ: what this PR changes…" |
| After the second commit | the **same comment** (id 7263137212) was updated to include TD011; still one comment |
| Checks | all 7 jobs passed (this repository's CI runs the Action with `fail-on: never`; its fixture step with the default threshold exits 1 as designed) |
| `main` | unchanged by the test PR |

Earlier (0.2.0) the job summary and inline annotations were observed on [#1](https://github.com/quptey/rovliq/pull/1); they were not re-inspected for #2.

## 11. Release

- **v0.2.1** created by the release workflow: https://github.com/quptey/rovliq/releases/tag/v0.2.1 (marked pre-release, as all 0.x releases). The release title reads "rovliq v0.2.1"; the workflow now uses "ROVLIQ" for future releases.
- **v0** moved to the v0.2.1 commit (`4ef01ac`); `action.yml` at `quptey/rovliq@v0` resolves and is named "ROVLIQ AI Agent Security Scanner".
- **v0.2.0** unchanged (still points to `881419c`).

## 12. Not verified

- A pull request from a **real external fork** (simulated in tests only; needs a second GitHub account).
- **SARIF upload to GitHub code scanning** (schema-valid; upload step never run).
- `uses: quptey/rovliq@v0` from **another repository's workflow** (this repo's CI runs the Action as `uses: ./`; the `v0` path itself resolves).
- A clean pull request on the renamed repository (the clean-PR path is covered by `test/action.test.mjs`).
- npm registry install (not published).

## 13. Remaining limitations

Unchanged from 0.2.0: rule-based static analysis; does not judge whether an MCP package or shell script is malicious; scripts called by hooks are not followed; TD034 is an English-phrasing tripwire; user-level config out of scope. See [docs/limitations.md](docs/limitations.md).

## 14. Links

- Repository: https://github.com/quptey/rovliq
- Releases: https://github.com/quptey/rovliq/releases
- CI: https://github.com/quptey/rovliq/actions
- Docs: [README](README.md) · [installation](docs/installation.md) · [GitHub Action](docs/github-action.md) · [rules](docs/rules.md) · [privacy](docs/privacy.md) · [limitations](docs/limitations.md)
