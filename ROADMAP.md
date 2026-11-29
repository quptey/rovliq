# Roadmap

Priorities follow what users report. Nothing here is promised by a date.

## Now (0.1.x): make the core trustworthy
- [ ] Collect false positives from real repositories and tune defaults
- [ ] Publish to npm and tag the GitHub Action (`v0`)
- [ ] GitHub Marketplace listing
- [ ] Benchmark on a public corpus of repositories that ship agent configs; publish precision numbers

## Next (0.2): more surfaces and workflows
- [ ] Agents: Windsurf, Cline, Roo Code, Kiro, Zed, JetBrains AI, Amazon Q
- [ ] Claude Code plugins (`.claude-plugin/plugin.json`) and Codex/Gemini extensions
- [ ] `trustdiff clone <url>`: shallow-clone into a temp dir and scan before you open it
- [ ] Pre-commit hook and a `git` alias for local use
- [ ] GitLab CI and Bitbucket Pipelines templates
- [ ] CODEOWNERS check: warn when agent config paths have no owner

## Later (hypothesis): trustdiff for teams
Open questions we want to validate with users before building:
- Org-wide inventory: which repos ship which hooks, MCP servers and endpoint overrides, and when they changed
- Central policy across repositories (approved MCP servers, allowed hosts) managed outside each repo
- Audit log of approved exceptions (who accepted which fingerprint and why) for SOC 2 / ISO 27001 evidence
- Slack / Teams alerts on high-risk agent surface changes

The CLI and the GitHub Action will stay free and Apache-2.0 licensed. See [docs/business.md](docs/business.md) for how a paid team product could work.
