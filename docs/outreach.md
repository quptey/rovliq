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
