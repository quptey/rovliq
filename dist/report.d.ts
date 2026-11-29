import type { DiffResult, Finding, ScanResult } from "./types.js";
export type Format = "text" | "json" | "sarif" | "markdown";
export declare const FORMATS: Format[];
export declare function textScan(r: ScanResult, color: boolean): string;
export declare function textDiff(r: DiffResult, color: boolean): string;
export declare function markdownDiff(r: DiffResult): string;
export declare function markdownScan(r: ScanResult): string;
export declare function sarif(findings: Finding[]): string;
export declare const RULE_NAMES: Record<string, string>;
