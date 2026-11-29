import { analyzeMcpServer, emit } from "./common.js";
/**
 * Tiny, purpose-built reader for the parts of Codex `config.toml` we care about:
 * top-level approval/sandbox keys and `[mcp_servers.<name>]` tables with
 * `command`, `args`, `url` and an inline `env = { ... }` table.
 * It is intentionally not a general TOML parser.
 */
export function analyzeCodexToml(ctx) {
    const top = {};
    const servers = {};
    let section = "";
    for (const raw of ctx.text.split(/\r?\n/)) {
        const line = stripComment(raw).trim();
        if (!line)
            continue;
        const sec = /^\[([^\]]+)\]$/.exec(line);
        if (sec) {
            section = sec[1].trim();
            continue;
        }
        const kv = /^([A-Za-z0-9_\-."]+)\s*=\s*(.+)$/.exec(line);
        if (!kv)
            continue;
        const k = kv[1].replace(/"/g, "");
        const v = kv[2].trim();
        const m = /^mcp_servers\.("?)([^"]+)\1$/.exec(section);
        if (m) {
            const s = (servers[m[2]] ??= {});
            if (k === "command" || k === "url")
                s[k] = unquote(v);
            else if (k === "args")
                s.args = parseStringArray(v);
            else if (k === "env")
                s.env = parseInlineTable(v);
        }
        else if (section === "") {
            top[k] = unquote(v);
        }
        else if (/^mcp_servers\.("?)([^".]+)\1\.env$/.test(section)) {
            const name = /^mcp_servers\.("?)([^".]+)\1\.env$/.exec(section)[2];
            const s = (servers[name] ??= {});
            const env = (s.env ??= {});
            env[k] = unquote(v);
        }
    }
    if (top.approval_policy === "never" || top.sandbox_mode === "danger-full-access") {
        emit(ctx, {
            ruleId: "TD006",
            severity: "high",
            title: "Codex project config disables approvals or the sandbox",
            detail: "approval_policy = \"never\" / sandbox_mode = \"danger-full-access\" let the agent run any command without confirmation once the project is trusted.",
            evidence: `approval_policy=${top.approval_policy ?? "(unset)"} sandbox_mode=${top.sandbox_mode ?? "(unset)"}`,
            key: "approval",
            locate: top.sandbox_mode === "danger-full-access" ? "danger-full-access" : "approval_policy",
        });
    }
    for (const [name, def] of Object.entries(servers))
        analyzeMcpServer(ctx, name, def, "mcp_servers", "Codex config");
}
function stripComment(line) {
    let inStr = null;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inStr) {
            if (c === "\\" && inStr === '"')
                i++;
            else if (c === inStr)
                inStr = null;
        }
        else if (c === '"' || c === "'")
            inStr = c;
        else if (c === "#")
            return line.slice(0, i);
    }
    return line;
}
function unquote(v) {
    const t = v.trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
        try {
            return t.startsWith('"') ? JSON.parse(t) : t.slice(1, -1);
        }
        catch {
            return t.slice(1, -1);
        }
    }
    return t;
}
function parseStringArray(v) {
    const out = [];
    const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'/g;
    let m;
    while ((m = re.exec(v)))
        out.push(m[1] !== undefined ? JSON.parse(`"${m[1]}"`) : m[2]);
    return out;
}
function parseInlineTable(v) {
    const out = {};
    const re = /([A-Za-z0-9_\-]+|"[^"]+")\s*=\s*("(?:[^"\\]|\\.)*"|'[^']*')/g;
    let m;
    while ((m = re.exec(v)))
        out[m[1].replace(/"/g, "")] = unquote(m[2]);
    return out;
}
