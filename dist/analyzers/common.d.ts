import type { Agent, Finding, Severity, TrustdiffConfig } from "../types.js";
export interface Ctx {
    file: string;
    agent: Agent;
    text: string;
    config: TrustdiffConfig;
    out: Finding[];
}
export interface FindingInput {
    ruleId: string;
    severity: Severity;
    title: string;
    detail: string;
    evidence: string;
    /** Logical location inside the file (e.g. "hooks.SessionStart[0]"); part of the fingerprint. */
    key: string;
    /** Text(s) to search for to compute the line number; the first needle that occurs exactly once wins. */
    locate?: string | string[];
    agent?: Agent;
    /** Overrides the rule's default remediation. */
    remediation?: string;
}
export declare function emit(ctx: Ctx, f: FindingInput): void;
/** JSON with sorted keys, so evidence (and fingerprints) do not depend on field order. */
export declare function stableStringify(v: unknown): string;
export declare function maxSeverity(...s: Severity[]): Severity;
export declare function detectSecret(value: string): string | undefined;
export declare function maskSecrets(value: string): string;
export interface CommandRisk {
    severity: Severity;
    reasons: string[];
}
/**
 * Deterministic risk assessment of a shell command or script.
 * Works line by line with a length cap so hostile input cannot cause
 * super-linear regex work; overlong lines are themselves a finding.
 */
export declare function assessCommand(cmd: string): CommandRisk;
export declare function describeRisk(base: string, risk: CommandRisk): string;
export declare function hostOf(value: string): string | undefined;
export declare function isLocalHost(host: string): boolean;
/** Analyse an env-var map that an agent will inject into its own process or child processes. */
export declare function analyzeEnv(ctx: Ctx, env: unknown, keyPrefix: string, where: string): void;
/** Returns the package spec launched by fetch-and-run commands, plus whether it is version-pinned. */
export declare function fetchAndRunPackage(command: string, args: string[]): {
    spec: string;
    pinned: boolean;
    ecosystem: "npm" | "py" | "docker";
} | undefined;
export declare function analyzeMcpServer(ctx: Ctx, name: string, def: unknown, keyPrefix: string, where: string): void;
export declare function analyzeMcpServers(ctx: Ctx, servers: unknown, keyPrefix: string, where: string): void;
/** Walks a hooks object (Claude Code / Gemini CLI shape) and reports every command. */
export declare function analyzeHooks(ctx: Ctx, hooks: unknown, where: string): void;
