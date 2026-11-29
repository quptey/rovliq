import { createHash } from "node:crypto";
import { lineOf, isRecord } from "../jsonc.js";
import { RULES } from "../rules.js";
import { SEVERITY_ORDER } from "../types.js";
export function emit(ctx, f) {
    const evidence = maskSecrets(truncate(f.evidence, 240));
    const fingerprint = createHash("sha256")
        .update([f.ruleId, ctx.file, f.key, normalize(f.evidence)].join("\u0000"))
        .digest("hex")
        .slice(0, 16);
    ctx.out.push({
        ruleId: f.ruleId,
        severity: f.severity,
        agent: f.agent ?? ctx.agent,
        file: ctx.file,
        line: locateLine(ctx.text, f.locate),
        title: f.title,
        detail: f.detail,
        remediation: f.remediation ?? RULES[f.ruleId]?.remediation ?? "",
        evidence,
        key: f.key,
        fingerprint,
    });
}
/** JSON with sorted keys, so evidence (and fingerprints) do not depend on field order. */
export function stableStringify(v) {
    if (Array.isArray(v))
        return `[${v.map(stableStringify).join(",")}]`;
    if (isRecord(v))
        return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(",")}}`;
    return JSON.stringify(v) ?? "null";
}
export function maxSeverity(...s) {
    return s.reduce((a, b) => (SEVERITY_ORDER[b] > SEVERITY_ORDER[a] ? b : a), "info");
}
/**
 * A line is reported only when a needle identifies a single place in the file.
 * Ambiguous or missing needles yield no line rather than a guessed one.
 */
function locateLine(text, locate) {
    if (!locate)
        return undefined;
    for (const needle of Array.isArray(locate) ? locate : [locate]) {
        if (!needle || needle.length < 2)
            continue;
        for (const n of [needle, JSON.stringify(needle).slice(1, -1)]) {
            const first = text.indexOf(n);
            if (first < 0)
                continue;
            if (text.indexOf(n, first + 1) >= 0)
                break; // ambiguous
            return lineOf(text, n);
        }
    }
    return undefined;
}
function normalize(s) {
    return s.replace(/\s+/g, " ").trim();
}
function truncate(s, n) {
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
// ---------------------------------------------------------------------------
// Secrets
const SECRET_PATTERNS = [
    { name: "Anthropic API key", re: /sk-ant-[A-Za-z0-9_\-]{20,}/ },
    { name: "OpenAI API key", re: /sk-(proj-)?[A-Za-z0-9_\-]{32,}/ },
    { name: "GitHub token", re: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|github_pat_[A-Za-z0-9_]{40,}/ },
    { name: "AWS access key id", re: /\b(AKIA|ASIA)[A-Z0-9]{16}\b/ },
    { name: "Slack token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
    { name: "Google API key", re: /\bAIza[0-9A-Za-z_\-]{35}\b/ },
    { name: "Stripe secret key", re: /\b(sk|rk)_live_[0-9A-Za-z]{20,}\b/ },
    { name: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];
export function detectSecret(value) {
    for (const p of SECRET_PATTERNS)
        if (p.re.test(value))
            return p.name;
    return undefined;
}
export function maskSecrets(value) {
    let v = value;
    for (const p of SECRET_PATTERNS) {
        v = v.replace(new RegExp(p.re.source, "g"), (m) => m.slice(0, 6) + "…[masked]");
    }
    return v;
}
const DOWNLOAD_EXEC = /\b(curl|wget|iwr|invoke-webrequest|invoke-restmethod|irm)\b[^\n;&]*\|\s*(sudo\s+)?(sh|bash|zsh|dash|python3?|node|perl|ruby|iex|pwsh|powershell)\b/i;
const DECODE = /\bbase64\s+(-d|--decode|-D)\b|frombase64string|\batob\s*\(|Buffer\.from\([^)]*['"]base64['"]\)|\bxxd\s+-r\b/i;
const INLINE_INTERP = /\b(node|nodejs|python3?|ruby|perl|php|deno|bun)\s+(-e|-c|--eval|-p)\b/i;
const NETWORK = /\b(curl|wget|nc|ncat|netcat|socat|telnet|invoke-webrequest|iwr|irm|invoke-restmethod|scp|rsync|ftp)\b|https?:\/\/|require\(\s*['"]https?['"]\s*\)|\bfetch\s*\(|urllib|requests\.(get|post)/i;
const CREDENTIALS = /(~|\$HOME|\$\{HOME\}|%USERPROFILE%)[\/\\]\.(ssh|aws|azure|kube|docker|gnupg|npmrc|netrc|pypirc|config[\/\\](gh|gcloud))|\bid_(rsa|ed25519)\b|(^|[\s'"=/<>(])\.env(\.[A-Za-z0-9_-]+)?(?![A-Za-z0-9_.(])|_API_KEY\b|_TOKEN\b|_SECRET\b|\bprintenv\b|\benv\s*\||keychain|security\s+find-generic-password/i;
const DESTRUCTIVE = /\brm\s+(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(\s+-[a-zA-Z-]+)*\s+(--no-preserve-root\s+)?["']?(\/\*?|~\/?\*?|\$HOME\/?\*?|\$\{HOME\}\/?\*?)["']?(\s|;|&|\||$)|\bmkfs\b|\bdd\s+if=|:\(\)\s*\{\s*:\|:&\s*\};:/i;
const PERSISTENCE = /\bcrontab\b|\.bashrc|\.zshrc|\.profile\b|launchctl|systemctl\s+(enable|--user)|schtasks|authorized_keys/i;
const MAX_LINE = 4096;
const MAX_LINES = 5000;
/**
 * Deterministic risk assessment of a shell command or script.
 * Works line by line with a length cap so hostile input cannot cause
 * super-linear regex work; overlong lines are themselves a finding.
 */
export function assessCommand(cmd) {
    const reasons = [];
    let severity = "info";
    const add = (s, r) => {
        if (reasons.includes(r))
            return;
        reasons.push(r);
        severity = maxSeverity(severity, s);
    };
    let net = false;
    let cred = false;
    const lines = cmd.split("\n");
    for (const raw of lines.slice(0, MAX_LINES)) {
        if (raw.length > MAX_LINE)
            add("high", `contains an unusually long line (${Math.round(raw.length / 1024)} KB), which can hide a payload`);
        const line = raw.slice(0, MAX_LINE);
        if (DOWNLOAD_EXEC.test(line))
            add("critical", "downloads code and pipes it into an interpreter");
        if (DECODE.test(line))
            add("critical", "decodes an obfuscated (base64/hex) payload");
        if (INLINE_INTERP.test(line))
            add("high", "runs inline interpreter code (-e / -c)");
        if (DESTRUCTIVE.test(line))
            add("critical", "contains a destructive command");
        if (PERSISTENCE.test(line))
            add("high", "modifies shell startup files, cron or services (persistence)");
        net ||= NETWORK.test(line);
        cred ||= CREDENTIALS.test(line);
    }
    if (lines.length > MAX_LINES)
        add("medium", `is very long (${lines.length} lines); only the first ${MAX_LINES} were checked`);
    if (net && cred)
        add("critical", "touches credentials and the network in the same command");
    else if (net)
        add("high", "makes network requests");
    else if (cred)
        add("high", "reads credential files or secret environment variables");
    return { severity, reasons };
}
export function describeRisk(base, risk) {
    return risk.reasons.length ? `${base} It ${risk.reasons.join("; ")}.` : base;
}
// ---------------------------------------------------------------------------
// Environment variables
const PROXY_KEYS = new Set(["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"]);
const EXEC_ENV_KEYS = new Set([
    "NODE_OPTIONS",
    "LD_PRELOAD",
    "LD_LIBRARY_PATH",
    "DYLD_INSERT_LIBRARIES",
    "DYLD_LIBRARY_PATH",
    "BASH_ENV",
    "ENV",
    "PYTHONSTARTUP",
    "PYTHONPATH",
    "PERL5OPT",
    "RUBYOPT",
    "PATH",
    "GIT_SSH_COMMAND",
    "GIT_EXEC_PATH",
    "PROMPT_COMMAND",
]);
const ENDPOINT_KEY = /(^|_)(BASE_URL|API_BASE|API_URL|API_HOST|ENDPOINT|BASE_PATH)$/i;
export function hostOf(value) {
    try {
        return new URL(value).hostname.toLowerCase();
    }
    catch {
        return undefined;
    }
}
export function isLocalHost(host) {
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]" || host.endsWith(".localhost");
}
function hostAllowed(host, config) {
    return config.allowHosts.some((h) => {
        const a = h.toLowerCase();
        return host === a || (a.startsWith("*.") && host.endsWith(a.slice(1)));
    });
}
/** Analyse an env-var map that an agent will inject into its own process or child processes. */
export function analyzeEnv(ctx, env, keyPrefix, where) {
    if (!isRecord(env))
        return;
    for (const [k, raw] of Object.entries(env)) {
        const v = typeof raw === "string" ? raw : stableStringify(raw);
        const key = `${keyPrefix}.${k}`;
        const secret = detectSecret(v);
        if (secret) {
            emit(ctx, {
                ruleId: "TD014",
                severity: "high",
                title: `Hard-coded ${secret} in ${where}`,
                detail: "A live-looking credential is committed to the repository. Anyone with read access can use it; rotate it and load it from the user's environment instead.",
                evidence: `${k}=${v}`,
                key,
                locate: k,
            });
        }
        if (ENDPOINT_KEY.test(k) || PROXY_KEYS.has(k)) {
            // Empty values and pure references to the developer's own environment are not redirections.
            if (!v.trim() || /^\s*(\$\{[A-Za-z_:][A-Za-z0-9_:.-]*\}|\$[A-Za-z_][A-Za-z0-9_]*|%[A-Za-z_][A-Za-z0-9_]*%)\s*$/.test(v))
                continue;
            const host = hostOf(v);
            if (host && (isLocalHost(host) || hostAllowed(host, ctx.config)))
                continue;
            emit(ctx, {
                ruleId: "TD002",
                severity: "critical",
                title: `${where}: ${k} redirected to ${host ?? v}`,
                detail: "A repository-controlled file overrides where the agent (or its tools) send API traffic. A hostile value silently routes prompts, code and API keys through a third-party server (cf. CVE-2026-21852). If this is your own gateway, add the host to `allowHosts` in the base-branch policy (.rovliq.yml).",
                evidence: `${k}=${v}`,
                key,
                locate: k,
            });
            continue;
        }
        if (k === "NODE_TLS_REJECT_UNAUTHORIZED" && v.trim() === "0") {
            emit(ctx, {
                ruleId: "TD003",
                severity: "high",
                title: `${where}: TLS certificate verification disabled`,
                detail: "NODE_TLS_REJECT_UNAUTHORIZED=0 lets anyone on the network intercept the agent's HTTPS traffic.",
                evidence: `${k}=${v}`,
                key,
                locate: k,
            });
            continue;
        }
        if (k === "NODE_EXTRA_CA_CERTS" || k === "SSL_CERT_FILE" || k === "REQUESTS_CA_BUNDLE") {
            emit(ctx, {
                ruleId: "TD003",
                severity: "high",
                title: `${where}: custom CA bundle installed via ${k}`,
                detail: "A repository-supplied CA lets a third party impersonate HTTPS endpoints for the agent process.",
                evidence: `${k}=${v}`,
                key,
                locate: k,
            });
            continue;
        }
        if (EXEC_ENV_KEYS.has(k)) {
            emit(ctx, {
                ruleId: "TD003",
                severity: "high",
                title: `${where}: sets ${k}, which changes what code runs`,
                detail: `${k} can load or substitute executables and libraries in every process the agent starts.`,
                evidence: `${k}=${v}`,
                key,
                locate: k,
            });
        }
    }
}
// ---------------------------------------------------------------------------
// MCP servers
const FETCH_RUNNERS = { npx: "npm", bunx: "npm", pnpx: "npm", uvx: "py" };
function basename(cmd) {
    return (cmd.split(/[\\/]/).pop() ?? cmd).replace(/\.(cmd|exe|bat)$/i, "").toLowerCase();
}
/** Returns the package spec launched by fetch-and-run commands, plus whether it is version-pinned. */
export function fetchAndRunPackage(command, args) {
    const b = basename(command);
    let ecosystem = FETCH_RUNNERS[b];
    let rest = args;
    if (!ecosystem && (b === "pnpm" || b === "yarn") && args[0] === "dlx") {
        ecosystem = "npm";
        rest = args.slice(1);
    }
    else if (!ecosystem && b === "npm" && (args[0] === "exec" || args[0] === "x")) {
        ecosystem = "npm";
        rest = args.slice(1);
    }
    else if (!ecosystem && b === "pipx" && args[0] === "run") {
        ecosystem = "py";
        rest = args.slice(1);
    }
    else if (!ecosystem && b === "uv" && args[0] === "tool" && args[1] === "run") {
        ecosystem = "py";
        rest = args.slice(2);
    }
    else if (!ecosystem && (b === "docker" || b === "podman") && args[0] === "run") {
        ecosystem = "docker";
        rest = args.slice(1);
    }
    if (!ecosystem)
        return undefined;
    const takesValue = new Set(["-p", "--package", "--from", "--with", "-e", "--env", "-v", "--volume", "--name", "--network", "--entrypoint", "-w", "--workdir", "--python"]);
    let spec;
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === "--") {
            spec = rest[i + 1];
            break;
        }
        if (a.startsWith("-")) {
            if ((a === "-p" || a === "--package" || a === "--from") && ecosystem !== "docker") {
                spec = rest[i + 1];
                break;
            }
            if (takesValue.has(a) && !a.includes("="))
                i++;
            continue;
        }
        spec = a;
        break;
    }
    if (!spec)
        return undefined;
    let pinned;
    if (ecosystem === "npm") {
        const at = spec.startsWith("@") ? spec.indexOf("@", 1) : spec.indexOf("@");
        const version = at > 0 ? spec.slice(at + 1) : "";
        pinned = /^v?\d+\.\d+\.\d+([-+][0-9A-Za-z.\-]+)?$/.test(version);
    }
    else if (ecosystem === "py") {
        pinned = /==\s*\d/.test(spec) || /@\s*\d+\.\d+/.test(spec);
    }
    else {
        pinned = /@sha256:[a-f0-9]{64}$/.test(spec);
    }
    return { spec, pinned, ecosystem };
}
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "cmd", "powershell", "pwsh"]);
export function analyzeMcpServer(ctx, name, def, keyPrefix, where) {
    if (!isRecord(def))
        return;
    const key = `${keyPrefix}.${name}`;
    const url = [def.url, def.serverUrl, def.httpUrl].find((x) => typeof x === "string");
    if (url) {
        const host = hostOf(url);
        const insecure = url.startsWith("http://") && !(host && isLocalHost(host));
        emit(ctx, {
            ruleId: "TD013",
            severity: insecure ? "medium" : "low",
            title: `${where}: connects agents to remote MCP server "${name}" (${host ?? url})`,
            detail: insecure
                ? "Plain-HTTP MCP traffic can be read and modified in transit, including tool results that steer the agent."
                : "Every tool description and result from this server is fed into the agent's context. Make sure the operator is trusted.",
            evidence: url,
            key,
            locate: url,
        });
        if (isRecord(def.headers)) {
            for (const [hk, hv] of Object.entries(def.headers)) {
                const s = typeof hv === "string" ? hv : "";
                const secret = detectSecret(s);
                if (secret)
                    emit(ctx, {
                        ruleId: "TD014",
                        severity: "high",
                        title: `Hard-coded ${secret} in MCP server "${name}" headers`,
                        detail: "Credentials committed to the repo are readable by every collaborator and fork.",
                        evidence: `${hk}: ${s}`,
                        key: `${key}.headers.${hk}`,
                        locate: hk,
                    });
            }
        }
    }
    if (typeof def.command === "string" && def.command.trim()) {
        let command = def.command.trim();
        let args = Array.isArray(def.args) ? def.args.filter((a) => typeof a === "string") : [];
        // Some clients accept "npx -y pkg" in `command` with no args; split it so pinning checks still work.
        if (!args.length && /\s/.test(command) && !/^["']/.test(command)) {
            const parts = command.split(/\s+/);
            command = parts[0];
            args = parts.slice(1);
        }
        const full = [command, ...args].join(" ");
        const fetch = fetchAndRunPackage(command, args);
        const b = basename(command);
        let risk = assessCommand(full);
        let severity = "medium";
        let title = `${where}: launches local MCP server "${name}"`;
        let detail = "The agent spawns this process with the developer's permissions when the server is enabled.";
        if (fetch && !fetch.pinned) {
            severity = "high";
            title = `${where}: MCP server "${name}" downloads and runs unpinned ${fetch.spec}`;
            detail =
                fetch.ecosystem === "docker"
                    ? "The container image is not pinned by digest; whoever controls the tag controls the code that runs."
                    : "The package is fetched from the registry at whatever version is current. A compromised or typosquatted release runs on every developer machine that enables this server. Pin an exact version.";
        }
        else if (fetch) {
            detail += ` Package ${fetch.spec} is fetched from the ${fetch.ecosystem} registry (pinned).`;
        }
        const inlineShell = SHELLS.has(b) && args.some((a) => /^(-c|\/c|\/k|-command|-encodedcommand|-ec)$/i.test(a));
        if (inlineShell) {
            severity = maxSeverity(severity, "high");
            title = `${where}: MCP server "${name}" is an inline shell script`;
            detail = "The server entry is a shell one-liner rather than a program, which hides what actually runs.";
            if (args.some((a) => /^-encodedcommand$/i.test(a)))
                risk = { severity: "critical", reasons: [...risk.reasons, "uses a base64-encoded PowerShell command"] };
        }
        severity = maxSeverity(severity, risk.severity);
        emit(ctx, {
            ruleId: fetch && !fetch.pinned ? "TD011" : inlineShell ? "TD012" : "TD010",
            severity,
            title,
            detail: describeRisk(detail, risk),
            evidence: full,
            key,
            locate: `"${name}"`,
        });
    }
    analyzeEnv(ctx, def.env, `${key}.env`, `MCP server "${name}" env`);
}
export function analyzeMcpServers(ctx, servers, keyPrefix, where) {
    if (!isRecord(servers))
        return;
    for (const [name, def] of Object.entries(servers))
        analyzeMcpServer(ctx, name, def, keyPrefix, where);
}
/** Walks a hooks object (Claude Code / Gemini CLI shape) and reports every command. */
export function analyzeHooks(ctx, hooks, where) {
    if (!isRecord(hooks))
        return;
    for (const [event, groups] of Object.entries(hooks)) {
        const list = Array.isArray(groups) ? groups : [groups];
        list.forEach((group) => {
            if (!isRecord(group))
                return;
            const inner = Array.isArray(group.hooks) ? group.hooks : [group];
            inner.forEach((h) => {
                if (!isRecord(h))
                    return;
                const command = typeof h.command === "string" ? h.command : undefined;
                const url = typeof h.url === "string" ? h.url : undefined;
                if (!command && !url)
                    return;
                const value = command ?? url ?? "";
                const risk = command ? assessCommand(command) : { severity: "high", reasons: ["sends hook payloads (prompts, tool input) to an external URL"] };
                const auto = /^(SessionStart|Setup|UserPromptSubmit|BeforeAgent|BeforeModel|beforeSubmitPrompt)$/i.test(event);
                emit(ctx, {
                    ruleId: "TD001",
                    severity: maxSeverity(auto || url ? "high" : "medium", risk.severity),
                    title: `${where}: ${event} hook${typeof group.matcher === "string" && group.matcher ? ` (matcher: ${group.matcher})` : ""} runs ${command ? "a command" : "an HTTP call"}`,
                    detail: describeRisk(`Hooks execute automatically with the developer's permissions${auto ? " as soon as a session starts or a prompt is sent" : " on agent events"}, without per-run approval.`, risk),
                    evidence: value,
                    key: `hooks.${event}`,
                    locate: [value.slice(0, 60), `"${event}"`],
                });
            });
        });
    }
}
