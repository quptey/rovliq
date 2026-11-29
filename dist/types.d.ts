export type Severity = "critical" | "high" | "medium" | "low" | "info";
export declare const SEVERITY_ORDER: Record<Severity, number>;
/** Which agent / tool consumes the file a finding came from. */
export type Agent = "claude-code" | "cursor" | "vscode-copilot" | "gemini-cli" | "codex" | "generic-mcp" | "any-agent" | "trustdiff";
export interface Finding {
    /** Stable rule identifier, e.g. TD001. */
    ruleId: string;
    severity: Severity;
    agent: Agent;
    /** Repo-relative path, forward slashes. */
    file: string;
    /** 1-based line, best effort. */
    line?: number;
    /** Short human title. */
    title: string;
    /** Why it matters / what can happen. */
    detail: string;
    /** The exact config value that triggered the rule (secrets are masked). */
    evidence: string;
    /**
     * Stable identity of the finding, independent of line numbers.
     * Used to compute "what is new in this PR" and for ignore rules.
     */
    fingerprint: string;
}
/** A file that belongs to the agent execution / instruction surface. */
export interface SurfaceFile {
    path: string;
    kind: SurfaceKind;
    agent: Agent;
    content: string;
}
export type SurfaceKind = "claude-settings" | "gemini-settings" | "mcp-config" | "codex-config" | "vscode-tasks" | "vscode-settings" | "cursor-environment" | "instructions" | "skill-file" | "trustdiff-config";
/** Abstraction over "a working tree" and "a git revision". */
export interface FileSource {
    readonly label: string;
    listFiles(): string[];
    read(path: string): string | undefined;
}
export interface TrustdiffConfig {
    failOn: Severity;
    ignore: IgnoreRule[];
    /** Extra hosts that are allowed as endpoint overrides (e.g. your internal LLM gateway). */
    allowHosts: string[];
}
export interface IgnoreRule {
    rule?: string;
    path?: string;
    fingerprint?: string;
    reason?: string;
}
export interface ScanResult {
    source: string;
    surface: {
        path: string;
        kind: SurfaceKind;
        agent: Agent;
    }[];
    findings: Finding[];
    ignored: number;
}
export interface DiffResult {
    base: string;
    head: string;
    /** Surface files that were added, modified or deleted. */
    changedSurface: {
        path: string;
        kind: SurfaceKind;
        agent: Agent;
        change: "added" | "modified" | "deleted";
    }[];
    /** Findings present in head but not in base. */
    introduced: Finding[];
    /** Findings present in base but gone in head. */
    resolved: Finding[];
    ignored: number;
}
