import { isRecord, parseJsonc } from "./jsonc.js";
import type { IgnoreRule, Severity, TrustdiffConfig } from "./types.js";
import { SEVERITY_ORDER } from "./types.js";

export const CONFIG_FILE = ".trustdiff.json";

export const DEFAULT_CONFIG: TrustdiffConfig = { failOn: "high", ignore: [], allowHosts: [] };

export function isSeverity(v: unknown): v is Severity {
  return typeof v === "string" && v in SEVERITY_ORDER;
}

/** Parses .trustdiff.json. Throws with a readable message on invalid content. */
export function parseConfig(text: string | undefined): TrustdiffConfig {
  if (text === undefined) return { ...DEFAULT_CONFIG, ignore: [], allowHosts: [] };
  const j = parseJsonc(text);
  if (!isRecord(j)) throw new Error(`${CONFIG_FILE} is not a valid JSON object`);
  const cfg: TrustdiffConfig = { ...DEFAULT_CONFIG, ignore: [], allowHosts: [] };
  if (j.failOn !== undefined) {
    if (!isSeverity(j.failOn)) throw new Error(`${CONFIG_FILE}: failOn must be one of ${Object.keys(SEVERITY_ORDER).join(", ")}`);
    cfg.failOn = j.failOn;
  }
  if (j.allowHosts !== undefined) {
    if (!Array.isArray(j.allowHosts) || !j.allowHosts.every((h) => typeof h === "string"))
      throw new Error(`${CONFIG_FILE}: allowHosts must be an array of hostnames`);
    cfg.allowHosts = j.allowHosts;
  }
  if (j.ignore !== undefined) {
    if (!Array.isArray(j.ignore)) throw new Error(`${CONFIG_FILE}: ignore must be an array`);
    for (const r of j.ignore) {
      if (!isRecord(r)) throw new Error(`${CONFIG_FILE}: each ignore entry must be an object`);
      const rule: IgnoreRule = {};
      for (const k of ["rule", "path", "fingerprint", "reason"] as const) {
        if (r[k] !== undefined) {
          if (typeof r[k] !== "string") throw new Error(`${CONFIG_FILE}: ignore.${k} must be a string`);
          rule[k] = r[k] as string;
        }
      }
      if (!rule.rule && !rule.path && !rule.fingerprint) throw new Error(`${CONFIG_FILE}: ignore entries need rule, path or fingerprint`);
      cfg.ignore.push(rule);
    }
  }
  return cfg;
}

export function isIgnored(f: { ruleId: string; file: string; fingerprint: string }, cfg: TrustdiffConfig): boolean {
  return cfg.ignore.some(
    (r) =>
      (!r.rule || r.rule === f.ruleId) &&
      (!r.path || globMatch(r.path, f.file)) &&
      (!r.fingerprint || r.fingerprint === f.fingerprint),
  );
}

/** Supports `*` (within a path segment) and `**` (across segments). */
export function globMatch(glob: string, path: string): boolean {
  const re = glob
    .split("**")
    .map((part) => part.split("*").map(escapeRe).join("[^/]*"))
    .join(".*");
  return new RegExp(`^${re}$`).test(path);
}

function escapeRe(s: string): string {
  return s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}
