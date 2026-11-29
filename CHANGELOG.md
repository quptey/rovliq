# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/). While the version is 0.x, minor versions may change defaults and the JSON shape.

## [Unreleased]

## [0.2.1] - 2026-11-30

Rename release. Detection logic, rules (TD001–TD050), severities and Action behaviour are unchanged.

### Changed
- **trustdiff is now ROVLIQ.** Repository `quptey/rovliq` (the old URL redirects), CLI `rovliq`, planned npm package `@quptey/rovliq`, Action `uses: quptey/rovliq@v0`.
- Reports, PR comment heading, annotations and SARIF tool name say ROVLIQ; JSON `tool.name` is `rovliq`, the policy surface kind is `rovliq-config`.
- New PR comment marker `<!-- rovliq-report -->`.
- README restructured around the problems it solves (Claude Code hooks, MCP server security, agent permission escalation, prompt injection).
- Docs separate local-CLI and GitHub-Action network behaviour (docs/privacy.md).
- `action.yml` requires Node.js ≥ 20, matching package.json (it checked for 18).

### Compatibility
- The `trustdiff` command is still installed as an alias of `rovliq`.
- `.trustdiff.yml` / `.yaml` / `.json` policies are still read (`.rovliq.*` takes precedence).
- PR comments written as `<!-- trustdiff-report -->` are updated in place, not duplicated.
- SARIF `partialFingerprints` key (`trustdiff/v1`) and fingerprints are unchanged, so code-scanning alerts keep matching.

## [0.2.0] - 2026-11-30

First public release. 0.1.0 was never published.

### Added
- `trustdiff scan --base <ref>` (alias of `diff`), `--strict`, `--config <file>`, `--json <file>`, `trustdiff explain <rule>`, `trustdiff rules --format json`.
- YAML policy `.trustdiff.yml` (version 1): `failOn`, `allowHosts`, per-rule `enabled` / `severity`, `allowlist` with required `reason` and optional `expires`. Strict validation; warnings for disabled/downgraded rules and expired entries in every report; suppressed findings listed with reasons.
- TD009 (diff only): removed `deny` / `ask` rules, removed bypass-mode lock, disabled Claude Code sandbox, re-enabled Gemini excluded tools — including when the settings file is deleted.
- TD034: context-aware prompt-injection directives in instruction files (override, concealment, safety bypass, exfiltration); code blocks, quotes and examples are reported at low severity, negated policy sentences not at all.
- Cursor hooks (`.cursor/hooks.json`); `.clinerules/`, `.roo/rules*/`, `.kiro/steering/`, `.gemini/commands/` instruction files; Claude Code `acceptEdits` mode and `additionalDirectories`.
- Diff engine: rename detection, `modified` vs `added` findings with the previous value, nested directories, git-ignored files excluded from the working-tree head.
- Reports: "why it matters" and a fix for every finding, `PASSED/FAILED` result line, policy section; JSON schema (`schema/report.schema.json`); richer SARIF (rule help, `security-severity`, `ruleIndex`, encoded URIs).
- GitHub Action: base commit from the PR event, shallow-clone handling, inputs `sarif`, `config`, `annotations`, `github-token`; outputs `findings`, `json-file`, `markdown-file`; inline annotations; comment client in Node with pagination, author check, size limit and clear permission errors; fork PRs skip the comment and keep the job summary.
- Tests: 190+ (per-rule matrix, config/YAML, CLI end-to-end on real git repos, executed `action.yml` steps against a mock GitHub API, JSON-schema and official SARIF-schema validation, performance and hostile-input tests). Five recorded demo scenarios checked in CI.
- CI on Linux/Windows/macOS and Node 20/22/24, security lint, dependency audit, package install smoke test, release workflow with npm provenance.

### Changed
- **Package name** is `@quptey/trustdiff` (the unscoped npm name belongs to another project). The binary is still `trustdiff`.
- **Node.js ≥ 20** (18 is end-of-life).
- TD050 now also covers oversized (>1 MB), binary and symlinked agent files instead of skipping them silently; parse errors are medium (were low).
- Line numbers are only reported when unambiguous; SARIF results without a reliable line have no `region`.
- `bash ./server.sh` MCP servers are TD010 (TD012 is reserved for inline `-c` scripts).
- Hidden-comment directives (TD031) no longer fire on any comment mentioning "token" or "secret".

### Fixed
- **Evasion:** a symlinked, oversized (>1 MB) or NUL-padded agent config was skipped without a finding; in diff mode a symlinked file even appeared as "deleted".
- False positive: `process.env.X` in a command counted as reading a `.env` file.
- False positive: ZWJ in emoji sequences and ZWNJ in Persian/Indic text reported as hidden characters.
- False positive: endpoint variables that only reference the developer's environment (`${VAR}`) reported as redirection.
- `rm -rf ~/` and `rm -rf /*` were not recognised as destructive.
- MCP servers given as a single `command` string (`"npx -y pkg"`) bypassed pinning checks.
- TD008 fingerprints depended on JSON key order.
- An exfiltration directive containing a URL with the word "example" was downgraded to documentation.
- Diff mode read every base blob with a separate git process (≈10× slower on large repositories).
- `npm run build` failed on Windows (`chmod`).
- GitHub Action: the Run step stopped on findings under GitHub's `bash -e`, so `exit-code` and the job summary were missing (found on the first real CI run).

## [0.1.0] - 2026-11-29 (not published)

### Added
- `trustdiff diff`, `trustdiff scan`, `trustdiff rules`; analyzers for Claude Code, Gemini CLI, MCP configs, Codex, VS Code, Cursor environment, instruction files and skills; 22 rules; text/JSON/SARIF/Markdown output; `.trustdiff.json` policy; composite GitHub Action.
