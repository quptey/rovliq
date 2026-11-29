#!/usr/bin/env node
import type { DiffResult, ScanResult } from "./types.js";
/** Escaping for workflow commands (https://github.com/actions/toolkit/blob/main/packages/core/src/command.ts). */
export declare function escapeData(s: string): string;
export declare function escapeProperty(s: string): string;
export declare function annotations(report: DiffResult | ScanResult, max?: number): string[];
export declare function main(argv: string[]): Promise<void>;
