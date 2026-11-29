import { RULES, RULE_NAMES } from "./rules.js";
import type { DiffResult, Finding, ScanResult, Severity, Summary, Suppressed, TrustdiffConfig } from "./types.js";
import { SEVERITY_ORDER } from "./types.js";
import { VERSION } from "./version.js";

export { RULE_NAMES };

export type Format = "text" | "json" | "sarif" | "markdown";
export const FORMATS: Format[] = ["text", "json", "sarif", "markdown"];

export const REPO_URL = "https://github.com/quptey/rovliq";

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];
const ICON: Record<Severity, string> = { critical: "🛑", high: "🔴", medium: "🟠", low: "🟡", info: "⚪" };
const COLOR: Record<Severity, string> = { critical: "\x1b[1;31m", high: "\x1b[31m", medium: "\x1b[33m", low: "\x1b[36m", info: "\x1b[2m" };
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const GREEN = "\x1b[32m";
const RESET = "\x1b[0m";

export interface ReportOptions {
  color?: boolean;
  /** Threshold used for the PASSED / FAILED line. */
  failOn?: TrustdiffConfig["failOn"];
  /** Where the policy was read from (e.g. "base branch"). */
  policyOrigin?: string;
}

function countsText(s: Summary): string {
  const parts = SEVERITIES.filter((k) => s[k]).map((k) => `${s[k]} ${k}`);
  return parts.length ? parts.join(", ") : "none";
}

export function failed(findings: Finding[], failOn: TrustdiffConfig["failOn"] | undefined): boolean {
  if (!failOn || failOn === "never") return false;
  return findings.some((f) => SEVERITY_ORDER[f.severity] >= SEVERITY_ORDER[failOn]);
}

function resultLine(findings: Finding[], o: ReportOptions, c: (code: string, s: string) => string): string {
  if (!o.failOn) return "";
  if (o.failOn === "never") return `Result: ${c(BOLD, "REPORT ONLY")} (fail-on: never)`;
  return failed(findings, o.failOn)
    ? `Result: ${c("\x1b[1;31m", "FAILED")} (findings at or above ${o.failOn})`
    : `Result: ${c(GREEN, "PASSED")} (nothing at or above ${o.failOn})`;
}

// ---------------------------------------------------------------------------- text

function painter(color: boolean) {
  return (code: string, s: string) => (color ? `${code}${s}${RESET}` : s);
}

function severityBar(s: Summary, c: (code: string, s: string) => string): string {
  return SEVERITIES.filter((k) => k !== "info")
    .map((k) => c(s[k] ? COLOR[k] : DIM, `${k.toUpperCase()} ${s[k]}`))
    .join("  ");
}

function policyLines(r: { policy: { source: string; warnings: string[] }; suppressed: Suppressed[] }, o: ReportOptions): string[] {
  const out: string[] = [];
  out.push(`Policy: ${r.policy.source}${o.policyOrigin ? ` (${o.policyOrigin})` : ""}`);
  for (const w of r.policy.warnings) out.push(`  ! ${w}`);
  return out;
}

function suppressedLines(sup: Suppressed[], c: (code: string, s: string) => string): string[] {
  if (!sup.length) return [];
  const out = ["", c(BOLD, `Suppressed by policy (${sup.length}):`)];
  for (const s of sup) out.push(`  ${s.finding.ruleId} ${s.finding.file} — ${s.finding.title}`, `      reason: ${s.reason}`);
  return out;
}

function textFindings(findings: Finding[], c: (code: string, s: string) => string, diffMode: boolean): string[] {
  const lines: string[] = [];
  for (const f of findings) {
    const tag = diffMode ? (f.change === "modified" ? " (changed)" : " (new)") : "";
    lines.push(`${c(COLOR[f.severity], f.severity.toUpperCase().padEnd(8))} ${f.ruleId}  ${c(BOLD, `${f.file}${f.line ? `:${f.line}` : ""}`)}${tag}`);
    lines.push(`  ${f.title}`);
    lines.push(`  Why it matters: ${f.detail}`);
    lines.push(`  Evidence: ${f.evidence}`);
    if (f.previousEvidence !== undefined) lines.push(`  Previously: ${f.previousEvidence}`);
    if (f.remediation) lines.push(`  Fix: ${f.remediation}`);
    lines.push(c(DIM, `  fingerprint: ${f.fingerprint}`));
    lines.push("");
  }
  return lines;
}

export function textScan(r: ScanResult, colorOrOpts: boolean | ReportOptions = {}): string {
  const o: ReportOptions = typeof colorOrOpts === "boolean" ? { color: colorOrOpts } : colorOrOpts;
  const c = painter(!!o.color);
  const lines: string[] = [];
  lines.push(c(BOLD, `ROVLIQ ${VERSION} — AI agent security report`));
  lines.push(`Scan of ${r.source}`);
  lines.push(...policyLines(r, o));
  lines.push("");
  lines.push(`Agent config files inspected: ${r.surface.length}${r.surface.length ? "" : " (no AI-agent configuration found)"}`);
  for (const s of r.surface) lines.push(`  · ${s.path}  [${s.kind}]`);
  lines.push("");
  lines.push(severityBar(r.summary, c));
  lines.push("");
  lines.push(...textFindings(r.findings, c, false));
  lines.push(`Findings: ${countsText(r.summary)}`);
  lines.push(...suppressedLines(r.suppressed, c));
  const res = resultLine(r.findings, o, c);
  if (res) lines.push("", res);
  return lines.join("\n");
}

export function textDiff(r: DiffResult, colorOrOpts: boolean | ReportOptions = {}): string {
  const o: ReportOptions = typeof colorOrOpts === "boolean" ? { color: colorOrOpts } : colorOrOpts;
  const c = painter(!!o.color);
  const lines: string[] = [];
  lines.push(c(BOLD, `ROVLIQ ${VERSION} — AI agent security report`));
  lines.push(`Comparing ${r.base} → ${r.head}`);
  lines.push(...policyLines(r, o));
  lines.push("");
  lines.push(`Agent config files: ${r.surfaceFiles} inspected, ${r.changedSurface.length} changed`);
  if (!r.changedSurface.length) {
    lines.push("", c(GREEN, "This change does not touch any AI-agent configuration or instruction files. ✓"));
    const res = resultLine([], o, c);
    if (res) lines.push("", res);
    return lines.join("\n");
  }
  for (const ch of r.changedSurface) {
    const sym = ch.change === "added" ? "+" : ch.change === "deleted" ? "-" : ch.change === "renamed" ? "→" : "~";
    lines.push(`  ${sym} ${ch.path}  [${ch.kind}]${ch.from ? ` (renamed from ${ch.from})` : ""}`);
  }
  lines.push("");
  lines.push(severityBar(r.summary, c));
  lines.push("");
  if (r.introduced.length) {
    lines.push(c(BOLD, "What this change lets AI agents do or trust:"), "");
    lines.push(...textFindings(r.introduced, c, true));
  } else {
    lines.push(c(GREEN, "No new risky agent behaviour introduced. ✓"), "");
  }
  if (r.resolved.length) lines.push(`Resolved by this change: ${r.resolved.length} finding(s).`);
  lines.push(`New findings: ${countsText(r.summary)}`);
  lines.push(...suppressedLines(r.suppressed, c));
  const res = resultLine(r.introduced, o, c);
  if (res) lines.push("", res);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------- markdown (PR comment)

export const COMMENT_MARKER = "<!-- rovliq-report -->";
/** Markers written by earlier versions (as trustdiff); the Action still updates those comments. */
export const LEGACY_COMMENT_MARKERS = ["<!-- trustdiff-report -->"];

function mdEscape(s: string): string {
  return s
    .replace(/[\\`*_[\]|<>@#]/g, (c) => ({ "|": "\\|", "<": "&lt;", ">": "&gt;", "@": "@​", "#": "#​" })[c] ?? `\\${c}`)
    .replace(/\r?\n/g, " ");
}

/** Inline code that cannot be broken out of, whatever the evidence contains. */
function mdCode(s: string): string {
  const t = s.replace(/\r?\n/g, " ").replace(/[<>]/g, (c) => (c === "<" ? "‹" : "›"));
  let fence = "`";
  while (t.includes(fence)) fence += "`";
  return `${fence} ${t} ${fence}`;
}

function mdPath(f: { file: string; line?: number }): string {
  return mdCode(`${f.file}${f.line ? `:${f.line}` : ""}`);
}

function mdPolicy(r: { policy: { source: string; warnings: string[] }; suppressed: Suppressed[] }, o: ReportOptions): string[] {
  const out: string[] = [];
  if (r.suppressed.length) {
    out.push(`<details><summary>Suppressed by policy (${r.suppressed.length})</summary>`, "");
    for (const s of r.suppressed) out.push(`- ${s.finding.ruleId} ${mdPath(s.finding)}: ${mdEscape(s.finding.title)} — reason: ${mdEscape(s.reason)}`);
    out.push("", "</details>", "");
  }
  if (r.policy.warnings.length) {
    out.push("**Policy warnings**", "");
    for (const w of r.policy.warnings) out.push(`- ⚠️ ${mdEscape(w)}`);
    out.push("");
  }
  out.push(`<sub>ROVLIQ ${VERSION} · policy: ${mdEscape(r.policy.source)}${o.policyOrigin ? ` (${mdEscape(o.policyOrigin)})` : ""} · deterministic, nothing is executed and no data leaves the runner · [docs](${REPO_URL}#readme)</sub>`);
  return out;
}

function mdResult(findings: Finding[], o: ReportOptions): string[] {
  if (!o.failOn) return [];
  if (o.failOn === "never") return ["**Result: report only** (fail-on: never)", ""];
  return failed(findings, o.failOn) ? [`**Result: ❌ failed** (findings at or above \`${o.failOn}\`)`, ""] : [`**Result: ✅ passed** (nothing at or above \`${o.failOn}\`)`, ""];
}

export function markdownDiff(r: DiffResult, o: ReportOptions = {}): string {
  const out: string[] = [COMMENT_MARKER, "### ROVLIQ: what this PR changes for AI coding agents", ""];
  if (!r.changedSurface.length) {
    out.push("This PR does not change any AI-agent configuration or instruction files. ✅", "");
    out.push(...mdResult([], o));
    out.push(...mdPolicy(r, o));
    return out.join("\n");
  }
  const s = r.summary;
  out.push(
    r.introduced.length
      ? `This PR changes what AI coding agents will **execute or trust** for everyone who opens this repository. New findings: **${countsText(s)}**.`
      : "This PR touches agent configuration but introduces no new risky behaviour. ✅",
    "",
  );
  out.push(...mdResult(r.introduced, o));
  if (r.introduced.length) {
    out.push("| Severity | Rule | Location | What changes |", "|---|---|---|---|");
    for (const f of r.introduced) {
      out.push(`| ${ICON[f.severity]} ${f.severity} | ${f.ruleId} | ${mdPath(f)} | ${f.change === "modified" ? "**changed:** " : ""}${mdEscape(f.title)} |`);
    }
    out.push("", "<details><summary>Why it matters, evidence and fixes</summary>", "");
    for (const f of r.introduced) {
      out.push(`#### ${ICON[f.severity]} ${f.ruleId}: ${mdEscape(f.title)}`, "");
      out.push(`${mdEscape(f.detail)}`, "");
      out.push(`- Location: ${mdPath(f)}`);
      out.push(`- Evidence: ${mdCode(f.evidence)}`);
      if (f.previousEvidence !== undefined) out.push(`- Previously: ${mdCode(f.previousEvidence)}`);
      if (f.remediation) out.push(`- Fix: ${mdEscape(f.remediation)}`);
      out.push(`- Fingerprint: \`${f.fingerprint}\``, "");
    }
    out.push("</details>", "");
  }
  out.push("<details><summary>Agent configuration files changed in this PR</summary>", "");
  for (const c of r.changedSurface) out.push(`- ${c.change}: ${mdCode(c.path)} (${c.kind})${c.from ? ` from ${mdCode(c.from)}` : ""}`);
  out.push("", "</details>", "");
  if (r.resolved.length) out.push(`Resolved: ${r.resolved.length} previously present finding(s). 🎉`, "");
  out.push(...mdPolicy(r, o));
  return out.join("\n");
}

export function markdownScan(r: ScanResult, o: ReportOptions = {}): string {
  const out = [COMMENT_MARKER, "### ROVLIQ scan", "",`Agent config files inspected: ${r.surface.length}. Findings: **${countsText(r.summary)}**.`, ""];
  out.push(...mdResult(r.findings, o));
  if (r.findings.length) {
    out.push("| Severity | Rule | Location | Finding |", "|---|---|---|---|");
    for (const f of r.findings) out.push(`| ${ICON[f.severity]} ${f.severity} | ${f.ruleId} | ${mdPath(f)} | ${mdEscape(f.title)} |`);
    out.push("");
  }
  out.push(...mdPolicy(r, o));
  return out.join("\n");
}

// ---------------------------------------------------------------------------- SARIF 2.1.0

const SARIF_LEVEL: Record<Severity, "error" | "warning" | "note"> = { critical: "error", high: "error", medium: "warning", low: "note", info: "note" };
const SECURITY_SEVERITY: Record<Severity, string> = { critical: "9.5", high: "8.0", medium: "5.5", low: "3.0", info: "0.0" };

export function sarif(findings: Finding[]): string {
  const used = [...new Set(findings.map((f) => f.ruleId))].sort();
  const ruleIndex = new Map(used.map((id, i) => [id, i]));
  const doc = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "rovliq",
            version: VERSION,
            semanticVersion: VERSION,
            informationUri: REPO_URL,
            rules: used.map((id) => {
              const r = RULES[id];
              return {
                id,
                name: (r?.name ?? id).replace(/[^A-Za-z0-9]+(.)?/g, (_, ch: string | undefined) => (ch ? ch.toUpperCase() : "")).replace(/^./, (x) => x.toUpperCase()),
                shortDescription: { text: r?.name ?? id },
                fullDescription: { text: r?.description ?? id },
                help: { text: r ? `${r.description}\n\nFix: ${r.remediation}` : id, markdown: r ? `${r.description}\n\n**Fix:** ${r.remediation}` : id },
                helpUri: `${REPO_URL}/blob/main/docs/rules.md#${id.toLowerCase()}`,
                defaultConfiguration: { level: SARIF_LEVEL[r?.severity ?? "medium"] },
                properties: { tags: ["security", "ai-agents", r?.category ?? "other"], "security-severity": SECURITY_SEVERITY[r?.severity ?? "medium"] },
              };
            }),
          },
        },
        results: findings.map((f) => ({
          ruleId: f.ruleId,
          ruleIndex: ruleIndex.get(f.ruleId),
          level: SARIF_LEVEL[f.severity],
          message: { text: `${f.title}. ${f.detail} Evidence: ${f.evidence}${f.remediation ? ` Fix: ${f.remediation}` : ""}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: encodeURI(f.file), uriBaseId: "%SRCROOT%" },
                // Lines are only reported when ROVLIQ located them unambiguously.
                ...(f.line ? { region: { startLine: f.line } } : {}),
              },
            },
          ],
          // Key kept from the pre-rename name so existing code-scanning alerts keep matching.
          partialFingerprints: { "trustdiff/v1": f.fingerprint },
          properties: { severity: f.severity, "security-severity": SECURITY_SEVERITY[f.severity], agent: f.agent, ...(f.change ? { change: f.change } : {}) },
        })),
      },
    ],
  };
  return JSON.stringify(doc, null, 2);
}
