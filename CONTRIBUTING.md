# Contributing to trustdiff

Thanks for helping. The most valuable contributions right now:

1. **False positives** — a real-world config that trustdiff flags but shouldn't. Use the *False positive* issue template and include the (redacted) file.
2. **Missed surfaces** — an agent setting that executes code, changes endpoints, auto-approves actions or removes a restriction, and that trustdiff doesn't report. Link the agent's documentation.
3. **New agent formats** — Zed, JetBrains AI, Amazon Q, Windsurf MCP, Claude Code plugins, …

## Development

```bash
git clone https://github.com/quptey/trustdiff && cd trustdiff
npm ci
npm run check        # lint + typecheck + build + all tests + docs/demos up to date
node dist/cli.js scan path/to/repo
node examples/run-demos.mjs          # regenerate recorded demo output
node scripts/gen-rules-doc.mjs       # regenerate docs/rules.md
```

Requirements: Node.js ≥ 20 and git. To validate SARIF against the official schema locally, download `sarif-schema-2.1.0.json` (see `.github/workflows/ci.yml`) and set `SARIF_SCHEMA=/path/to/it`.

## Ground rules

- **No runtime dependencies.** The Action runs `dist/` directly. If you need a parser, write the minimal strict subset and test it.
- **Never execute repository content.** No `eval`, no shell, no network in analysers. `scripts/lint.mjs` enforces this.
- **Deterministic output.** No LLM calls, timestamps or randomness in findings.
- **Every rule has positive and negative tests** in `test/rules.test.mjs`; JSON rules also get the formatting/order/malformed/large-file matrix automatically when added to `CASES`. Benign configs that must stay quiet matter as much as detections.
- **Fingerprints are an API.** Changing what goes into a fingerprint breaks users' allowlists; call it out in the PR and the changelog.
- **`dist/` is committed** (the Action runs it). Run `npm run build` and commit `dist/` with your change; CI fails if it is stale.
- **Docs follow code.** `docs/rules.md` is generated; demo outputs are recorded from the real CLI. CI checks both.

## Pull requests

- Keep PRs focused; one rule or one fix per PR is ideal.
- Update `CHANGELOG.md` (Unreleased).
- Contributions are licensed under Apache-2.0. Sign off commits (`git commit -s`, [DCO](https://developercertificate.org/)).

## Code of conduct

Be kind and assume good faith. Harassment of any kind is not tolerated; maintainers may remove comments, PRs or contributors that don't follow this.
