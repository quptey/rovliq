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
    /** 1-based line. Only set when it could be located reliably. */
    line?: number;
    /** Short human title. */
    title: string;
    /** Why it matters / what can happen. */
    detail: string;
    /** How to fix it. */
    remediation: string;
    /** The exact config value that triggered the rule (secrets are masked). */
    evidence: string;
    /** Logical location inside the file (e.g. "mcpServers.docs"). */
    key: string;
    /**
     * Stable identity of the finding, independent of line numbers and field order.
     * Used to compute "what is new in this change" and for allowlist entries.
     */
    fingerprint: string;
    /** Diff mode only: "added" = new item, "modified" = an existing item at the same key changed. */
    change?: "added" | "modified";
    /** Diff mode only, for "modified": the evidence in the base revision (masked). */
    previousEvidence?: string;
}
/** A file that belongs to the agent execution / instruction surface. */
export interface SurfaceFile {
    path: string;
    kind: SurfaceKind;
    agent: Agent;
    content: string;
    /** Set when the file could not be analysed (too large, binary, symlink outside the repo …). */
    skipped?: {
        reason: string;
        severity: Severity;
    };
    /** For symlinks: the link target as written in the repository. */
    symlinkTo?: string;
}
export type SurfaceKind = "claude-settings" | "gemini-settings" | "mcp-config" | "codex-config" | "vscode-tasks" | "vscode-settings" | "cursor-environment" | "cursor-hooks" | "instructions" | "skill-file" | "trustdiff-config";
/** Abstraction over "a working tree" and "a git revision". */
export interface FileSource {
    readonly label: string;
    listFiles(): string[];
    read(path: string): string | undefined;
    /** Size / symlink information without reading the file (optional). */
    info?(path: string): FileInfo | undefined;
}
export interface FileInfo {
    size?: number;
    /** Raw link target if the path is a symbolic link. */
    symlinkTo?: string;
}
export interface RuleOverride {
    enabled?: boolean;
    severity?: Severity;
}
export interface TrustdiffConfig {
    failOn: Severity | "never";
    /** Reviewed exceptions. */
    ignore: IgnoreRule[];
    /** Extra hosts that are allowed as endpoint overrides (e.g. your internal LLM gateway). */
    allowHosts: string[];
    /** Per-rule overrides. Disabling or downgrading rules is visible in every report. */
    rules: Record<string, RuleOverride>;
    /** Where the policy was loaded from (for reports). */
    source?: string;
    /** Non-fatal problems found while loading the policy (shown in reports). */
    warnings: string[];
}
export interface IgnoreRule {
    rule?: string;
    path?: string;
    fingerprint?: string;
    reason?: string;
    /** YYYY-MM-DD. Expired entries are not applied. */
    expires?: string;
}
export interface Suppressed {
    finding: Finding;
    reason: string;
}
export interface Summary {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    total: number;
}
export interface ScanResult {
    tool: {
        name: "trustdiff";
        version: string;
    };
    mode: "scan";
    source: string;
    surface: {
        path: string;
        kind: SurfaceKind;
        agent: Agent;
    }[];
    findings: Finding[];
    summary: Summary;
    /** Findings hidden by the policy, with the reason. */
    suppressed: Suppressed[];
    /** Number of suppressed findings (kept for backwards compatibility). */
    ignored: number;
    policy: {
        source: string;
        warnings: string[];
    };
}
export interface ChangedSurface {
    path: string;
    kind: SurfaceKind;
    agent: Agent;
    change: "added" | "modified" | "deleted" | "renamed";
    /** For renames: the base path. */
    from?: string;
}
export interface DiffResult {
    tool: {
        name: "trustdiff";
        version: string;
    };
    mode: "diff";
    base: string;
    head: string;
    /** Number of agent surface files present in head. */
    surfaceFiles: number;
    /** Surface files that were added, modified, renamed or deleted. */
    changedSurface: ChangedSurface[];
    /** Findings present in head but not in base. */
    introduced: Finding[];
    /** Findings present in base but gone in head. */
    resolved: Finding[];
    summary: Summary;
    suppressed: Suppressed[];
    ignored: number;
    policy: {
        source: string;
        warnings: string[];
    };
}
