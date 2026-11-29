import { type Ctx } from "./common.js";
/**
 * Tiny, purpose-built reader for the parts of Codex `config.toml` we care about:
 * top-level approval/sandbox keys and `[mcp_servers.<name>]` tables with
 * `command`, `args`, `url` and an inline `env = { ... }` table.
 * It is intentionally not a general TOML parser.
 */
export declare function analyzeCodexToml(ctx: Ctx): void;
