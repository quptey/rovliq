# Limitations

Known, deliberate or not-yet-solved limits of trustdiff 0.2.0.

## Analysis

- **Rule-based, not semantic.** Commands are matched against explicit patterns. An obfuscated command that avoids every pattern is reported only at the base severity of its rule (e.g. a hook is still a hook), not escalated.
- **Scripts behind hooks are not followed.** A hook that runs `./scripts/setup.sh` is reported; the contents of `setup.sh` are analysed only when the script is inside a skill directory.
- **MCP servers and packages are not judged.** trustdiff reports that a server or package appears, whether it is pinned and how it is launched. It does not download or inspect the package, and does not evaluate tool descriptions (tools such as Snyk Agent Scan or Cisco's MCP scanner do that).
- **Prompt-injection detection is a tripwire.** TD034 catches common directive phrasings in English. Other languages and creative phrasing are not covered. It distinguishes quoted/example text by Markdown context, which can be gamed by an attacker who wraps a real instruction in a quote — that case is still reported, at low severity.
- **Codex TOML** is read with a purpose-built subset parser (top-level keys, `[mcp_servers.*]`, inline `env`). Exotic TOML (multi-line arrays spanning lines, dotted keys for servers) may be missed.
- **JSONC** comments and trailing commas are supported; JSON5 features (single quotes, unquoted keys) are not, and such files are reported as unparseable (TD050).
- **Files over 1 MB** are not parsed (TD050 is reported). If both base and head versions are oversized with exactly the same size, the change is not detected.
- **Line numbers** are omitted when the value occurs more than once in the file.

## Coverage

- Repository files only. User-level config (`~/.claude/settings.json`, `~/.cursor/mcp.json`, enterprise managed settings) is out of scope.
- Agents and files not listed in the README (e.g. Zed, JetBrains AI, Amazon Q project files, Windsurf MCP config) are not analysed yet.
- Plugin and marketplace *contents* are not fetched.
- GitHub Actions workflows that run agents (e.g. `anthropics/claude-code-action` with broad permissions) are not analysed.

## Integration

- The GitHub Action needs bash and Node.js ≥ 20 on the runner (true for GitHub-hosted runners).
- No GitLab/Bitbucket integration yet; use the CLI with `--markdown` / `--sarif`.
- Not yet published to npm (see [NAMING.md](../NAMING.md)).

## Status

Pre-1.0. Rule ids are stable; severities, defaults and the JSON shape may still change in minor versions (documented in the changelog).
