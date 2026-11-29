import type { Agent, FileSource, SurfaceFile, SurfaceKind } from "./types.js";

interface Matcher {
  kind: SurfaceKind;
  agent: Agent;
  test: (path: string, base: string) => boolean;
}

const INSTRUCTION_BASENAMES = new Set([
  "CLAUDE.md",
  "CLAUDE.local.md",
  "AGENTS.md",
  "AGENTS.override.md",
  "GEMINI.md",
  ".cursorrules",
  ".windsurfrules",
  ".clinerules",
]);

const MATCHERS: Matcher[] = [
  { kind: "trustdiff-config", agent: "trustdiff", test: (p) => p === ".trustdiff.json" },
  {
    kind: "claude-settings",
    agent: "claude-code",
    test: (p) => /(^|\/)\.claude\/settings(\.local)?\.json$/.test(p),
  },
  { kind: "gemini-settings", agent: "gemini-cli", test: (p) => /(^|\/)\.gemini\/settings\.json$/.test(p) },
  {
    kind: "mcp-config",
    agent: "generic-mcp",
    test: (p) => /(^|\/)(\.mcp\.json|\.cursor\/mcp\.json|\.vscode\/mcp\.json|\.roo\/mcp\.json|\.kiro\/settings\/mcp\.json)$/.test(p),
  },
  { kind: "codex-config", agent: "codex", test: (p) => /(^|\/)\.codex\/config\.toml$/.test(p) },
  { kind: "vscode-tasks", agent: "vscode-copilot", test: (p) => /(^|\/)\.vscode\/tasks\.json$/.test(p) },
  {
    kind: "vscode-settings",
    agent: "vscode-copilot",
    test: (p) => /(^|\/)\.vscode\/settings\.json$/.test(p) || p.endsWith(".code-workspace"),
  },
  { kind: "cursor-environment", agent: "cursor", test: (p) => /(^|\/)\.cursor\/environment\.json$/.test(p) },
  {
    kind: "skill-file",
    agent: "any-agent",
    test: (p) => /(^|\/)\.(claude|agents|cursor|codex|gemini|github)\/skills\/.+/.test(p),
  },
  {
    kind: "instructions",
    agent: "any-agent",
    test: (p, base) =>
      INSTRUCTION_BASENAMES.has(base) ||
      /(^|\/)\.cursor\/rules\/.+\.mdc?$/.test(p) ||
      /(^|\/)\.github\/copilot-instructions\.md$/.test(p) ||
      /(^|\/)\.github\/(instructions|prompts|chatmodes|agents)\/.+\.md$/.test(p) ||
      /(^|\/)\.claude\/(commands|agents)\/.+\.md$/.test(p) ||
      /(^|\/)\.windsurf\/rules\/.+\.md$/.test(p),
  },
];

const SKIP_DIRS = /(^|\/)(node_modules|\.git|dist|build|vendor|\.venv|venv|__pycache__|target|\.next|coverage)(\/|$)/;

export function classify(path: string): { kind: SurfaceKind; agent: Agent } | undefined {
  if (SKIP_DIRS.test(path)) return undefined;
  const base = path.split("/").pop() ?? path;
  for (const m of MATCHERS) {
    if (m.test(path, base)) return { kind: m.kind, agent: m.agent };
  }
  return undefined;
}

const MAX_FILE_BYTES = 1024 * 1024;

export function collectSurface(source: FileSource): SurfaceFile[] {
  const out: SurfaceFile[] = [];
  for (const path of source.listFiles()) {
    const c = classify(path);
    if (!c) continue;
    const content = source.read(path);
    if (content === undefined || content.length > MAX_FILE_BYTES) continue;
    // Skip binary files (NUL byte in the first 8 KB), e.g. compiled tools inside a skill folder.
    if (content.slice(0, 8192).includes("\u0000")) continue;
    out.push({ path, kind: c.kind, agent: c.agent, content });
  }
  out.sort((a, b) => a.path.localeCompare(b.path));
  return out;
}
