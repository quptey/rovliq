# Launch content (drafts — nothing has been posted)

Rules: post once per community, answer every comment, never ask for stars, no sock puppets. Replace `OWNER` first (`scripts/set-owner.sh`).

---

## 1. Show HN

**Title:** Show HN: trustdiff – see what a pull request lets your AI coding agent execute

**Text:**

Repos now ship config that coding agents act on as soon as you open the project: Claude Code hooks and env blocks in `.claude/settings.json`, MCP servers in `.mcp.json` (often `npx -y some-package`, unpinned), VS Code `folderOpen` tasks, Copilot auto-approve, Codex sandbox settings, and instruction files like AGENTS.md. Check Point showed earlier this year that a committed `ANTHROPIC_BASE_URL` or SessionStart hook was enough to steal API keys or run code (CVE-2026-21852, CVE-2025-59536).

These files are tiny and look harmless in a diff, so they get rubber-stamped. Dependabot and SAST don't look at them.

trustdiff is a small CLI + GitHub Action that reviews *only what a PR changes* in that surface: new hooks, endpoint overrides, auto-approved MCP servers, unpinned fetch-and-run packages, broad permission allowlists, hidden Unicode in instruction files. It posts one PR comment and SARIF.

A few design choices I'd love feedback on:
- Diff-only, with fingerprints that ignore line numbers, so existing accepted config doesn't nag you on every PR.
- The policy file (ignores, allowed hosts) is read from the base branch, so a PR can't silence itself.
- Deterministic: no LLM, no network, zero runtime deps, never executes repo content.

It's v0.1, so there will be false positives and missed formats. Real-world configs that break it are the most useful thing you could send me.

Repo: https://github.com/quptey/trustdiff

---

## 2. Reddit (r/ClaudeAI, r/cursor, r/devsecops, r/netsec weekly thread; check each sub's self-promo rules first)

**Title:** I built a PR check for the files that tell your AI agent what to run (.claude/settings.json, .mcp.json, AGENTS.md…)

**Body:**
After the Claude Code CVEs where a repo's `.claude/settings.json` could run a hook or redirect `ANTHROPIC_BASE_URL` on open, I started looking at how teams review these files. Mostly they don't, because they're tiny JSON blobs in a bigger PR.

trustdiff compares a PR against its base and shows only what changed in the agent "execution surface" across Claude Code, Cursor, Copilot, Codex and Gemini CLI. Example output is in the README. It's open source (Apache-2.0), runs offline, no LLM.

What I'd like to learn: which of these findings would you actually want to block a merge on, and which are noise? And what agent config formats am I missing?

---

## 3. Product Hunt

**Name:** trustdiff
**Tagline:** See what a pull request lets your AI coding agent execute
**Description:** Coding agents now act on config files inside your repo: hooks, MCP servers, endpoint overrides, auto-approvals and instruction files. trustdiff reviews only what each pull request changes in that surface, for Claude Code, Cursor, Copilot, Codex and Gemini CLI, and leaves one clear PR comment. Free, open source, deterministic, zero dependencies.
**First comment:** Why I built it + ask for false positives (reuse Show HN text, shorter).

---

## 4. X / Bluesky

> A PR that adds 6 lines to .claude/settings.json can make every teammate's agent run a command on session start or send its API traffic elsewhere.
>
> I built trustdiff: a free CLI + GitHub Action that shows only what a PR changes in what your AI agents execute. Claude Code, Cursor, Copilot, Codex, Gemini CLI.
>
> github.com/quptey/trustdiff

---

## 5. LinkedIn

> AI coding agents read configuration from the repository itself, and some of it runs automatically: hooks, MCP servers, environment overrides, auto-approval settings. In 2026 several CVEs showed that opening a malicious repo was enough to leak API keys or run code.
>
> Most teams review these files like any other JSON, which in practice means not at all.
>
> I've released trustdiff, an open-source GitHub Action that comments on a pull request only when it changes what agents will execute or trust. It covers Claude Code, Cursor, GitHub Copilot, Codex and Gemini CLI, runs offline and never executes repository content.
>
> If your team uses coding agents, I'd value 15 minutes of your feedback on what you would block and what is noise.

---

## 6. Dev.to / Hashnode article

**Title:** The 9 lines in your repo that your AI agent executes, and how to review them in PRs

Outline:
1. The new attack surface: repo-controlled agent config (with the Check Point CVEs as the motivating example; link, don't copy).
2. A tour of the surfaces: Claude Code hooks/env/apiKeyHelper/enableAllProjectMcpServers; MCP `npx -y`; VS Code folderOpen tasks and Copilot auto-approve; Codex sandbox; hidden Unicode in AGENTS.md.
3. Why one-off scanning isn't enough: the risk arrives in a PR.
4. Reviewing diffs instead of trees: fingerprints, merge-base, base-branch policy.
5. Setting up the Action in 2 minutes (YAML).
6. Limitations and what's next. Ask for real-world configs.

---

## 7. GitHub Discussion (Announcements)

**Title:** trustdiff 0.1.0 — what's in it and what feedback we need

- What it does (2 lines) + link to demo.
- Known gaps (list from README Limitations).
- Three asks: (1) false positives with redacted configs, (2) agent formats we miss, (3) would your team use an org-wide view?
