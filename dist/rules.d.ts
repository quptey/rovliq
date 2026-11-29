import type { Severity } from "./types.js";
export type RuleCategory = "command-execution" | "mcp" | "permissions" | "environment" | "instructions" | "supply-chain" | "meta";
export interface RuleInfo {
    id: string;
    name: string;
    category: RuleCategory;
    /** Default severity. Some rules escalate when the command itself is risky (see docs/rules.md). */
    severity: Severity;
    /** What the agent can now do or trust. */
    description: string;
    remediation: string;
    /** Only evaluated when comparing two revisions. */
    diffOnly?: boolean;
}
/** Single source of truth for rule metadata (CLI `rules`, SARIF, reports, docs). */
export declare const RULES: Record<string, RuleInfo>;
/** Backwards-compatible id → name map. */
export declare const RULE_NAMES: Record<string, string>;
