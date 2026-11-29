import { RULE_NAMES } from "./rules.js";
import type { DiffResult, Finding, ScanResult, TrustdiffConfig } from "./types.js";
export { RULE_NAMES };
export type Format = "text" | "json" | "sarif" | "markdown";
export declare const FORMATS: Format[];
export declare const REPO_URL = "https://github.com/quptey/rovliq";
export interface ReportOptions {
    color?: boolean;
    /** Threshold used for the PASSED / FAILED line. */
    failOn?: TrustdiffConfig["failOn"];
    /** Where the policy was read from (e.g. "base branch"). */
    policyOrigin?: string;
}
export declare function failed(findings: Finding[], failOn: TrustdiffConfig["failOn"] | undefined): boolean;
export declare function textScan(r: ScanResult, colorOrOpts?: boolean | ReportOptions): string;
export declare function textDiff(r: DiffResult, colorOrOpts?: boolean | ReportOptions): string;
export declare const COMMENT_MARKER = "<!-- rovliq-report -->";
/** Markers written by earlier versions (as trustdiff); the Action still updates those comments. */
export declare const LEGACY_COMMENT_MARKERS: string[];
export declare function markdownDiff(r: DiffResult, o?: ReportOptions): string;
export declare function markdownScan(r: ScanResult, o?: ReportOptions): string;
export declare function sarif(findings: Finding[]): string;
