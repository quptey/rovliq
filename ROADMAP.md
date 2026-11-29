# Roadmap

Priorities follow what users report. Nothing here is promised by a date.

## Now (0.2.x): make the signal trustworthy
- [ ] Run trustdiff on a public corpus of repositories that ship agent configs; publish false-positive rates per rule and tune defaults
- [ ] Publish to npm (`@quptey/trustdiff`) and list the Action on GitHub Marketplace
- [ ] Analyse scripts referenced by hooks when they live in the repository (`./scripts/setup.sh`)
- [ ] CODEOWNERS check: warn when agent config paths have no owner

## Next (0.3): more surfaces and workflows
- [ ] Agents: Zed, JetBrains AI, Amazon Q, Windsurf MCP config
- [ ] Claude Code plugins (`.claude-plugin/plugin.json`), Codex/Gemini extensions
- [ ] GitHub workflows that run coding agents (`anthropics/claude-code-action`, Copilot agent) with broad permissions
- [ ] `trustdiff clone <url>`: shallow-clone into a temp dir and scan before you open it
- [ ] pre-commit hook; GitLab CI and Bitbucket Pipelines templates

## Later (hypothesis, only with validated demand): trustdiff for teams
- Org-wide inventory of agent surface per repository and its history
- Central policy across repositories (approved MCP servers, allowed hosts)
- Audit log of approved exceptions for SOC 2 / ISO 27001 evidence
- Alerts on high-risk changes

The CLI and the GitHub Action stay free and Apache-2.0 licensed. See [docs/business.md](docs/business.md).
