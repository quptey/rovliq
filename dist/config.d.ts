import type { Severity, TrustdiffConfig } from "./types.js";
export declare const CONFIG_FILE = ".trustdiff.json";
export declare const DEFAULT_CONFIG: TrustdiffConfig;
export declare function isSeverity(v: unknown): v is Severity;
/** Parses .trustdiff.json. Throws with a readable message on invalid content. */
export declare function parseConfig(text: string | undefined): TrustdiffConfig;
export declare function isIgnored(f: {
    ruleId: string;
    file: string;
    fingerprint: string;
}, cfg: TrustdiffConfig): boolean;
/** Supports `*` (within a path segment) and `**` (across segments). */
export declare function globMatch(glob: string, path: string): boolean;
