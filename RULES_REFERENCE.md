# Rules reference

The full reference — for each of the 24 rules: ID, name, severity, description, detection logic, false-positive considerations, remediation, positive and negative tests — is generated from the code into **[docs/rules.md](docs/rules.md)** so it cannot drift from the implementation (CI fails if it is stale).

Quick list from the CLI:

```bash
trustdiff rules
trustdiff explain TD009
```

Rule areas:

| Area | Rules |
|---|---|
| A. Command execution | TD001 hooks · TD004 agent-run helper commands · TD012 inline-shell MCP servers · TD020 VS Code tasks on folder open · TD023 Cursor environment commands |
| B. MCP security | TD005 auto-approved servers · TD010 local server processes · TD011 unpinned packages/images · TD013 remote servers (plus env/secrets via TD002/TD003/TD014) |
| C. Agent permissions | TD006 bypass / acceptEdits / Codex never · TD007 broad allow rules, outside directories · TD009 removed deny/ask rules, disabled sandbox · TD021 Copilot auto-approve |
| D. Environment and secrets | TD002 endpoint / proxy overrides · TD003 code-loading env and TLS trust · TD014 hard-coded credentials (masked) |
| E. Agent instructions | TD030 hidden Unicode · TD031 hidden comment directives · TD033 download-and-execute · TD034 injection directives (context-aware) |
| F. Supply chain | TD008 plugins and marketplaces · TD011 unpinned fetch-and-run · TD032 skill scripts |
| Meta | TD040 policy changed · TD050 file could not be analysed |

Changes from 0.1.0 (22 rules → 24): added TD009 and TD034; no rule was added only to raise the count. Audit notes per rule are in [AUDIT_REPORT.md](AUDIT_REPORT.md#rule-audit).
