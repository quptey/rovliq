# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-11-29

### Added
- `trustdiff diff`: reports only findings a change introduces, compared with the merge-base; policy read from the base revision.
- `trustdiff scan`: all findings in a directory.
- `trustdiff rules`.
- Analyzers for Claude Code settings, Gemini CLI settings, MCP configs (`.mcp.json`, Cursor, VS Code, Roo, Kiro), Codex `config.toml`, VS Code tasks/settings/workspaces, Cursor `environment.json`, agent instruction files and skills.
- Rules TD001–TD008, TD010–TD014, TD020–TD021, TD023, TD030–TD033, TD040, TD050.
- Output formats: text, JSON, SARIF 2.1.0, Markdown (PR comment).
- `.trustdiff.json` policy: `failOn`, `allowHosts`, `ignore` (rule / path glob / fingerprint).
- Composite GitHub Action with an updating PR comment, job summary and SARIF output.
