import { VERSION } from "./version.js";
export const FORMATS = ["text", "json", "sarif", "markdown"];
const ICON = { critical: "🛑", high: "🔴", medium: "🟠", low: "🟡", info: "⚪" };
const COLOR = { critical: "\x1b[1;31m", high: "\x1b[31m", medium: "\x1b[33m", low: "\x1b[36m", info: "\x1b[2m" };
function counts(f) {
    const c = {};
    for (const x of f)
        c[x.severity] = (c[x.severity] ?? 0) + 1;
    const parts = ["critical", "high", "medium", "low", "info"].filter((s) => c[s]).map((s) => `${c[s]} ${s}`);
    return parts.length ? parts.join(", ") : "none";
}
// ---------------------------------------------------------------------------- text
export function textScan(r, color) {
    const lines = [];
    lines.push(`trustdiff ${VERSION} — scan of ${r.source}`);
    lines.push(`Agent surface files: ${r.surface.length}${r.surface.length ? "" : " (nothing to check)"}`);
    for (const s of r.surface)
        lines.push(`  · ${s.path}  [${s.kind}]`);
    lines.push("");
    lines.push(...textFindings(r.findings, color));
    lines.push(`Findings: ${counts(r.findings)}${r.ignored ? ` (${r.ignored} ignored by policy)` : ""}`);
    return lines.join("\n");
}
export function textDiff(r, color) {
    const lines = [];
    lines.push(`trustdiff ${VERSION} — ${r.base} → ${r.head}`);
    if (!r.changedSurface.length) {
        lines.push("This change does not touch any AI-agent configuration or instruction files. ✓");
        return lines.join("\n");
    }
    lines.push("Agent surface files changed:");
    for (const c of r.changedSurface)
        lines.push(`  ${c.change === "added" ? "+" : c.change === "deleted" ? "-" : "~"} ${c.path}  [${c.kind}]`);
    lines.push("");
    if (r.introduced.length) {
        lines.push("Introduced by this change:");
        lines.push(...textFindings(r.introduced, color));
    }
    else {
        lines.push("No new risky agent behaviour introduced. ✓");
        lines.push("");
    }
    if (r.resolved.length)
        lines.push(`Resolved by this change: ${r.resolved.length} finding(s).`);
    lines.push(`New findings: ${counts(r.introduced)}${r.ignored ? ` (${r.ignored} ignored by base-branch policy)` : ""}`);
    return lines.join("\n");
}
function textFindings(findings, color) {
    const lines = [];
    for (const f of findings) {
        const sev = color ? `${COLOR[f.severity]}${f.severity.toUpperCase()}\x1b[0m` : f.severity.toUpperCase();
        lines.push(`${sev.padEnd(color ? 0 : 8)} ${f.ruleId} ${f.file}${f.line ? `:${f.line}` : ""}`);
        lines.push(`  ${f.title}`);
        lines.push(`  ${f.detail}`);
        lines.push(`  evidence: ${f.evidence}`);
        lines.push(`  fingerprint: ${f.fingerprint}`);
        lines.push("");
    }
    return lines;
}
// ---------------------------------------------------------------------------- markdown (PR comment)
function mdEscape(s) {
    return s.replace(/[|<>]/g, (c) => ({ "|": "\\|", "<": "&lt;", ">": "&gt;" })[c]).replace(/\n/g, " ");
}
function mdCode(s) {
    const t = s.replace(/\n/g, " ");
    const fence = t.includes("`") ? "``" : "`";
    return `${fence} ${t} ${fence}`;
}
export function markdownDiff(r) {
    const out = ["<!-- trustdiff-report -->", "### trustdiff: AI-agent surface review", ""];
    if (!r.changedSurface.length) {
        out.push("This PR does not change any AI-agent configuration or instruction files. ✅");
        return out.join("\n");
    }
    out.push(r.introduced.length
        ? `This PR changes what AI coding agents will **execute or trust** for everyone who opens this repo. New findings: **${counts(r.introduced)}**.`
        : "This PR touches agent configuration but introduces no new risky behaviour. ✅");
    out.push("");
    if (r.introduced.length) {
        out.push("| | Rule | Location | What changes |", "|---|---|---|---|");
        for (const f of r.introduced) {
            out.push(`| ${ICON[f.severity]} ${f.severity} | ${f.ruleId} | \`${mdEscape(f.file)}${f.line ? `:${f.line}` : ""}\` | ${mdEscape(f.title)} |`);
        }
        out.push("", "<details><summary>Details and evidence</summary>", "");
        for (const f of r.introduced) {
            out.push(`**${ICON[f.severity]} ${mdEscape(f.title)}** (${f.ruleId}, fingerprint \`${f.fingerprint}\`)`, "");
            out.push(mdEscape(f.detail), "");
            out.push(`Evidence: ${mdCode(f.evidence)}`, "");
        }
        out.push("</details>", "");
    }
    out.push("<details><summary>Agent surface files changed in this PR</summary>", "");
    for (const c of r.changedSurface)
        out.push(`- ${c.change}: \`${mdEscape(c.path)}\` (${c.kind})`);
    out.push("", "</details>", "");
    if (r.resolved.length)
        out.push(`Resolved: ${r.resolved.length} previously present finding(s). 🎉`, "");
    out.push(`<sub>trustdiff ${VERSION} · policy read from base branch · deterministic, no code or data leaves the runner</sub>`);
    return out.join("\n");
}
export function markdownScan(r) {
    const out = ["### trustdiff scan", "", `Surface files: ${r.surface.length}. Findings: **${counts(r.findings)}**.`, ""];
    if (r.findings.length) {
        out.push("| | Rule | Location | Finding |", "|---|---|---|---|");
        for (const f of r.findings)
            out.push(`| ${ICON[f.severity]} ${f.severity} | ${f.ruleId} | \`${mdEscape(f.file)}${f.line ? `:${f.line}` : ""}\` | ${mdEscape(f.title)} |`);
    }
    return out.join("\n");
}
// ---------------------------------------------------------------------------- SARIF 2.1.0
const SARIF_LEVEL = { critical: "error", high: "error", medium: "warning", low: "note", info: "note" };
const SECURITY_SEVERITY = { critical: "9.5", high: "8.0", medium: "5.5", low: "3.0", info: "0.0" };
export function sarif(findings) {
    const rules = new Map();
    for (const f of findings)
        if (!rules.has(f.ruleId))
            rules.set(f.ruleId, f);
    const doc = {
        $schema: "https://json.schemastore.org/sarif-2.1.0.json",
        version: "2.1.0",
        runs: [
            {
                tool: {
                    driver: {
                        name: "trustdiff",
                        version: VERSION,
                        informationUri: "https://github.com/quptey/trustdiff",
                        rules: [...rules.values()].map((f) => ({
                            id: f.ruleId,
                            name: f.ruleId,
                            shortDescription: { text: RULE_NAMES[f.ruleId] ?? f.ruleId },
                            helpUri: `https://github.com/quptey/trustdiff/blob/main/docs/rules.md#${f.ruleId.toLowerCase()}`,
                            properties: { tags: ["security", "ai-agents"], "security-severity": SECURITY_SEVERITY[f.severity] },
                        })),
                    },
                },
                results: findings.map((f) => ({
                    ruleId: f.ruleId,
                    level: SARIF_LEVEL[f.severity],
                    message: { text: `${f.title}. ${f.detail} Evidence: ${f.evidence}` },
                    locations: [
                        {
                            physicalLocation: {
                                artifactLocation: { uri: f.file },
                                region: { startLine: f.line ?? 1 },
                            },
                        },
                    ],
                    partialFingerprints: { trustdiff: f.fingerprint },
                    properties: { severity: f.severity, agent: f.agent },
                })),
            },
        ],
    };
    return JSON.stringify(doc, null, 2);
}
export const RULE_NAMES = {
    TD001: "Agent hook executes a command",
    TD002: "API endpoint or proxy redirected by repository config",
    TD003: "Environment variable alters executed code or TLS trust",
    TD004: "Agent-run helper command (apiKeyHelper, statusLine, …)",
    TD005: "Project MCP servers auto-approved",
    TD006: "Agent permission prompts or sandbox disabled",
    TD007: "Over-broad auto-approved permission",
    TD008: "Third-party plugin source or plugin enabled",
    TD010: "Local MCP server process",
    TD011: "MCP server downloads and runs an unpinned package",
    TD012: "MCP server is an inline shell script",
    TD013: "Remote MCP server",
    TD014: "Hard-coded credential in agent config",
    TD020: "VS Code task runs on folder open",
    TD021: "Copilot agent tool calls auto-approved",
    TD023: "Cursor environment command",
    TD030: "Hidden Unicode in agent instructions",
    TD031: "Hidden HTML-comment directives in agent instructions",
    TD032: "Skill bundles an executable script",
    TD033: "Download-and-execute command in agent instructions",
    TD040: "trustdiff policy changed",
    TD050: "Unparseable agent config",
};
