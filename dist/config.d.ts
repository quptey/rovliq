import type { Finding, FileSource, Severity, TrustdiffConfig } from "./types.js";
/** Policy files looked up (in this order) when no explicit path is given. `.trustdiff.*` are the pre-rename names, still supported. */
export declare const CONFIG_FILES: string[];
/** @deprecated kept for API compatibility; see CONFIG_FILES. */
export declare const CONFIG_FILE = ".rovliq.json";
export declare function defaultConfig(): TrustdiffConfig;
export declare const DEFAULT_CONFIG: TrustdiffConfig;
export declare function isSeverity(v: unknown): v is Severity;
export declare class ConfigError extends Error {
}
export interface ParseOptions {
    /** File name, used for error messages and to pick the syntax. */
    name?: string;
    /** "Today" for allowlist expiry (tests). */
    now?: Date;
}
/**
 * Parses a ROVLIQ policy (YAML or JSON/JSONC). Throws ConfigError with a readable
 * message on invalid content: a broken policy must fail loudly, never silently disable checks.
 */
export declare function parseConfig(text: string | undefined, opts?: ParseOptions): TrustdiffConfig;
/** Validates a user-supplied policy path (repo-relative, no traversal). */
export declare function safePolicyPath(p: string): string;
/** Loads the policy from a source (a working tree or the base revision). */
export declare function loadConfigFrom(source: FileSource, explicitPath?: string, now?: Date): TrustdiffConfig;
/** Returns the reason a finding is suppressed by the policy, or undefined. */
export declare function suppressionReason(f: Pick<Finding, "ruleId" | "file" | "fingerprint">, cfg: TrustdiffConfig): string | undefined;
export declare function isIgnored(f: Pick<Finding, "ruleId" | "file" | "fingerprint">, cfg: TrustdiffConfig): boolean;
/** Supports `*` (within a path segment) and `**` (across segments). */
export declare function globMatch(glob: string, path: string): boolean;
