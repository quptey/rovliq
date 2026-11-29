/**
 * Minimal JSONC reader: strips // and /* *\/ comments and trailing commas,
 * then uses JSON.parse. VS Code and several agents accept JSONC.
 * Returns undefined (never throws) when the text is not valid.
 */
export declare function parseJsonc(text: string): unknown;
export declare function isRecord(v: unknown): v is Record<string, unknown>;
/** 1-based line of the first occurrence of `needle`, or undefined. */
export declare function lineOf(text: string, needle: string): number | undefined;
