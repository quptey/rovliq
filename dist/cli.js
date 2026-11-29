#!/usr/bin/env node
import { realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { ConfigError, isSeverity, loadConfigFrom } from "./config.js";
import { diff, scan } from "./engine.js";
import { FORMATS, failed, markdownDiff, markdownScan, sarif, textDiff, textScan } from "./report.js";
import { RULES } from "./rules.js";
import { GitRefSource, GitWorkTreeSource, WorkTreeSource, git, isSafeRef } from "./sources.js";
import { VERSION } from "./version.js";
const HELP = `ROVLIQ ${VERSION} — AI agent security scanner for pull requests
Shows what a change lets AI coding agents execute or trust.
(The command is also available as "trustdiff", its former name.)

Usage:
  rovliq scan [path] [options]             Everything risky in the agent config of a directory
  rovliq scan --base <ref> [options]       Only what changed since <ref> (same as "diff")
  rovliq diff [--base <ref>] [options]     Only findings introduced by a change
  rovliq rules [--format json]             List rules
  rovliq explain <rule-id>                 Explain one rule

Diff options:
  --base <ref>        Base revision. Default: origin/$GITHUB_BASE_REF, then origin/main, main,
                      origin/master, master. Use --base HEAD for uncommitted changes.
  --head <ref>        Head revision (default: the working tree, git-ignored files excluded)
  --repo <path>       Git repository (default: current directory)
  --no-merge-base     Compare against the base tip instead of the merge-base

Common options:
  --format <f>        ${FORMATS.join(" | ")} (default: text)
  --output <file>     Write the main report to a file instead of stdout
  --sarif <file>      Also write SARIF 2.1.0 (GitHub code scanning)
  --markdown <file>   Also write a Markdown report (PR comment / job summary)
  --json <file>       Also write the JSON report
  --config <file>     Policy file, relative to the repository root
                      (default: .rovliq.yml/.yaml/.json; legacy .trustdiff.* still read).
                      In diff mode it is always read from the BASE revision.
  --fail-on <sev>     critical | high | medium | low | info | never (default: policy, else high)
  --strict            Fail on any finding of severity low or above (same as --fail-on low)
  --no-color          Disable ANSI colours (also NO_COLOR=1)
  -h, --help          Show help
  -v, --version       Show version

Exit codes: 0 = passed, 1 = findings at or above the fail-on threshold, 2 = usage or runtime error.
ROVLIQ never executes, installs or downloads anything it analyses, and sends no data anywhere.
`;
const VALUE_FLAGS = new Set(["--base", "--head", "--repo", "--format", "--output", "--sarif", "--markdown", "--json", "--fail-on", "--config"]);
const BOOL_FLAGS = new Set(["--no-merge-base", "--no-color", "--strict", "--help", "-h", "--version", "-v"]);
export class UsageError extends Error {
}
export function parseArgs(argv) {
    const flags = new Map();
    const positional = [];
    for (let i = 0; i < argv.length; i++) {
        let a = argv[i];
        let inline;
        if (a === "--") {
            positional.push(...argv.slice(i + 1));
            break;
        }
        if (a.startsWith("--") && a.includes("=")) {
            inline = a.slice(a.indexOf("=") + 1);
            a = a.slice(0, a.indexOf("="));
        }
        if (VALUE_FLAGS.has(a)) {
            const v = inline ?? argv[++i];
            if (v === undefined || v === "" || (inline === undefined && v.startsWith("-")))
                throw new UsageError(`${a} needs a value`);
            flags.set(a, v);
        }
        else if (BOOL_FLAGS.has(a)) {
            if (inline !== undefined)
                throw new UsageError(`${a} does not take a value`);
            flags.set(a, true);
        }
        else if (a.startsWith("-"))
            throw new UsageError(`unknown option ${a}`);
        else
            positional.push(a);
    }
    const cmd = positional.shift() ?? "";
    return { cmd, positional, flags };
}
function str(args, k) {
    const v = args.flags.get(k);
    return typeof v === "string" ? v : undefined;
}
function resolveFailOn(args, fromConfig) {
    const v = str(args, "--fail-on");
    if (v !== undefined && args.flags.has("--strict"))
        throw new UsageError("use either --strict or --fail-on, not both");
    if (args.flags.has("--strict"))
        return "low";
    if (v === undefined)
        return fromConfig;
    if (v === "never" || isSeverity(v))
        return v;
    throw new UsageError(`--fail-on must be critical|high|medium|low|info|never`);
}
function resolveFormat(args) {
    const f = str(args, "--format") ?? "text";
    if (!FORMATS.includes(f))
        throw new UsageError(`--format must be one of ${FORMATS.join(", ")}`);
    return f;
}
function refExists(repo, ref) {
    try {
        git(repo, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
        return true;
    }
    catch {
        return false;
    }
}
function defaultBase(repo) {
    const candidates = [];
    const gh = process.env.GITHUB_BASE_REF;
    if (gh && isSafeRef(gh))
        candidates.push(`origin/${gh}`, gh);
    candidates.push("origin/main", "main", "origin/master", "master");
    for (const c of candidates)
        if (refExists(repo, c))
            return c;
    throw new UsageError("could not find a base revision (tried " + candidates.join(", ") + "); pass --base <ref>");
}
function write(text, file) {
    const t = text.endsWith("\n") ? text : text + "\n";
    if (file)
        writeFileSync(file, t);
    else
        process.stdout.write(t);
}
function rulesList(format) {
    if (format === "json")
        return JSON.stringify(Object.values(RULES), null, 2);
    return Object.values(RULES)
        .map((r) => `${r.id}  ${r.severity.padEnd(8)} ${r.category.padEnd(18)} ${r.name}${r.diffOnly ? " (diff only)" : ""}`)
        .join("\n");
}
function explain(id) {
    const r = RULES[id.toUpperCase()];
    if (!r)
        throw new UsageError(`unknown rule ${id}; run "rovliq rules"`);
    return [
        `${r.id}: ${r.name}`,
        `Category: ${r.category}   Default severity: ${r.severity}${r.diffOnly ? "   (diff mode only)" : ""}`,
        "",
        r.description,
        "",
        `Fix: ${r.remediation}`,
        `Docs: https://github.com/quptey/rovliq/blob/main/docs/rules.md#${r.id.toLowerCase()}`,
    ].join("\n");
}
export function run(argv) {
    let args;
    try {
        args = parseArgs(argv);
    }
    catch (e) {
        process.stderr.write(`rovliq: ${e.message}\n\nRun "rovliq --help" for usage.\n`);
        return 2;
    }
    if (args.flags.has("--version") || args.flags.has("-v")) {
        process.stdout.write(`${VERSION}\n`);
        return 0;
    }
    if (args.flags.has("--help") || args.flags.has("-h") || args.cmd === "" || args.cmd === "help") {
        process.stdout.write(HELP);
        return args.cmd === "" && !args.flags.has("--help") && !args.flags.has("-h") ? 2 : 0;
    }
    const color = !args.flags.has("--no-color") && !process.env.NO_COLOR && process.stdout.isTTY === true && !str(args, "--output");
    try {
        if (args.cmd === "rules") {
            write(rulesList(resolveFormat(args)), str(args, "--output"));
            return 0;
        }
        if (args.cmd === "explain") {
            if (!args.positional[0])
                throw new UsageError("explain needs a rule id, e.g. rovliq explain TD001");
            write(explain(args.positional[0]), undefined);
            return 0;
        }
        const isDiff = args.cmd === "diff" || (args.cmd === "scan" && (args.flags.has("--base") || args.flags.has("--head")));
        if (args.cmd === "scan" && !isDiff) {
            for (const f of ["--repo", "--no-merge-base"])
                if (args.flags.has(f))
                    throw new UsageError(`${f} only applies to diffs (use --base)`);
            if (args.positional.length > 1)
                throw new UsageError("scan takes at most one path");
            const root = resolve(args.positional[0] ?? ".");
            const source = new WorkTreeSource(root);
            const config = loadConfigFrom(source, str(args, "--config"));
            const failOn = resolveFailOn(args, config.failOn);
            const format = resolveFormat(args);
            const result = scan(source, config);
            const opts = { color, failOn, policyOrigin: "scanned directory" };
            const main = format === "json" ? JSON.stringify(result, null, 2) : format === "sarif" ? sarif(result.findings) : format === "markdown" ? markdownScan(result, opts) : textScan(result, opts);
            write(main, str(args, "--output"));
            writeExtras(args, () => sarif(result.findings), () => markdownScan(result, { ...opts, color: false }), () => JSON.stringify(result, null, 2));
            return failed(result.findings, failOn) ? 1 : 0;
        }
        if (isDiff) {
            if (args.cmd === "scan" && args.positional.length)
                throw new UsageError("scan --base compares git revisions; use --repo <path> instead of a path");
            if (args.cmd === "diff" && args.positional.length)
                throw new UsageError(`unexpected argument ${args.positional[0]}`);
            const requested = resolve(str(args, "--repo") ?? ".");
            const repo = git(requested, ["rev-parse", "--show-toplevel"]).trim() || requested;
            const baseName = str(args, "--base") ?? defaultBase(repo);
            const headRef = str(args, "--head");
            for (const r of [baseName, headRef])
                if (r !== undefined && !isSafeRef(r))
                    throw new UsageError(`unsafe revision: ${r}`);
            if (!refExists(repo, baseName))
                throw new UsageError(`base revision not found: ${baseName}${process.env.GITHUB_ACTIONS ? " (is actions/checkout using fetch-depth: 0?)" : ""}`);
            if (headRef && !refExists(repo, headRef))
                throw new UsageError(`head revision not found: ${headRef}`);
            let baseRef = baseName;
            let baseLabel = baseName;
            if (!args.flags.has("--no-merge-base")) {
                try {
                    const mb = git(repo, ["merge-base", baseRef, headRef ?? "HEAD"]).trim();
                    if (mb) {
                        baseRef = mb;
                        baseLabel = `${baseName} (merge-base ${mb.slice(0, 7)})`;
                    }
                }
                catch {
                    process.stderr.write(`rovliq: warning: no merge-base between ${baseRef} and ${headRef ?? "HEAD"} (shallow clone? use fetch-depth: 0); comparing against ${baseRef} directly.\n`);
                }
            }
            const base = new GitRefSource(repo, baseRef, baseLabel);
            const head = headRef ? new GitRefSource(repo, headRef) : new GitWorkTreeSource(repo);
            // Security: the policy always comes from the base revision.
            const config = loadConfigFrom(base, str(args, "--config"));
            const failOn = resolveFailOn(args, config.failOn);
            const format = resolveFormat(args);
            const result = diff(base, head, config);
            const opts = { color, failOn, policyOrigin: "read from the base revision" };
            const main = format === "json" ? JSON.stringify(result, null, 2) : format === "sarif" ? sarif(result.introduced) : format === "markdown" ? markdownDiff(result, opts) : textDiff(result, opts);
            write(main, str(args, "--output"));
            writeExtras(args, () => sarif(result.introduced), () => markdownDiff(result, { ...opts, color: false }), () => JSON.stringify(result, null, 2));
            return failed(result.introduced, failOn) ? 1 : 0;
        }
        throw new UsageError(`unknown command "${args.cmd}"`);
    }
    catch (e) {
        if (e instanceof UsageError) {
            process.stderr.write(`rovliq: ${e.message}\n\nRun "rovliq --help" for usage.\n`);
            return 2;
        }
        if (e instanceof ConfigError) {
            process.stderr.write(`rovliq: invalid policy: ${e.message}\n`);
            return 2;
        }
        const err = e;
        process.stderr.write(`rovliq: error: ${err.stderr?.toString().trim() || err.message}\n`);
        return 2;
    }
}
function writeExtras(args, sarifFn, mdFn, jsonFn) {
    const sf = str(args, "--sarif");
    if (sf)
        writeFileSync(sf, sarifFn() + "\n");
    const mf = str(args, "--markdown");
    if (mf)
        writeFileSync(mf, mdFn() + "\n");
    const jf = str(args, "--json");
    if (jf)
        writeFileSync(jf, jsonFn() + "\n");
}
const isMain = (() => {
    try {
        return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
    }
    catch {
        return false;
    }
})();
if (isMain || process.env.TRUSTDIFF_FORCE_MAIN === "1") {
    process.exitCode = run(process.argv.slice(2));
}
