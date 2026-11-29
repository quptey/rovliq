# Architecture

```text
            ┌──────────────┐     ┌──────────┐     ┌─────────────┐     ┌──────────┐     ┌──────────┐
 git ref ──▶│ GitRefSource │──┐  │          │     │ analyzers/  │     │          │     │ report   │
            └──────────────┘  ├─▶│ surface  │────▶│ one per     │────▶│ engine   │────▶│ text     │
            ┌──────────────┐  │  │ classify │     │ file format │     │ scan/diff│     │ json     │
 dir ──────▶│WorkTreeSource│──┘  └──────────┘     └─────────────┘     │ + policy │     │ sarif    │
            └──────────────┘                                          └──────────┘     │ markdown │
                                                                                         └──────────┘
```

## Principles

- **Read-only, never execute.** Sources only list and read files. Git is invoked with `execFileSync` (no shell), with validated revision names.
- **Deterministic.** No network, no LLM, no randomness. Output order is stable.
- **Stable fingerprints.** `sha256(ruleId, file, logical key, normalized evidence)`. Line numbers are excluded, so reformatting or reordering a file does not create "new" findings, but changing a command does.
- **Policy from base.** In `diff`, `.trustdiff.json` is read from the base revision. Changes to it are reported as TD040, which cannot be ignored.
- **Zero runtime dependencies.** A JSONC reader and a minimal TOML reader are included.

## Modules

| File | Responsibility |
|---|---|
| `src/sources.ts` | `WorkTreeSource` (skips `node_modules`, `.git`, symlinks), `GitRefSource` (`git ls-tree` / `git show`) |
| `src/surface.ts` | Path → `{kind, agent}` classification |
| `src/analyzers/common.ts` | Findings, fingerprints, secret masking, command risk, env, MCP and hook analysis |
| `src/analyzers/index.ts` | Claude Code, Gemini CLI, MCP configs, VS Code, Cursor |
| `src/analyzers/codex.ts` | Codex `config.toml` (subset) |
| `src/analyzers/text.ts` | Instruction files and skills (hidden Unicode, comments, scripts) |
| `src/engine.ts` | `scan()`, `diff()`, thresholds |
| `src/config.ts` | `.trustdiff.json` validation, ignore matching |
| `src/report.ts` | Renderers |
| `src/cli.ts` | Argument parsing, exit codes |

## Surface

| Kind | Paths |
|---|---|
| claude-settings | `**/.claude/settings.json`, `**/.claude/settings.local.json` |
| gemini-settings | `**/.gemini/settings.json` |
| mcp-config | `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `.roo/mcp.json`, `.kiro/settings/mcp.json` |
| codex-config | `.codex/config.toml` |
| vscode-tasks | `.vscode/tasks.json` |
| vscode-settings | `.vscode/settings.json`, `*.code-workspace` |
| cursor-environment | `.cursor/environment.json` |
| instructions | `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.cursorrules`, `.windsurfrules`, `.clinerules`, `.cursor/rules/**`, `.github/copilot-instructions.md`, `.github/{instructions,prompts,chatmodes,agents}/**.md`, `.claude/{commands,agents}/**.md`, `.windsurf/rules/**` |
| skill-file | `.{claude,agents,cursor,codex,gemini,github}/skills/**` |
| trustdiff-config | `.trustdiff.json` |

## Library API

```ts
import { diff, scan, GitRefSource, WorkTreeSource, parseConfig, markdownDiff } from "trustdiff";

const base = new GitRefSource(process.cwd(), "origin/main");
const head = new WorkTreeSource(process.cwd());
const result = diff(base, head, parseConfig(base.read(".trustdiff.json")));
console.log(markdownDiff(result));
```

Any object implementing `FileSource` (`label`, `listFiles()`, `read(path)`) works, e.g. an in-memory source for a GitHub App that fetches files via the API.

## Adding a rule

1. Add detection in the relevant analyzer via `emit(ctx, {...})` with a unique `ruleId`, a logical `key` and the exact `evidence`.
2. Add the name to `RULE_NAMES` in `src/report.ts` and a section to `docs/rules.md`.
3. Add a positive **and** a negative test in `test/unit.test.mjs`.
