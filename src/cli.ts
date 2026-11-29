#!/usr/bin/env node
import { realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseConfig, isSeverity, CONFIG_FILE } from "./config.js";
import { diff, exceedsThreshold, scan } from "./engine.js";
import { FORMATS, RULE_NAMES, markdownDiff, markdownScan, sarif, textDiff, textScan, type Format } from "./report.js";
import { GitRefSource, WorkTreeSource, git, isSafeRef } from "./sources.js";
import type { FileSource, Severity } from "./types.js";
import { VERSION } from "./version.js";

const HELP = `trustdiff ${VERSION}
See what a pull request lets AI coding agents execute.

Usage:
  trustdiff diff [--base <ref>] [--head <ref>] [options]   Only findings introduced by a change
  trustdiff scan [path] [options]                          Everything risky in a tree
  trustdiff rules                                          List rules

Diff options:
  --base <ref>        Base revision (default: origin/$GITHUB_BASE_REF, origin/main, main)
  --head <ref>        Head revision (default: the working tree)
  --repo <path>       Git repository (default: current directory)
  --no-merge-base     Compare against the base tip instead of the merge-base

Common options:
  --format <f>        ${FORMATS.join(" | ")} (default: text)
  --output <file>     Write the main report to a file instead of stdout
  --sarif <file>      Also write SARIF 2.1.0 (for GitHub code scanning)
  --markdown <file>   Also write a Markdown summary (for PR comments / job summary)
  --fail-on <sev>     critical | high | medium | low | info | never (default: from ${CONFIG_FILE} or high)
  --no-color          Disable ANSI colours
  -h, --help          Show help
  -v, --version       Show version

Exit codes: 0 = ok, 1 = findings at or above --fail-on, 2 = usage or runtime error.
`;

interface Args {
  cmd: string;
  positional: string[];
  flags: Map<string, string | true>;
}

const VALUE_FLAGS = new Set(["--base", "--head", "--repo", "--format", "--output", "--sarif", "--markdown", "--fail-on"]);
const BOOL_FLAGS = new Set(["--no-merge-base", "--no-color", "--help", "-h", "--version", "-v"]);

export function parseArgs(argv: string[]): Args {
  const flags = new Map<string, string | true>();
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline: string | undefined;
    if (a.startsWith("--") && a.includes("=")) {
      inline = a.slice(a.indexOf("=") + 1);
      a = a.slice(0, a.indexOf("="));
    }
    if (VALUE_FLAGS.has(a)) {
      const v = inline ?? argv[++i];
      if (v === undefined || (inline === undefined && v.startsWith("--"))) throw new UsageError(`${a} needs a value`);
      flags.set(a, v);
    } else if (BOOL_FLAGS.has(a)) flags.set(a, true);
    else if (a.startsWith("-")) throw new UsageError(`unknown option ${a}`);
    else positional.push(a);
  }
  const cmd = positional.shift() ?? "";
  return { cmd, positional, flags };
}

class UsageError extends Error {}

function str(args: Args, k: string): string | undefined {
  const v = args.flags.get(k);
  return typeof v === "string" ? v : undefined;
}

function resolveFailOn(args: Args, fromConfig: Severity): Severity | "never" {
  const v = str(args, "--fail-on");
  if (v === undefined) return fromConfig;
  if (v === "never" || isSeverity(v)) return v;
  throw new UsageError(`--fail-on must be critical|high|medium|low|info|never`);
}

function resolveFormat(args: Args): Format {
  const f = str(args, "--format") ?? "text";
  if (!FORMATS.includes(f as Format)) throw new UsageError(`--format must be one of ${FORMATS.join(", ")}`);
  return f as Format;
}

function refExists(repo: string, ref: string): boolean {
  try {
    git(repo, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return true;
  } catch {
    return false;
  }
}

function defaultBase(repo: string): string {
  const candidates: string[] = [];
  const gh = process.env.GITHUB_BASE_REF;
  if (gh && isSafeRef(gh)) candidates.push(`origin/${gh}`, gh);
  candidates.push("origin/main", "main", "origin/master", "master");
  for (const c of candidates) if (refExists(repo, c)) return c;
  throw new UsageError("could not find a base revision; pass --base <ref>");
}

function emitOutput(text: string, file: string | undefined): void {
  if (file) writeFileSync(file, text.endsWith("\n") ? text : text + "\n");
  else process.stdout.write(text.endsWith("\n") ? text : text + "\n");
}

export function run(argv: string[]): number {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write(`trustdiff: ${(e as Error).message}\n\n${HELP}`);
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
      for (const [id, name] of Object.entries(RULE_NAMES)) process.stdout.write(`${id}  ${name}\n`);
      return 0;
    }

    if (args.cmd === "scan") {
      const root = resolve(args.positional[0] ?? ".");
      const source = new WorkTreeSource(root);
      const config = parseConfig(source.read(CONFIG_FILE));
      const failOn = resolveFailOn(args, config.failOn);
      const format = resolveFormat(args);
      const result = scan(source, config);
      const main =
        format === "json" ? JSON.stringify(result, null, 2) : format === "sarif" ? sarif(result.findings) : format === "markdown" ? markdownScan(result) : textScan(result, color);
      emitOutput(main, str(args, "--output"));
      const sf = str(args, "--sarif");
      if (sf) writeFileSync(sf, sarif(result.findings) + "\n");
      const mf = str(args, "--markdown");
      if (mf) writeFileSync(mf, markdownScan(result) + "\n");
      return failOn !== "never" && exceedsThreshold(result.findings, failOn) ? 1 : 0;
    }

    if (args.cmd === "diff") {
      const repo = resolve(str(args, "--repo") ?? ".");
      git(repo, ["rev-parse", "--git-dir"]);
      const baseName = str(args, "--base") ?? defaultBase(repo);
      let baseRef = baseName;
      let baseLabel = baseName;
      const headRef = str(args, "--head");
      for (const r of [baseName, headRef]) if (r !== undefined && !isSafeRef(r)) throw new UsageError(`unsafe revision: ${r}`);
      if (!args.flags.has("--no-merge-base")) {
        try {
          const mb = git(repo, ["merge-base", baseRef, headRef ?? "HEAD"]).trim();
          if (mb) {
            baseRef = mb;
            baseLabel = `${baseName} (merge-base ${mb.slice(0, 7)})`;
          }
        } catch {
          process.stderr.write(`trustdiff: warning: no merge-base between ${baseRef} and ${headRef ?? "HEAD"} (shallow clone?); comparing against ${baseRef} directly.\n`);
        }
      }
      const base: FileSource = new GitRefSource(repo, baseRef, baseLabel);
      const head: FileSource = headRef ? new GitRefSource(repo, headRef) : new WorkTreeSource(repo);
      const config = parseConfig(base.read(CONFIG_FILE));
      const failOn = resolveFailOn(args, config.failOn);
      const format = resolveFormat(args);
      const result = diff(base, head, config);
      const main =
        format === "json"
          ? JSON.stringify(result, null, 2)
          : format === "sarif"
            ? sarif(result.introduced)
            : format === "markdown"
              ? markdownDiff(result)
              : textDiff(result, color);
      emitOutput(main, str(args, "--output"));
      const sf = str(args, "--sarif");
      if (sf) writeFileSync(sf, sarif(result.introduced) + "\n");
      const mf = str(args, "--markdown");
      if (mf) writeFileSync(mf, markdownDiff(result) + "\n");
      return failOn !== "never" && exceedsThreshold(result.introduced, failOn) ? 1 : 0;
    }

    throw new UsageError(`unknown command "${args.cmd}"`);
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`trustdiff: ${e.message}\n\nRun "trustdiff --help" for usage.\n`);
      return 2;
    }
    const err = e as Error & { stderr?: string };
    process.stderr.write(`trustdiff: error: ${err.stderr?.toString().trim() || err.message}\n`);
    return 2;
  }
}

const isMain = (() => {
  try {
    return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain || process.env.TRUSTDIFF_FORCE_MAIN === "1") {
  process.exitCode = run(process.argv.slice(2));
}
