import type { Agent, FileSource, SurfaceFile, SurfaceKind } from "./types.js";
export declare function classify(path: string): {
    kind: SurfaceKind;
    agent: Agent;
} | undefined;
/** Agent config larger than this is not parsed (and is reported instead of silently skipped). */
export declare const MAX_FILE_BYTES: number;
export declare function collectSurface(source: FileSource): SurfaceFile[];
