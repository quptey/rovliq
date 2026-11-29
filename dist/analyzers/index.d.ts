import type { Finding, SurfaceFile, TrustdiffConfig } from "../types.js";
import { analyzeMcpServer } from "./common.js";
export declare function analyzeFile(file: SurfaceFile, config: TrustdiffConfig): Finding[];
export { analyzeMcpServer };
