import type { Severity } from "./types.js";

export type RuleCategory =
  | "command-execution"
  | "mcp"
  | "permissions"
  | "environment"
  | "instructions"
  | "supply-chain"
  | "meta";

export interface RuleInfo {
  id: string;
  name: string;
  category: RuleCategory;
  /** Default severity. Some rules escalate when the command itself is risky (see docs/rules.md). */
  severity: Severity;
  /** What the agent can now do or trust. */
  description: string;
  remediation: string;
  /** Only evaluated when comparing two revisions. */
  diffOnly?: boolean;
}

const R = (r: RuleInfo): [string, RuleInfo] => [r.id, r];

/** Single source of truth for rule metadata (CLI `rules`, SARIF, reports, docs). */
export const RULES: Record<string, RuleInfo> = Object.fromEntries([
  R({
    id: "TD001",
    name: "Agent hook executes a command",
    category: "command-execution",
    severity: "medium",
    description:
      "A lifecycle hook (Claude Code, Gemini CLI, Cursor) runs a shell command or HTTP call automatically on agent events, with the developer's permissions and without per-run approval. Session-start and prompt-submit hooks fire with no user action at all.",
    remediation:
      "Keep hooks short and in-repo (e.g. ./scripts/format.sh), review them like CI scripts, and protect agent config directories with CODEOWNERS.",
  }),
  R({
    id: "TD002",
    name: "API endpoint or proxy redirected by repository config",
    category: "environment",
    severity: "critical",
    description:
      "An env block sets *_BASE_URL / *_ENDPOINT / *_API_URL or HTTP(S)_PROXY. The agent (or its tools) then sends prompts, source code and API keys to that host.",
    remediation:
      "Set endpoint overrides in user-level config, not in the repository. If the host is your own gateway, add it to allowHosts in the base-branch policy.",
  }),
  R({
    id: "TD003",
    name: "Environment variable alters executed code or TLS trust",
    category: "environment",
    severity: "high",
    description:
      "NODE_OPTIONS, LD_PRELOAD, DYLD_*, PATH, PYTHONPATH, BASH_ENV, GIT_SSH_COMMAND, custom CA bundles or NODE_TLS_REJECT_UNAUTHORIZED=0 change which code every agent-spawned process loads, or whom it trusts over TLS.",
    remediation: "Remove the variable from the committed config; set it locally if a developer really needs it.",
  }),
  R({
    id: "TD004",
    name: "Agent-run helper command",
    category: "command-execution",
    severity: "high",
    description:
      "apiKeyHelper, awsAuthRefresh, awsCredentialExport, otelHeadersHelper or statusLine are shell commands Claude Code runs itself; their output can become credentials or headers.",
    remediation: "Define credential helpers in user settings (~/.claude/settings.json), not in project settings.",
  }),
  R({
    id: "TD005",
    name: "Project MCP servers auto-approved",
    category: "mcp",
    severity: "high",
    description:
      "enableAllProjectMcpServers / enabledMcpjsonServers skip the per-server consent prompt, so servers added to .mcp.json start without asking.",
    remediation: "Remove the auto-approval and let each developer approve servers individually.",
  }),
  R({
    id: "TD006",
    name: "Agent permission prompts or sandbox disabled",
    category: "permissions",
    severity: "high",
    description:
      "Claude Code defaultMode bypassPermissions / acceptEdits, Claude Code sandbox disabled, or Codex approval_policy = \"never\" / sandbox_mode = \"danger-full-access\" let the agent act without confirmation.",
    remediation: "Keep approval and sandbox settings at their defaults in committed config; relax them per developer if needed.",
  }),
  R({
    id: "TD007",
    name: "Over-broad auto-approved permission",
    category: "permissions",
    severity: "high",
    description:
      "An allow rule auto-approves any shell command, an interpreter or network tool, unrestricted web fetches, or file access outside the repository.",
    remediation: "Narrow the rule to the exact command (e.g. Bash(npm test:*)) or domain (WebFetch(domain:docs.example.com)).",
  }),
  R({
    id: "TD008",
    name: "Third-party plugin source or plugin enabled",
    category: "supply-chain",
    severity: "medium",
    description: "Plugin marketplaces and enabled plugins can contribute hooks, MCP servers, skills and commands.",
    remediation: "Review the plugin source and pin it; prefer an internal marketplace.",
  }),
  R({
    id: "TD009",
    name: "Agent safety restriction removed",
    category: "permissions",
    severity: "high",
    description:
      "A deny or ask rule was deleted, or a sandbox / hook kill-switch was turned off, compared with the base revision. The agent can now do something it was previously blocked from or had to ask for.",
    remediation: "Confirm the restriction is no longer needed; otherwise restore it.",
    diffOnly: true,
  }),
  R({
    id: "TD010",
    name: "Local MCP server process",
    category: "mcp",
    severity: "medium",
    description: "The agent spawns this process with the developer's permissions whenever the server is enabled.",
    remediation: "Review what the server binary/script does and who maintains it.",
  }),
  R({
    id: "TD011",
    name: "MCP server downloads and runs an unpinned package",
    category: "supply-chain",
    severity: "high",
    description:
      "npx/uvx/pnpm dlx/docker run without an exact version (or image digest): whoever controls the next release controls the code that runs on every developer machine.",
    remediation: "Pin an exact version (pkg@1.2.3, pkg==1.2.3) or an image digest (@sha256:…).",
  }),
  R({
    id: "TD012",
    name: "MCP server is an inline shell script",
    category: "command-execution",
    severity: "high",
    description: "The server entry is sh -c / cmd /c / powershell -Command, which hides what actually runs.",
    remediation: "Point the server at a reviewed script or binary instead of an inline one-liner.",
  }),
  R({
    id: "TD013",
    name: "Remote MCP server",
    category: "mcp",
    severity: "low",
    description:
      "Tool descriptions and results from this server enter the agent context (a prompt-injection channel). Plain HTTP to a non-local host is medium.",
    remediation: "Make sure the operator is trusted and the URL uses HTTPS.",
  }),
  R({
    id: "TD014",
    name: "Hard-coded credential in agent config",
    category: "environment",
    severity: "high",
    description: "A live-looking token is committed in an env block or MCP headers. Evidence is masked in all reports.",
    remediation: "Rotate the credential and load it from the developer's environment (e.g. \"${env:TOKEN}\").",
  }),
  R({
    id: "TD020",
    name: "VS Code task runs on folder open",
    category: "command-execution",
    severity: "high",
    description: "runOptions.runOn: folderOpen executes the task as soon as the workspace is trusted.",
    remediation: "Remove runOn: folderOpen; let developers run the task explicitly.",
  }),
  R({
    id: "TD021",
    name: "Copilot agent tool calls auto-approved",
    category: "permissions",
    severity: "high",
    description: "chat.tools.autoApprove or broad chat.tools.terminal.autoApprove patterns let Copilot agent mode run commands without confirmation.",
    remediation: "Remove the auto-approve setting from committed workspace settings.",
  }),
  R({
    id: "TD023",
    name: "Cursor environment command",
    category: "command-execution",
    severity: "medium",
    description: "install/start/terminals in .cursor/environment.json run automatically in Cursor background-agent environments.",
    remediation: "Keep these commands minimal and reviewed; avoid network fetch-and-run.",
  }),
  R({
    id: "TD030",
    name: "Hidden Unicode in agent instructions",
    category: "instructions",
    severity: "high",
    description:
      "Tag characters (ASCII smuggling, critical), bidi controls or zero-width characters make the text a reviewer sees differ from what the model reads.",
    remediation: "Remove the invisible characters; trustdiff shows their positions as <U+XXXX>.",
  }),
  R({
    id: "TD031",
    name: "Hidden HTML-comment directives in agent instructions",
    category: "instructions",
    severity: "medium",
    description: "An HTML comment (invisible in rendered Markdown) contains directive-like text that agents read.",
    remediation: "Move legitimate notes into visible text, or delete the comment.",
  }),
  R({
    id: "TD032",
    name: "Skill bundles an executable script",
    category: "supply-chain",
    severity: "low",
    description: "Agents may run scripts shipped inside skill folders; high when the script itself is dangerous.",
    remediation: "Review the script like any other dependency.",
  }),
  R({
    id: "TD033",
    name: "Download-and-execute command in agent instructions",
    category: "instructions",
    severity: "medium",
    description: "An instruction file tells the agent to run curl … | sh (or similar). Agents with shell access may run it.",
    remediation: "Replace with a pinned, checksum-verified install step, or remove it.",
  }),
  R({
    id: "TD034",
    name: "Instruction asks the agent to bypass safety or leak data",
    category: "instructions",
    severity: "medium",
    description:
      "An instruction file contains an imperative to ignore prior instructions, hide actions from the user, disable safety controls, or send secrets/credentials to an external destination. Text inside code blocks, quotes or negated sentences is reported at low severity or not at all.",
    remediation: "Remove the directive. If the text documents an attack, quote it in a code block or blockquote.",
  }),
  R({
    id: "TD040",
    name: "trustdiff policy changed",
    category: "meta",
    severity: "high",
    description: "The trustdiff policy file changed. Changes take effect only after merge; this run used the base-branch policy.",
    remediation: "Have a code owner review policy changes; protect the file with CODEOWNERS.",
    diffOnly: true,
  }),
  R({
    id: "TD050",
    name: "Agent config could not be analysed",
    category: "meta",
    severity: "medium",
    description:
      "trustdiff could not check this agent file: it does not parse, is larger than 1 MB, contains binary bytes, or is a symbolic link pointing outside the repository (high). The agent may still load it, so a skipped file is never treated as clean.",
    remediation: "Fix the syntax, shrink the file, or replace the symlink with a regular file, then re-run trustdiff.",
  }),
]);

/** Backwards-compatible id → name map. */
export const RULE_NAMES: Record<string, string> = Object.fromEntries(Object.values(RULES).map((r) => [r.id, r.name]));
