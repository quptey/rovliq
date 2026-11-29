#!/usr/bin/env node
interface Args {
    cmd: string;
    positional: string[];
    flags: Map<string, string | true>;
}
export declare class UsageError extends Error {
}
export declare function parseArgs(argv: string[]): Args;
export declare function run(argv: string[]): number;
export {};
