import type { Finding, SurfaceFile, TrustdiffConfig } from "../types.js";
/**
 * Rules that only make sense when comparing two revisions of the same file:
 * a restriction that existed in base and is gone in head (TD009).
 * `head` is undefined when the file was deleted.
 */
export declare function analyzePair(base: SurfaceFile, head: SurfaceFile | undefined, config: TrustdiffConfig): Finding[];
