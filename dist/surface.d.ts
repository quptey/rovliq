import type { Agent, FileSource, SurfaceFile, SurfaceKind } from "./types.js";
export declare function classify(path: string): {
    kind: SurfaceKind;
    agent: Agent;
} | undefined;
export declare function collectSurface(source: FileSource): SurfaceFile[];
