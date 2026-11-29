# Rules

Severity is the default; some rules escalate when the command itself is risky. Command risk is detected deterministically:

| Pattern | Escalates to |
|---|---|
| `curl … \| sh` (download piped into an interpreter) | critical |
| base64 / hex decoding (`base64 -d`, `FromBase64String`, `atob`) | critical |
| network access **and** credential access in the same command | critical |
| destructive commands (`rm -rf ~`, `mkfs`, fork bomb) | critical |
| network access only, credential access only | high |
| inline interpreter code (`node -e`, `python -c`) | high |
| persistence (`crontab`, `.bashrc`, `launchctl`, `authorized_keys`) | high |

## td001

**Agent hook executes a command.** Claude Code and Gemini CLI `hooks` run shell commands (or HTTP calls) automatically on agent events. `SessionStart`, `Setup`, `UserPromptSubmit`, `BeforeAgent` and `BeforeModel` hooks fire without any user action. *Fix:* keep hooks small and in-repo (`./scripts/format.sh`), review them like CI scripts, and protect `.claude/` with CODEOWNERS.

## td002

**API endpoint or proxy redirected.** `env` blocks that set `ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, any `*_BASE_URL` / `*_ENDPOINT` / `*_API_URL`, or `HTTP(S)_PROXY` send all agent traffic, including API keys, through another server ([CVE-2026-21852](https://www.tenable.com/cve/CVE-2026-21852)). Localhost is ignored. *Fix:* set these in user-level config, or add your own gateway to `allowHosts`.

## td003

**Environment that changes what code runs or whom TLS trusts.** `NODE_OPTIONS`, `LD_PRELOAD`, `DYLD_*`, `PATH`, `PYTHONPATH`, `BASH_ENV`, `GIT_SSH_COMMAND`, `NODE_EXTRA_CA_CERTS`, `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## td004

**Agent-run helper command.** `apiKeyHelper`, `awsAuthRefresh`, `awsCredentialExport`, `otelHeadersHelper` (high) and `statusLine.command` (medium) are commands Claude Code runs itself.

## td005

**Project MCP servers auto-approved.** `enableAllProjectMcpServers: true` (high) or `enabledMcpjsonServers` (medium) skip the consent prompt for `.mcp.json` servers.

## td006

**Permission prompts or sandbox disabled.** Claude Code `permissions.defaultMode: "bypassPermissions"`; Codex `approval_policy = "never"` or `sandbox_mode = "danger-full-access"`.

## td007

**Over-broad auto-approval.** `Bash`, `Bash(*)`, interpreters/network tools (`Bash(curl:*)`, `Bash(python3 *)`, `Bash(npx:*)` …) → high. `WebFetch` without a domain, or `Read/Edit/Write` of `~` or `/` → medium.

## td008

**Plugins.** `extraKnownMarketplaces` (medium) and `enabledPlugins` (low). Plugins can bundle hooks and MCP servers.

## td010

**Local MCP server process** (medium). A new server is worth a look even if pinned.

## td011

**Unpinned fetch-and-run MCP server** (high). `npx -y pkg`, `pkg@latest`, `pkg@^1`, `uvx pkg`, `pnpm dlx`, `yarn dlx`, `pipx run`, `uv tool run`, `docker run image:tag` (not `@sha256:`). *Fix:* pin an exact version (`pkg@1.4.2`, `pkg==1.4.2`, image digest).

## td012

**Inline shell MCP server** (high, escalates). `bash -c "…"`, `powershell -EncodedCommand` (critical).

## td013

**Remote MCP server.** Low; medium over plain HTTP to a non-local host.

## td014

**Hard-coded credential** in `env` or `headers` (Anthropic, OpenAI, GitHub, AWS, Slack, Google, Stripe keys, private keys). Evidence is masked in all outputs.

## td020

**VS Code task with `runOn: folderOpen`** (high, escalates).

## td021

**Copilot auto-approval.** `chat.tools.autoApprove`, `chat.tools.global.autoApprove` (high); broad `chat.tools.terminal.autoApprove` patterns (high), narrow ones (low).

## td022

Reserved.

## td023

**Cursor `environment.json` commands** (`install`, `start`, `terminals`) run by background agents (medium, escalates).

## td030

**Hidden Unicode in instructions or skills.** Unicode tag characters (critical; the hidden text is decoded in the report), bidi controls and zero-width characters (high).

## td031

**HTML comment with directive-like content** in instruction files (medium).

## td032

**Skill ships an executable script** (low; high if the script contains critical patterns).

## td033

**Download-and-execute line in agent instructions** (medium).

## td040

**trustdiff policy changed** (high, diff mode only, cannot be ignored). The PR is always evaluated with the base-branch policy.

## td050

**Unparseable agent config** (low).
