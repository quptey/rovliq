import type { DiffResult, FileSource, Finding, ScanResult, TrustdiffConfig } from "./types.js";
export declare function loadConfig(source: FileSource): TrustdiffConfig;
export declare function sortFindings(f: Finding[]): Finding[];
/** Scan a single tree: every risky item currently present. */
export declare function scan(source: FileSource, config?: TrustdiffConfig): ScanResult;
/**
 * Compare two trees and report only what `head` adds to the agent execution surface.
 *
 * Security note: the policy (.trustdiff.json) is always read from `base`, so a pull request
 * cannot silence its own findings. A change to the policy file is itself reported.
 */
export declare function diff(base: FileSource, head: FileSource, config?: TrustdiffConfig): DiffResult;
export declare function exceedsThreshold(findings: Finding[], failOn: TrustdiffConfig["failOn"]): boolean;
