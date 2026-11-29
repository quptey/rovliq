#!/usr/bin/env node
/**
 * Helpers used by action.yml only (not part of the public CLI).
 *
 *   node dist/action.js annotate <report.json>   Print workflow annotations + step outputs
 *   node dist/action.js comment                  Create or update the single PR comment
 *
 * All inputs come from the environment, never from shell interpolation.
 * These helpers never fail the job: problems become warnings.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { upsertComment } from "./github.js";
/** Escaping for workflow commands (https://github.com/actions/toolkit/blob/main/packages/core/src/command.ts). */
export function escapeData(s) {
    return s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
export function escapeProperty(s) {
    return escapeData(s).replace(/:/g, "%3A").replace(/,/g, "%2C");
}
const LEVEL = { critical: "error", high: "error", medium: "warning", low: "notice", info: "notice" };
export function annotations(report, max = 50) {
    const findings = report.mode === "diff" ? report.introduced : report.findings;
    const out = findings.slice(0, max).map((f) => {
        const props = [`file=${escapeProperty(f.file)}`, ...(f.line ? [`line=${f.line}`] : []), `title=${escapeProperty(`trustdiff ${f.ruleId} (${f.severity})`)}`];
        return `::${LEVEL[f.severity]} ${props.join(",")}::${escapeData(`${f.title}. ${f.detail} Fix: ${f.remediation}`)}`;
    });
    if (findings.length > max)
        out.push(`::notice title=trustdiff::${findings.length - max} more finding(s) not annotated; see the job summary.`);
    return out;
}
function setOutput(name, value) {
    const file = process.env.GITHUB_OUTPUT;
    if (file)
        appendFileSync(file, `${name}=${value}\n`);
}
export async function main(argv) {
    const env = process.env;
    if (argv[0] === "annotate") {
        let report;
        try {
            report = JSON.parse(readFileSync(argv[1], "utf8"));
        }
        catch {
            setOutput("findings", "0");
            setOutput("changed", "0");
            return;
        }
        for (const line of annotations(report))
            console.log(line);
        const findings = report.mode === "diff" ? report.introduced : report.findings;
        setOutput("findings", String(findings.length));
        setOutput("changed", String(report.mode === "diff" ? report.changedSurface.length : report.surface.length));
        for (const w of report.policy?.warnings ?? [])
            console.log(`::warning title=trustdiff policy::${escapeData(w)}`);
        return;
    }
    if (argv[0] === "comment") {
        const token = env.TRUSTDIFF_TOKEN ?? "";
        if (!token) {
            console.log("::warning title=trustdiff::No token available; skipping the PR comment. The report is in the job summary.");
            return;
        }
        const r = await upsertComment({
            apiUrl: env.GITHUB_API_URL ?? "https://api.github.com",
            token,
            repo: env.GITHUB_REPOSITORY ?? "",
            pr: Number(env.TRUSTDIFF_PR),
            body: readFileSync(env.TRUSTDIFF_BODY_FILE ?? "", "utf8"),
            author: env.TRUSTDIFF_COMMENT_AUTHOR || undefined,
            skipIfNew: env.TRUSTDIFF_SKIP_IF_NEW === "true",
        });
        if (r.action === "failed")
            console.log(`::warning title=trustdiff::Could not post the PR comment (${escapeData(r.reason ?? "unknown error")})`);
        else
            console.log(`trustdiff: PR comment ${r.action}${r.id ? ` (id ${r.id})` : ""}${r.reason ? `: ${r.reason}` : ""}`);
        setOutput("comment", r.action);
        return;
    }
    console.log(`::warning title=trustdiff::unknown action helper command ${escapeData(argv[0] ?? "")}`);
}
const isMain = (() => {
    try {
        return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
    }
    catch {
        return false;
    }
})();
if (isMain) {
    main(process.argv.slice(2)).catch((e) => console.log(`::warning title=trustdiff::${escapeData(e.message)}`));
}
