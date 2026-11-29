import type { DiffResult, FileSource, Finding, ScanResult, Summary, TrustdiffConfig } from "./types.js";
/** Loads the policy from the source's root (.rovliq.yml/.yaml/.json, or the legacy .trustdiff.* names). */
export declare function loadConfig(source: FileSource, explicitPath?: string): TrustdiffConfig;
export declare function sortFindings(f: Finding[]): Finding[];
export declare function summarize(f: Finding[]): Summary;
/** Scan a single tree: every risky item currently present. */
export declare function scan(source: FileSource, config?: TrustdiffConfig): ScanResult;
/**
 * Compare two trees and report only what `head` adds to the agent execution surface.
 *
 * Security note: the policy is always read from `base`, so a pull request cannot silence
 * its own findings. A change to the policy file is itself reported (TD040).
 */
export declare function diff(base: FileSource, head: FileSource, config?: TrustdiffConfig): DiffResult;
export declare function exceedsThreshold(findings: Finding[], failOn: TrustdiffConfig["failOn"]): boolean;
