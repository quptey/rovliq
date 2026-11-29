# Competitive analysis

Checked 2026-11-29/30. Sources are linked; "not stated" means the project's README/docs page I read did not say, **not** that the feature is absent. Products I could not verify are listed separately and no claims are made about them.

## Verified from primary sources

| | **trustdiff 0.2.0** | **CodeGate** ([jonathansantilli/codegate](https://github.com/jonathansantilli/codegate)) | **Snyk Agent Scan** ([snyk/agent-scan](https://github.com/snyk/agent-scan)) | **Microsoft APM** ([docs](https://microsoft.github.io/apm/enterprise/security/)) | **Cisco DefenseClaw** ([blog](https://blogs.cisco.com/ai/cisco-announces-defenseclaw)) |
|---|---|---|---|---|---|
| What it is | PR-diff review of agent execution surface | pre-flight scanner for AI-tool config ("inspect before trust") | scanner for MCP servers, tools, skills | package manager for agent context with audit/policy | governance framework for OpenClaw/OpenShell agents, bundles Cisco scanners |
| CLI | yes | yes (`codegate scan`) | yes (`uvx snyk-agent-scan`) | yes (`apm audit`) | yes |
| GitHub Action | yes (composite, PR comment, summary, annotations) | not stated; documented CI use is a `run:` step + SARIF upload | not stated; `--ci` flag | not stated in pages read | not stated |
| Diff / PR-only mode | **yes** (base vs head, merge-base, renames, removed restrictions) | not stated | not stated | drift: rebuilds context and diffs against working tree (different purpose) | not stated |
| Policy | YAML/JSON, **read from base branch**, allowlist with reason/expiry | `.codegate.json`, global config, suppressions, known-safe servers/hooks | CLI ignore flags | `apm-policy.yml`, fetched from org repo | policy guardrails for OpenShell |
| Detection approach | deterministic rules on parsed config + command patterns | layered: offline deterministic + optional deep scan using a local AI tool | sends component data to Snyk API for analysis | hidden-Unicode and content scanning of packages | Cisco open-source scanners (skills, MCP, AI BoM, CodeGuard) |
| Runs analysed content? | never | not stated for default scan | stdio MCP servers are started to inspect them (per README) | n/a | not stated |
| Network / account | none (CLI); GitHub API for comment | offline by default; deep scan / KB updates fetch | **`SNYK_TOKEN` required**; data sent to Snyk API | fetches org policy | sends telemetry to Splunk via connector (optional) |
| Output | text, Markdown, JSON (schema), SARIF | terminal, JSON, Markdown, HTML, SARIF | JSON | SARIF, JSON, Markdown | not stated |
| Pricing | free, Apache-2.0 | free, MIT | free tier with daily limit; Snyk platform paid | free, open source | free, open source |
| Agents covered | Claude Code, Cursor, Copilot/VS Code, Codex, Gemini CLI, Windsurf/Cline/Roo/Kiro instructions | claude, opencode, codex, cursor, windsurf, kiro (+ workflows, git hooks) | 14 agents listed incl. Claude Code, Cursor, VS Code, Copilot, Gemini CLI, Codex | Copilot / agent packages | OpenClaw environments |

Related but different: [DiffGate](https://github.com/srbsa/diffgate) is diff-aware, but it reviews **source code** changes (AST rules, optional LLM), not agent configuration. Semgrep Guardian, Anthropic's `claude-code-security-review` Action and similar tools review the *code agents write*, not the config agents obey.

## Not verified (no claims made)

Obot, onopen, GitHub Advanced Security's coverage of agent config, and the smaller scanners mentioned in the 0.1.0 notes (dotclaude-security, aisecscan, clauditor, agentshield …). These should be checked before any public comparison names them.

## Why would a developer install trustdiff instead of an existing free tool?

Honest answer: **not instead of — alongside, for one specific job.** Point-in-time scanners (CodeGate) and content analysers (Snyk Agent Scan, Cisco) are broader in what they look at. trustdiff is narrower and built for the pull-request moment:

1. **It reports only what the PR changes**, including things that only exist as a difference — a deleted `deny` rule, a disabled sandbox, a server whose package lost its pin. A full scan on every PR shows the same pre-existing findings again and gets ignored.
2. **The PR cannot change the rules it is judged by.** Policy is read from the base branch; editing it is a finding that cannot be suppressed.
3. **Zero setup cost and zero data sharing.** No account, no token, no network, no LLM, no execution of MCP servers, zero runtime dependencies. Security teams can approve it without a vendor review.
4. **One updatable PR comment + job summary + SARIF + annotations**, with a fork-safe permission model.

If the PR-review job is not the user's problem (e.g. they want to know whether an installed MCP server is malicious), trustdiff is the wrong tool and the docs say so.

## Risk and the product change it implies

The diff mode is cheap for competitors to copy. The durable advantages are therefore (a) **signal quality** — few false positives, proven on real repositories — and (b) the **review workflow** — base-branch policy, reviewed exceptions with expiry, removed-restriction detection. Concrete next changes:

- Publish a false-positive benchmark on a corpus of public repositories that ship agent config (ROADMAP "Now").
- Analyse in-repo scripts referenced by hooks (`./scripts/setup.sh`) — the most common gap in all tools I checked.
- A CODEOWNERS check for agent paths — turns findings into an enforceable review rule.
