export { scan, diff, exceedsThreshold, loadConfig, sortFindings } from "./engine.js";
export { parseConfig, DEFAULT_CONFIG, CONFIG_FILE } from "./config.js";
export { WorkTreeSource, GitRefSource } from "./sources.js";
export { collectSurface, classify } from "./surface.js";
export { analyzeFile } from "./analyzers/index.js";
export { markdownDiff, markdownScan, sarif, textDiff, textScan, RULE_NAMES } from "./report.js";
export { VERSION } from "./version.js";
export type * from "./types.js";
