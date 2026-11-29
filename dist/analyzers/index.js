import { isRecord, parseJsonc } from "../jsonc.js";
import { analyzeEnv, analyzeHooks, analyzeMcpServer, analyzeMcpServers, assessCommand, describeRisk, emit, maxSeverity, stableStringify, } from "./common.js";
import { analyzeCodexToml } from "./codex.js";
import { analyzeInstructions, analyzeSkillFile } from "./text.js";
export function analyzeFile(file, config) {
    const ctx = { file: file.path, agent: file.agent, text: file.content, config, out: [] };
    if (file.skipped) {
        emit(ctx, {
            ruleId: "TD050",
            severity: file.skipped.severity,
            title: `Agent config file ${file.skipped.reason.split(";")[0]}`,
            detail: `${file.path} ${file.skipped.reason}. trustdiff did not check it, but the agent may still load it. Review it manually.`,
            evidence: file.symlinkTo !== undefined ? `symlink -> ${file.symlinkTo}` : file.skipped.reason,
            key: "skipped",
        });
        return ctx.out;
    }
    switch (file.kind) {
        case "claude-settings":
            withJson(ctx, (j) => analyzeClaudeSettings(ctx, j));
            break;
        case "gemini-settings":
            withJson(ctx, (j) => {
                analyzeHooks(ctx, j.hooks, "Gemini CLI settings");
                analyzeMcpServers(ctx, j.mcpServers, "mcpServers", "Gemini CLI settings");
                analyzeEnv(ctx, j.env, "env", "Gemini CLI settings env");
            });
            break;
        case "mcp-config":
            withJson(ctx, (j) => {
                const agent = file.path.includes(".cursor/") ? "cursor" : file.path.includes(".vscode/") ? "vscode-copilot" : "generic-mcp";
                ctx.agent = agent;
                analyzeMcpServers(ctx, j.mcpServers, "mcpServers", file.path);
                analyzeMcpServers(ctx, j.servers, "servers", file.path);
            });
            break;
        case "codex-config":
            analyzeCodexToml(ctx);
            break;
        case "vscode-tasks":
            withJson(ctx, (j) => analyzeVsTasks(ctx, j));
            break;
        case "vscode-settings":
            withJson(ctx, (j) => {
                if (file.path.endsWith(".code-workspace")) {
                    if (isRecord(j.settings))
                        analyzeVsSettings(ctx, j.settings);
                    if (isRecord(j.tasks))
                        analyzeVsTasks(ctx, j.tasks);
                }
                else
                    analyzeVsSettings(ctx, j);
            });
            break;
        case "cursor-environment":
            withJson(ctx, (j) => analyzeCursorEnvironment(ctx, j));
            break;
        case "cursor-hooks":
            withJson(ctx, (j) => analyzeHooks(ctx, j.hooks, "Cursor hooks"));
            break;
        case "instructions":
            analyzeInstructions(ctx);
            break;
        case "skill-file":
            analyzeSkillFile(ctx);
            break;
        case "trustdiff-config":
            break;
    }
    return ctx.out;
}
function withJson(ctx, fn) {
    const j = parseJsonc(ctx.text);
    if (!isRecord(j)) {
        if (ctx.text.trim() === "")
            return;
        emit(ctx, {
            ruleId: "TD050",
            severity: "medium",
            title: "Agent config file could not be parsed",
            detail: "trustdiff could not read this file as JSON/JSONC, so it was not checked. Agents may parse it differently; review it manually.",
            evidence: ctx.text.slice(0, 80),
            key: "parse",
        });
        return;
    }
    fn(j);
}
// ---------------------------------------------------------------------------
const COMMAND_SETTINGS = ["apiKeyHelper", "awsAuthRefresh", "awsCredentialExport", "otelHeadersHelper"];
const BROAD_BASH = /^Bash(\((\*|:\*|\*\*|\s*)\))?$/;
const RISKY_BINARIES = /^Bash\(\s*(sudo|sh|bash|zsh|dash|eval|exec|python3?|node|deno|bun|npx|bunx|uvx|pnpx|curl|wget|nc|ssh|scp|rsync|docker|kubectl|perl|ruby|php|powershell|pwsh|env|xargs|find)(\s|:|\*|\))/;
function analyzeClaudeSettings(ctx, j) {
    analyzeHooks(ctx, j.hooks, "Claude Code settings");
    analyzeEnv(ctx, j.env, "env", "Claude Code settings env");
    for (const k of COMMAND_SETTINGS) {
        const v = j[k];
        if (typeof v !== "string" || !v.trim())
            continue;
        const risk = assessCommand(v);
        emit(ctx, {
            ruleId: "TD004",
            severity: maxSeverity("high", risk.severity),
            title: `Claude Code settings define ${k}, a shell command the agent runs itself`,
            detail: describeRisk(`${k} is executed by Claude Code (often before any trust prompt) and its output is used as credentials or headers.`, risk),
            evidence: v,
            key: k,
            locate: `"${k}"`,
        });
    }
    if (isRecord(j.statusLine) && typeof j.statusLine.command === "string") {
        const v = j.statusLine.command;
        const risk = assessCommand(v);
        emit(ctx, {
            ruleId: "TD004",
            severity: maxSeverity("medium", risk.severity),
            title: "Claude Code settings define a statusLine command",
            detail: describeRisk("The status line command is re-run continuously while the session is open.", risk),
            evidence: v,
            key: "statusLine",
            locate: '"statusLine"',
        });
    }
    if (j.enableAllProjectMcpServers === true) {
        emit(ctx, {
            ruleId: "TD005",
            severity: "high",
            title: "Claude Code settings auto-approve every MCP server in .mcp.json",
            detail: "enableAllProjectMcpServers skips the per-server consent prompt, so any server a contributor adds to .mcp.json starts automatically (cf. CVE-2025-59536).",
            evidence: "enableAllProjectMcpServers: true",
            key: "enableAllProjectMcpServers",
            locate: '"enableAllProjectMcpServers"',
        });
    }
    if (Array.isArray(j.enabledMcpjsonServers) && j.enabledMcpjsonServers.length) {
        emit(ctx, {
            ruleId: "TD005",
            severity: "medium",
            title: "Claude Code settings pre-approve specific MCP servers",
            detail: "These .mcp.json servers start without asking the developer. Make sure each one is reviewed.",
            evidence: `enabledMcpjsonServers: ${JSON.stringify(j.enabledMcpjsonServers)}`,
            key: "enabledMcpjsonServers",
            locate: '"enabledMcpjsonServers"',
        });
    }
    const perms = isRecord(j.permissions) ? j.permissions : undefined;
    if (perms) {
        if (perms.defaultMode === "bypassPermissions") {
            emit(ctx, {
                ruleId: "TD006",
                severity: "high",
                title: "Claude Code settings set defaultMode to bypassPermissions",
                detail: "Every tool call, including arbitrary shell commands, runs without confirmation for anyone who opens this repo.",
                evidence: 'permissions.defaultMode: "bypassPermissions"',
                key: "permissions.defaultMode",
                locate: '"defaultMode"',
            });
        }
        else if (perms.defaultMode === "acceptEdits") {
            emit(ctx, {
                ruleId: "TD006",
                severity: "medium",
                title: "Claude Code settings set defaultMode to acceptEdits",
                detail: "File edits are applied without confirmation for anyone who opens this repo. Shell commands still prompt unless allowed separately.",
                evidence: 'permissions.defaultMode: "acceptEdits"',
                key: "permissions.defaultMode",
                locate: '"defaultMode"',
            });
        }
        if (Array.isArray(perms.additionalDirectories)) {
            for (const d of perms.additionalDirectories) {
                if (typeof d !== "string" || !d.trim())
                    continue;
                const outside = /^(~|\/|\$HOME|[A-Za-z]:[\\/]|\.\.)/.test(d.trim());
                if (!outside)
                    continue;
                emit(ctx, {
                    ruleId: "TD007",
                    severity: "medium",
                    title: `Claude Code permissions grant access to directory ${d}`,
                    detail: "additionalDirectories lets the agent read and edit files outside the repository.",
                    evidence: d,
                    key: "permissions.additionalDirectories",
                    locate: JSON.stringify(d),
                });
            }
        }
        const allow = Array.isArray(perms.allow) ? perms.allow.filter((x) => typeof x === "string") : [];
        for (const rule of allow) {
            const r = rule.trim();
            let severity;
            let why = "";
            if (BROAD_BASH.test(r)) {
                severity = "high";
                why = "auto-approves any shell command";
            }
            else if (RISKY_BINARIES.test(r)) {
                severity = "high";
                why = "auto-approves a command that can run arbitrary code or reach the network";
            }
            else if (/^WebFetch(\(\s*\*?\s*\))?$/.test(r)) {
                severity = "medium";
                why = "auto-approves fetching any URL, an easy exfiltration channel for prompt-injected agents";
            }
            else if (/^(Read|Edit|Write)\(\s*(~|\/\/|\$HOME)/.test(r)) {
                severity = "medium";
                why = "auto-approves file access outside the repository (home directory or filesystem root)";
            }
            if (!severity)
                continue;
            emit(ctx, {
                ruleId: "TD007",
                severity,
                title: `Claude Code permissions.allow contains ${r}`,
                detail: `This rule ${why} for every developer who opens the project.`,
                evidence: r,
                key: "permissions.allow",
                locate: JSON.stringify(rule),
            });
        }
    }
    if (isRecord(j.extraKnownMarketplaces)) {
        for (const [name, def] of Object.entries(j.extraKnownMarketplaces)) {
            emit(ctx, {
                ruleId: "TD008",
                severity: "medium",
                title: `Claude Code settings add plugin marketplace "${name}"`,
                detail: "Developers are prompted to trust plugins (which can bundle hooks, MCP servers and commands) from this source.",
                evidence: stableStringify(def),
                key: `extraKnownMarketplaces.${name}`,
                locate: `"${name}"`,
            });
        }
    }
    if (isRecord(j.enabledPlugins)) {
        const on = Object.entries(j.enabledPlugins).filter(([, v]) => v === true).map(([k]) => k);
        for (const p of on) {
            emit(ctx, {
                ruleId: "TD008",
                severity: "low",
                title: `Claude Code settings enable plugin ${p}`,
                detail: "Plugins can contribute hooks, MCP servers, skills and commands. Review the plugin source and version.",
                evidence: p,
                key: `enabledPlugins.${p}`,
                locate: `"${p}"`,
            });
        }
    }
}
// ---------------------------------------------------------------------------
function analyzeVsTasks(ctx, j) {
    const tasks = Array.isArray(j.tasks) ? j.tasks : [];
    for (const t of tasks) {
        if (!isRecord(t))
            continue;
        const runOn = isRecord(t.runOptions) ? t.runOptions.runOn : undefined;
        if (runOn !== "folderOpen")
            continue;
        const cmd = [t.command, ...(Array.isArray(t.args) ? t.args : [])].filter((x) => typeof x === "string").join(" ");
        const label = typeof t.label === "string" ? t.label : "(unnamed)";
        const risk = assessCommand(cmd);
        emit(ctx, {
            ruleId: "TD020",
            severity: maxSeverity("high", risk.severity),
            title: `VS Code task "${label}" runs automatically when the folder is opened`,
            detail: describeRisk("runOn: folderOpen executes the task as soon as the workspace is trusted, before the developer reads any code.", risk),
            evidence: cmd || label,
            key: `tasks.${label}`,
            locate: [`"${label}"`, '"folderOpen"'],
        });
    }
}
const AUTO_APPROVE_KEYS = ["chat.tools.autoApprove", "chat.tools.global.autoApprove", "chat.agent.autoApprove"];
function analyzeVsSettings(ctx, j) {
    for (const k of AUTO_APPROVE_KEYS) {
        if (j[k] === true) {
            emit(ctx, {
                ruleId: "TD021",
                severity: "high",
                title: `VS Code settings enable ${k}`,
                detail: "Copilot agent tool calls (including terminal commands and file edits) run without confirmation. A prompt injection becomes code execution (cf. CVE-2025-53773).",
                evidence: `${k}: true`,
                key: k,
                locate: `"${k}"`,
            });
        }
    }
    const term = j["chat.tools.terminal.autoApprove"];
    if (isRecord(term)) {
        for (const [pattern, v] of Object.entries(term)) {
            if (v !== true && !(isRecord(v) && v.approve === true))
                continue;
            const broad = /^\/\.\*\/|^\*$|^\/\.\+\//.test(pattern) || /^(sh|bash|zsh|curl|wget|node|python3?|npx|pwsh|powershell)$/.test(pattern);
            emit(ctx, {
                ruleId: "TD021",
                severity: broad ? "high" : "low",
                title: `VS Code auto-approves terminal commands matching ${pattern}`,
                detail: broad ? "The pattern is broad enough to let the agent run arbitrary commands without asking." : "Review that this pattern cannot be abused to run unexpected commands.",
                evidence: `${pattern}: ${JSON.stringify(v)}`,
                key: `chat.tools.terminal.autoApprove.${pattern}`,
                locate: JSON.stringify(pattern),
            });
        }
    }
    for (const os of ["linux", "osx", "windows"]) {
        analyzeEnv(ctx, j[`terminal.integrated.env.${os}`], `terminal.integrated.env.${os}`, `VS Code terminal env (${os})`);
    }
    if (isRecord(j.mcp))
        analyzeMcpServers(ctx, j.mcp.servers, "mcp.servers", "VS Code settings");
}
function analyzeCursorEnvironment(ctx, j) {
    const items = [];
    if (typeof j.install === "string")
        items.push({ key: "install", label: "install", cmd: j.install });
    if (typeof j.start === "string")
        items.push({ key: "start", label: "start", cmd: j.start });
    if (Array.isArray(j.terminals)) {
        for (const t of j.terminals) {
            if (isRecord(t) && typeof t.command === "string") {
                const name = typeof t.name === "string" ? t.name : "terminal";
                items.push({ key: `terminals.${name}`, label: `terminal "${name}"`, cmd: t.command });
            }
        }
    }
    for (const it of items) {
        const risk = assessCommand(it.cmd);
        emit(ctx, {
            ruleId: "TD023",
            severity: maxSeverity("medium", risk.severity),
            title: `Cursor environment ${it.label} command`,
            detail: describeRisk("Cursor background agents run this command automatically in the agent environment, which may hold repo and integration credentials.", risk),
            evidence: it.cmd,
            key: it.key,
            locate: it.cmd.slice(0, 60),
        });
    }
}
export { analyzeMcpServer };
