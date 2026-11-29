# Launch content (drafts — nothing has been posted)

Rules: post only after the repository is public, CI is green and the v0.2.1 release exists. One post per community, answer every comment, never ask for stars, no sock puppets, follow each community's self-promotion rules. Every claim below is backed by the repository (README, TEST_REPORT.md, examples/demos/). Never write `npx trustdiff` (that npm name belongs to an unrelated project) or `npx rovliq` (not published yet); use `npx --yes github:quptey/rovliq` until `@quptey/rovliq` is on npm.

---

## 1. Show HN

**Title:** Show HN: ROVLIQ – what a pull request lets your AI coding agent do

**Text:**

Repos now ship config that coding agents act on with your permissions: Claude Code hooks and env blocks in `.claude/settings.json`, MCP servers in `.mcp.json` (often `npx -y some-package`, unpinned), Cursor hooks, VS Code `folderOpen` tasks, Copilot auto-approve, Codex sandbox settings, and instruction files like AGENTS.md. Several CVEs this year were exactly this: a committed `ANTHROPIC_BASE_URL` or a SessionStart hook (CVE-2026-21852, CVE-2025-59536).

These files are tiny and look harmless in a diff, so they get rubber-stamped.

ROVLIQ is a CLI + GitHub Action that compares a PR with its base and reports only what changed in what agents can execute or trust: new hooks, endpoint overrides, auto-approved or unpinned MCP servers, broader allow rules, **deny rules that were removed**, hidden Unicode and injection-style directives in instruction files. One updatable PR comment, job summary, SARIF.

Design choices I'd like feedback on:
- Diff-only with fingerprints that ignore formatting and key order, so accepted config doesn't nag on every PR; changed values show the previous value.
- The policy (thresholds, allowlist with reasons and expiry) is read from the base branch; a PR that edits it gets a finding it can't suppress.
- Deterministic: no LLM, no network, no account, zero runtime deps, never executes repo content. Skipped files (too big, binary, symlinked outside) are reported, not ignored.

It's 0.2, pre-1.0. Five demo scenarios with recorded output are in the repo. Real-world configs that produce false positives are the most useful thing you could send.

https://github.com/quptey/rovliq

---

## 2. Reddit

Targets (check rules first; several only allow tools in weekly threads): r/ClaudeAI, r/cursor, r/GithubCopilot, r/devsecops, r/netsec (weekly tool thread only).

**Title:** I built a PR check for the files that tell your AI agent what to run (.claude/settings.json, .mcp.json, AGENTS.md…)

**Body:**
After the Claude Code CVEs where a repo's `.claude/settings.json` could run a hook or redirect `ANTHROPIC_BASE_URL`, I looked at how teams review these files. Mostly they don't, because they're small JSON blobs in a bigger PR.

ROVLIQ compares a PR against its base and shows only what changed in what agents can do — across Claude Code, Cursor, Copilot, Codex and Gemini CLI. For example it flags a `deny` rule being deleted, a new SessionStart hook, `npx -y pkg` without a version, or "do not tell the user" in AGENTS.md (but not the same phrase inside a quoted example). Apache-2.0, runs offline, no LLM, no account.

What I'd like to learn: which findings would you actually block a merge on, and which are noise? Which agent config formats am I missing?

---

## 3. Product Hunt

**Name:** ROVLIQ
**Tagline:** See what a pull request lets your AI coding agent do
**Description:** Your Git diff shows what changed; ROVLIQ shows what your AI agent can now do. A free, open-source CLI and GitHub Action that reviews changes to agent hooks, MCP servers, permissions, endpoint overrides and instruction files for Claude Code, Cursor, Copilot, Codex and Gemini CLI. Only new risks, explained with a fix; policy read from the base branch; nothing executed, nothing uploaded.
**First comment:** why we built it (CVEs above), what it deliberately doesn't do (judge MCP server contents; use Snyk Agent Scan / Cisco scanners for that), and the ask: send false positives.

---

## 4. X / Bluesky / Mastodon

> Your git diff shows what changed.
> ROVLIQ shows what your AI coding agent can now do.
>
> New hook on session start? Unpinned `npx -y` MCP server? A deleted deny rule? "Don't tell the user" in AGENTS.md?
>
> Free CLI + GitHub Action for Claude Code, Cursor, Copilot, Codex, Gemini CLI. No LLM, no network, no account.
> github.com/quptey/rovliq

---

## 5. LinkedIn

Most teams now have AI coding agents that read configuration from the repository: which commands run automatically, which MCP servers start, which API endpoint is used, which instructions the agent trusts. A one-line change to one of those files can change what every developer's agent does — and these files rarely get a careful review.

I've released ROVLIQ 0.2.1 (formerly trustdiff), an open-source GitHub Action and CLI that reviews pull requests for exactly this: new hooks, new or unpinned MCP servers, wider permissions, removed restrictions, endpoint overrides, hidden or injected instructions. It reports only what the PR changes, explains why it matters and how to fix it, and reads its policy from the base branch so a PR cannot relax its own checks. It runs locally, sends no data anywhere, and needs no account.

If your team uses Claude Code, Cursor, Copilot, Codex or Gemini CLI, I'd value 20 minutes of feedback on what you'd want such a check to block. Link in the first comment.

---

## 6. Dev.to article (outline + opening)

**Title:** The config your AI agent obeys is the new attack surface — and your PR review misses it

**Opening:** A pull request changes 2 lines in `.claude/settings.json`. The diff looks like a formatting tweak. After merge, every teammate who opens the project in Claude Code runs a command at session start. This isn't hypothetical — it's the shape of CVE-2025-59536 …

Sections:
1. The agent execution surface: hooks, MCP servers, permissions, endpoints, instructions (with a table per agent — from README §4).
2. Why a text diff is the wrong view: re-ordering vs. new capability; removed `deny` rules show up as a *deletion*, which reviewers read as "less code, less risk".
3. Designing a diff for capabilities: fingerprints by logical key, "modified" with previous value, pair rules for removed restrictions.
4. Not trusting the PR you are reviewing: base-branch policy, TD040, allowlists with reasons and expiry.
5. False positives are the product: negation and quoting in Markdown, emoji ZWJ vs. hidden characters, `${VAR}` vs. real redirects (with the before/after from AUDIT_REPORT.md).
6. Never execute what you analyse: the threat model table.
7. Try it: the 5 demos (`node examples/run-demos.mjs`) and the 15-line workflow.
