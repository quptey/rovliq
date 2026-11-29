# Naming check

Checked 2026-11-29 from the public npm registry and the GitHub REST API (unauthenticated).

## Findings

| Item | Result |
|---|---|
| GitHub `quptey/trustdiff` | **Free** (HTTP 404 at the time of checking); the account `quptey` exists |
| npm `trustdiff` (unscoped) | **Taken** — version 0.2.0 by another author, repository `github.com/nikhilcybrosys/trustdiff`: *"Flag trust changes in lockfile diffs: provenance downgrades, new publishers, new install scripts."* |
| npm `@quptey/trustdiff` | Free (404). Publishing requires an npm user or organisation named `quptey` |
| Other GitHub repos named trustdiff | 8 results, including `vahapogut/trustdiff` (dependency trust regressions), `nikhilcybrosys/trustdiff` (lockfile diffs), `duliangkuan/trustdiff` (Claude Code skill reviewing AI-generated diffs), `zaid20091-art/trustdiff` (evidence-first verification of code changes) |

## Assessment

The name causes **real confusion in the security / supply-chain space**: two of the existing projects are also "trust changes in a diff" tools, and one of them owns the npm name. A user who runs `npx trustdiff` today gets that other tool. This project must never document `npx trustdiff` or publish under someone else's name.

## Decision for 0.2.0 (reversible)

- Keep the **GitHub repository and Action name** `quptey/trustdiff` (free, and the Action is addressed by `owner/repo`, so there is no collision).
- Use the **scoped npm package `@quptey/trustdiff`** (binary `trustdiff`) — only after the founder creates/confirms the npm account `quptey`. Until then, documented installs are the Action, `npx github:quptey/trustdiff`, and from source.
- Do not publish to npm until the rename question below is decided.

## Recommended: rename before wide launch

A distinct name avoids the collision permanently and makes search/SEO work. Candidates checked on 2026-11-29 (npm unscoped name free; GitHub repositories with that name):

| Name | npm | GitHub repos with the name | Notes |
|---|---|---|---|
| **agentpermdiff** | free | 0 | descriptive: "permission diff for agents" |
| **agent-surface-diff** | free | 0 | matches the core concept (agent execution surface) |
| **agentcapdiff** | free | 1 | "capability diff"; short |
| **hookdiff** | free | 1 | memorable, but undersells MCP / permissions |
| **trustsurface** | free | 1 | keeps "trust"; less collision with "trustdiff" |

My recommendation: **agent-surface-diff** (CLI alias `asd` is too generic, keep `agent-surface-diff` / short binary `asdiff`) or **agentpermdiff**. Renaming touches: `package.json` name/bin, `action.yml` name, README/docs URLs, `src/report.ts` `REPO_URL`, `src/cli.ts` docs URL, SARIF `informationUri`, issue templates, workflows. All are covered by a search for `quptey/trustdiff` and `trustdiff`. Domain and social handles were not checked (not needed for an OSS CLI).

**Decision owner:** the founder. Until a decision is made, the code stays `trustdiff`.
