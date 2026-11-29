# First users: where to find them and what to say

> Nothing has been sent. Every message must be personal and sent by the founder. No mass DMs, no automation.

## Where the first 20–50 users are

| Who | Where (public) | How to find them |
|---|---|---|
| Maintainers of public repos that **commit** agent config | GitHub code search | `path:.claude/settings.json hooks`, `path:.mcp.json "npx"`, `path:.claude/settings.json enableAllProjectMcpServers`, `path:.vscode/tasks.json folderOpen`, `filename:AGENTS.md`, `path:.cursor/mcp.json` |
| People who reported noise in existing scanners | https://github.com/snyk/agent-scan/issues, https://github.com/cisco-ai-defense/skill-scanner/issues | Issues about false positives, CI integration, rate limits |
| Authors writing about this attack surface | dev.to articles on the Miasma worm, CVE-2026-26268, codegate; Check Point Research (CVE-2025-59536 / CVE-2026-21852) | Comment on the article, cite their work |
| Builders of adjacent OSS tools (partners, not targets) | codegate, onopen, dotclaude-security, clauditor, microsoft/apm, Sentry dotagents | Offer interop (shared rule IDs, SARIF), not competition |
| Teams with agents in production repos | Companies whose public repos ship `.claude/` or `AGENTS.md`; engineering blogs about Claude Code / Cursor adoption | Tech lead on GitHub/LinkedIn |
| Communities | r/ClaudeAI, r/cursor, r/devsecops, r/netsec, Claude Code / Cursor / OpenCode Discords, OWASP GenAI Security Project Slack, Hacker News | Read rules first; share once, answer questions |

**Search queries for the founder (20):**
1. `path:.claude/settings.json "SessionStart"`
2. `path:.claude/settings.json "ANTHROPIC_BASE_URL"`
3. `path:.claude/settings.json "enableAllProjectMcpServers"`
4. `path:.claude/settings.json "apiKeyHelper"`
5. `path:.claude/settings.json "bypassPermissions"`
6. `path:.mcp.json "npx" "-y"`
7. `path:.cursor/mcp.json "@latest"`
8. `path:.vscode/mcp.json "uvx"`
9. `path:.vscode/tasks.json "folderOpen"`
10. `path:.vscode/settings.json "chat.tools.autoApprove"`
11. `path:.codex/config.toml "danger-full-access"`
12. `path:.gemini/settings.json "hooks"`
13. `path:.cursor/environment.json "install"`
14. `filename:AGENTS.md org:<company>`
15. `"claude code" hooks security review` (web)
16. `"mcp.json" supply chain` (web)
17. `CVE-2025-59536` (web, X, LinkedIn)
18. `"prompt injection" "AGENTS.md"` (web)
19. `"CODEOWNERS" ".claude"` (GitHub)
20. `site:news.ycombinator.com claude code hooks`

## Message 1 — to a developer / maintainer whose public repo ships agent config

**EN**
> Hi {name}, I noticed {repo} commits a `.claude/settings.json` with a `{hook/MCP server}`. I'm building a small open-source check that comments on PRs only when they change what coding agents run (hooks, MCP servers, endpoint overrides). I ran it on your repo locally; it reports {N} items, mostly {summary}. No issue to fix, just curious: do you review changes to these files differently from regular code today? If it's useful I can open a PR adding the Action with a policy that accepts your current setup, so it only speaks up on new changes.

**RU (перевод для основателя)**
> Привет, {name}! Я заметил, что в {repo} закоммичен `.claude/settings.json` с `{хуком/MCP-сервером}`. Я делаю небольшой open-source инструмент, который комментирует PR только тогда, когда тот меняет то, что запускают AI-агенты (хуки, MCP-серверы, переопределения адресов API). Я прогнал его на вашем репозитории локально: он показывает {N} пунктов, в основном {кратко}. Ничего исправлять не нужно, мне просто интересно: вы сейчас проверяете изменения в этих файлах иначе, чем обычный код? Если это полезно, могу открыть PR с Action и политикой, которая принимает текущую конфигурацию, чтобы инструмент реагировал только на новые изменения.

## Message 2 — to an author of an adjacent open-source project

**EN**
> Hi {name}, I've been using/reading {project}; your work on {specific thing} helped me understand {surface}. I built trustdiff, which focuses on a narrower moment: reviewing what a PR changes in agent config (diff-only, policy from the base branch). I think our tools are complementary: you {scan content / install skills}, I flag execution-surface changes in PRs. Would you be open to aligning on SARIF rule metadata, or linking to each other for the other use case? Happy to send a PR to your docs if that's welcome.

**RU**
> Привет, {name}! Я пользуюсь/изучаю {project}, и ваша работа над {конкретная вещь} помогла мне разобраться в {поверхность}. Я сделал trustdiff, который сосредоточен на более узком моменте: ревью того, что PR меняет в конфигурации агентов (только diff, политика берётся из базовой ветки). Мне кажется, наши инструменты дополняют друг друга: вы {сканируете содержимое / устанавливаете skills}, а я отмечаю изменения поверхности выполнения в PR. Готовы ли вы согласовать метаданные правил в SARIF или сослаться друг на друга для соседних сценариев? С радостью пришлю PR в вашу документацию, если это уместно.

## Message 3 — to a CTO / tech lead

**EN**
> Hi {name}, {company} seems to be using {Claude Code/Cursor} across repos (I saw `{file}` in {public repo}). One question from my research: when a PR changes agent hooks, MCP servers or permission settings, who reviews that, and would you know if it happened in one of your 40 repos? I'm building an open-source PR check for exactly this and validating whether teams need an org-wide view (inventory, central policy, exception log). Would you have 15 minutes for a call? I'm not selling anything yet, I'm trying to learn whether this is a real problem for you.

**RU**
> Здравствуйте, {name}! Похоже, {company} использует {Claude Code/Cursor} в нескольких репозиториях (я видел `{file}` в {публичный репозиторий}). Один вопрос из моего исследования: когда PR меняет хуки агентов, MCP-серверы или настройки разрешений, кто это проверяет, и узнаете ли вы, если это произошло в одном из ваших 40 репозиториев? Я делаю open-source проверку PR именно для этого и выясняю, нужен ли командам общий обзор по организации (инвентаризация, централизованная политика, журнал исключений). Найдётся 15 минут на звонок? Я пока ничего не продаю, а пытаюсь понять, реальна ли для вас эта проблема.

## Interview questions (for every call)
1. Which agents do your developers use, and is any config committed to repos?
2. Walk me through the last time someone changed `.claude/`, `.mcp.json` or `AGENTS.md`. Who reviewed it?
3. Have you ever had an agent do something unexpected because of repo config?
4. What do you use today (CODEOWNERS, Snyk, Socket, nothing)?
5. If a tool showed you every agent surface change across all repos, who in your company would look at it, and how often?
6. What would make you pay for that? What budget line would it come from?

(The full 15-question script is in [business.md](business.md#customer-interview-script-15-questions).)

## The first 30 personal contacts — selection sheet

No names are invented here. The founder fills the "who" column from the public sources in each row (GitHub code search needs a signed-in account), checks that the person is reachable publicly and that contacting them is appropriate, runs trustdiff on their public repo **locally** first, and sends at most one personal message (templates above). Track replies; never follow up more than once.

| # | Segment | Source / query | Selection criterion | Who (fill in) | Status |
|---|---|---|---|---|---|
| 1–3 | Maintainers with committed hooks | `path:.claude/settings.json "SessionStart"` | active repo (commit < 30 days), ≥ 50 stars | | |
| 4–6 | Maintainers with MCP via npx | `path:.mcp.json "npx"` | ≥ 3 contributors (so PR review matters) | | |
| 7–8 | Cursor MCP / rules users | `path:.cursor/mcp.json`, `path:.cursor/rules` | org-owned repo | | |
| 9–10 | Copilot auto-approve / tasks | `path:.vscode/settings.json "chat.tools"`, `path:.vscode/tasks.json "folderOpen"` | public team repo | | |
| 11–12 | Codex users | `path:.codex/config.toml` | any setting besides defaults | | |
| 13–14 | Gemini CLI users | `path:.gemini/settings.json` | hooks or mcpServers present | | |
| 15–17 | Large AGENTS.md / CLAUDE.md monorepos | `filename:AGENTS.md` in org repos | ≥ 10 contributors | | |
| 18–20 | Authors of articles on agent-config attacks | dev.to / blogs on CVE-2025-59536, CVE-2026-21852, Cursor CVE-2026-26268 | wrote in the last 6 months | | |
| 21–22 | People who filed CI/false-positive issues on adjacent scanners | snyk/agent-scan, jonathansantilli/codegate issue trackers | asked for CI/PR integration | | |
| 23–24 | Maintainers of adjacent OSS (partners) | codegate, microsoft/apm, Cisco scanners | open to interop (SARIF, docs links) | | |
| 25–27 | Tech leads / CTOs at companies with agent config in several public repos | GitHub org pages with ≥ 3 repos containing `.claude/` or `AGENTS.md` | 10–200 developers | | |
| 28–30 | DevSecOps / AppSec engineers active in OWASP GenAI Security Project | project Slack / public talks | works on AI agent security | | |
