import { isRecord, parseJsonc } from "./jsonc.js";
import { RULES } from "./rules.js";
import { SEVERITY_ORDER } from "./types.js";
import { parseYaml, YamlError } from "./yaml.js";
/** Policy files looked up (in this order) when no explicit path is given. `.trustdiff.*` are the pre-rename names, still supported. */
export const CONFIG_FILES = [".rovliq.yml", ".rovliq.yaml", ".rovliq.json", ".trustdiff.yml", ".trustdiff.yaml", ".trustdiff.json"];
/** @deprecated kept for API compatibility; see CONFIG_FILES. */
export const CONFIG_FILE = ".rovliq.json";
/** Rules that the policy itself cannot disable. */
const UNDISABLEABLE = new Set(["TD040"]);
export function defaultConfig() {
    return { failOn: "high", ignore: [], allowHosts: [], rules: {}, warnings: [], source: "built-in defaults" };
}
export const DEFAULT_CONFIG = defaultConfig();
export function isSeverity(v) {
    return typeof v === "string" && Object.prototype.hasOwnProperty.call(SEVERITY_ORDER, v);
}
export class ConfigError extends Error {
}
/**
 * Parses a ROVLIQ policy (YAML or JSON/JSONC). Throws ConfigError with a readable
 * message on invalid content: a broken policy must fail loudly, never silently disable checks.
 */
export function parseConfig(text, opts = {}) {
    const name = opts.name ?? CONFIG_FILE;
    const cfg = defaultConfig();
    if (text === undefined)
        return cfg;
    cfg.source = name;
    let j;
    if (/\.ya?ml$/i.test(name)) {
        try {
            j = parseYaml(text);
        }
        catch (e) {
            if (e instanceof YamlError)
                throw new ConfigError(`${name}: ${e.message}`);
            throw e;
        }
        if (j === undefined || j === null)
            return cfg;
    }
    else {
        if (text.trim() === "")
            return cfg;
        j = parseJsonc(text);
    }
    if (!isRecord(j))
        throw new ConfigError(`${name} is not a valid ${/\.ya?ml$/i.test(name) ? "YAML mapping" : "JSON object"}`);
    const known = new Set(["version", "failOn", "fail-on", "allowHosts", "allow-hosts", "rules", "allowlist", "ignore", "$schema"]);
    for (const k of Object.keys(j))
        if (!known.has(k))
            throw new ConfigError(`${name}: unknown key "${k}" (allowed: ${[...known].filter((x) => x !== "$schema").join(", ")})`);
    if (j.version !== undefined && j.version !== 1)
        throw new ConfigError(`${name}: version must be 1`);
    const failOn = j.failOn ?? j["fail-on"];
    if (failOn !== undefined) {
        if (failOn !== "never" && !isSeverity(failOn))
            throw new ConfigError(`${name}: failOn must be one of ${Object.keys(SEVERITY_ORDER).join(", ")}, never`);
        cfg.failOn = failOn;
        if (failOn === "never")
            cfg.warnings.push("policy sets failOn: never; ROVLIQ will report but never fail the check");
    }
    const hosts = j.allowHosts ?? j["allow-hosts"];
    if (hosts !== undefined) {
        if (!Array.isArray(hosts) || !hosts.every((h) => typeof h === "string" && h.trim() !== ""))
            throw new ConfigError(`${name}: allowHosts must be a list of hostnames`);
        for (const h of hosts) {
            if (h === "*" || h === "*.*" || /^\*\.[a-z]+$/i.test(h))
                throw new ConfigError(`${name}: allowHosts entry "${h}" is too broad`);
            if (h.includes("/") || h.includes(":"))
                throw new ConfigError(`${name}: allowHosts entry "${h}" must be a bare hostname (no scheme, port or path)`);
        }
        cfg.allowHosts = hosts.map((h) => h.trim().toLowerCase());
    }
    if (j.rules !== undefined) {
        if (!isRecord(j.rules))
            throw new ConfigError(`${name}: rules must be a mapping of rule id → settings`);
        for (const [id, raw] of Object.entries(j.rules)) {
            if (!RULES[id])
                throw new ConfigError(`${name}: rules.${id}: unknown rule id`);
            if (!isRecord(raw))
                throw new ConfigError(`${name}: rules.${id} must be a mapping (enabled, severity)`);
            const o = {};
            for (const k of Object.keys(raw))
                if (k !== "enabled" && k !== "severity")
                    throw new ConfigError(`${name}: rules.${id}: unknown key "${k}"`);
            if (raw.enabled !== undefined) {
                if (typeof raw.enabled !== "boolean")
                    throw new ConfigError(`${name}: rules.${id}.enabled must be true or false`);
                if (!raw.enabled && UNDISABLEABLE.has(id))
                    throw new ConfigError(`${name}: rules.${id} cannot be disabled`);
                o.enabled = raw.enabled;
                if (!raw.enabled)
                    cfg.warnings.push(`rule ${id} (${RULES[id].name}) is disabled by policy`);
            }
            if (raw.severity !== undefined) {
                if (!isSeverity(raw.severity))
                    throw new ConfigError(`${name}: rules.${id}.severity must be one of ${Object.keys(SEVERITY_ORDER).join(", ")}`);
                o.severity = raw.severity;
                if (SEVERITY_ORDER[raw.severity] < SEVERITY_ORDER[RULES[id].severity])
                    cfg.warnings.push(`rule ${id} is downgraded to ${raw.severity} by policy`);
            }
            cfg.rules[id] = o;
        }
    }
    const now = opts.now ?? new Date();
    const today = now.toISOString().slice(0, 10);
    const addEntries = (list, field) => {
        if (list === undefined || list === null)
            return;
        if (!Array.isArray(list))
            throw new ConfigError(`${name}: ${field} must be a list`);
        list.forEach((r, i) => {
            const where = `${name}: ${field}[${i}]`;
            if (!isRecord(r))
                throw new ConfigError(`${where} must be a mapping`);
            const rule = {};
            for (const k of Object.keys(r))
                if (!["rule", "path", "fingerprint", "reason", "expires"].includes(k))
                    throw new ConfigError(`${where}: unknown key "${k}"`);
            for (const k of ["rule", "path", "fingerprint", "reason", "expires"]) {
                if (r[k] !== undefined && r[k] !== null) {
                    if (typeof r[k] !== "string")
                        throw new ConfigError(`${where}.${k} must be a string`);
                    rule[k] = r[k].trim();
                }
            }
            if (rule.rule && !RULES[rule.rule])
                throw new ConfigError(`${where}: unknown rule id "${rule.rule}"`);
            if (rule.rule === "TD040")
                throw new ConfigError(`${where}: TD040 (policy changed) cannot be allowlisted`);
            if (!rule.rule && !rule.fingerprint) {
                if (field === "allowlist")
                    throw new ConfigError(`${where}: entries need a rule or a fingerprint (a path alone would hide every rule)`);
                if (!rule.path)
                    throw new ConfigError(`${where}: entries need rule, path or fingerprint`);
                cfg.warnings.push(`${field}[${i}] hides every rule for path "${rule.path}"`);
            }
            if (!rule.reason) {
                if (field === "allowlist")
                    throw new ConfigError(`${where}: reason is required`);
                cfg.warnings.push(`${field}[${i}] has no reason`);
            }
            if (rule.expires !== undefined) {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(rule.expires) || Number.isNaN(Date.parse(rule.expires)))
                    throw new ConfigError(`${where}.expires must be a date (YYYY-MM-DD)`);
                if (rule.expires < today) {
                    cfg.warnings.push(`${field}[${i}] (${rule.rule ?? rule.fingerprint ?? rule.path}) expired on ${rule.expires} and is no longer applied`);
                    return;
                }
            }
            cfg.ignore.push(rule);
        });
    };
    addEntries(j.allowlist, "allowlist");
    addEntries(j.ignore, "ignore");
    return cfg;
}
/** Validates a user-supplied policy path (repo-relative, no traversal). */
export function safePolicyPath(p) {
    const norm = p.replace(/\\/g, "/").replace(/^\.\//, "");
    if (!norm || norm.startsWith("/") || /^[A-Za-z]:/.test(norm) || norm.split("/").includes(".."))
        throw new ConfigError(`policy path must be relative to the repository root without "..": ${p}`);
    return norm;
}
/** Loads the policy from a source (a working tree or the base revision). */
export function loadConfigFrom(source, explicitPath, now) {
    if (explicitPath) {
        const p = safePolicyPath(explicitPath);
        const text = source.read(p);
        if (text === undefined) {
            const cfg = defaultConfig();
            cfg.warnings.push(`policy file ${p} not found in ${source.label}; using built-in defaults`);
            return cfg;
        }
        return parseConfig(text, { name: p, now });
    }
    const found = CONFIG_FILES.filter((f) => source.read(f) !== undefined);
    if (!found.length)
        return defaultConfig();
    const cfg = parseConfig(source.read(found[0]), { name: found[0], now });
    if (found.length > 1)
        cfg.warnings.push(`several policy files found (${found.join(", ")}); using ${found[0]}`);
    return cfg;
}
/** Returns the reason a finding is suppressed by the policy, or undefined. */
export function suppressionReason(f, cfg) {
    if (f.ruleId === "TD040")
        return undefined;
    if (cfg.rules[f.ruleId]?.enabled === false)
        return `rule ${f.ruleId} disabled by policy`;
    const r = cfg.ignore.find((r) => (!r.rule || r.rule === f.ruleId) && (!r.path || globMatch(r.path, f.file)) && (!r.fingerprint || r.fingerprint === f.fingerprint));
    if (!r)
        return undefined;
    return (r.reason ?? "allowlisted (no reason given)") + (r.expires ? ` (expires ${r.expires})` : "");
}
export function isIgnored(f, cfg) {
    return suppressionReason(f, cfg) !== undefined;
}
/** Supports `*` (within a path segment) and `**` (across segments). */
export function globMatch(glob, path) {
    const re = glob
        .split("**")
        .map((part) => part.split("*").map(escapeRe).join("[^/]*"))
        .join(".*");
    return new RegExp(`^${re}$`).test(path);
}
function escapeRe(s) {
    return s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}
