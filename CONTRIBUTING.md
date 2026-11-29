# Contributing to trustdiff

Thanks for helping. The most valuable contributions right now are:

1. **False positives**: a real-world config that trustdiff flags but shouldn't. Use the *False positive* issue template and include the (redacted) file.
2. **Missed surfaces**: an agent setting that executes code, changes endpoints or auto-approves actions that trustdiff doesn't know about. Please link the agent's documentation.
3. **New agent formats**: Windsurf, Cline, Roo, Kiro, Zed, JetBrains AI, and others.

## Development

```bash
git clone https://github.com/quptey/trustdiff && cd trustdiff
npm install
npm test          # builds and runs all tests (node:test, no extra deps)
node dist/cli.js scan path/to/repo
./examples/demo.sh
```

Requirements: Node.js ≥ 18 and git.

## Ground rules

- **No runtime dependencies.** If you need a parser, write the minimal subset and test it.
- **Never execute repository content.** trustdiff only reads files. No `eval`, no shell, no network.
- **Deterministic output.** No LLM calls, timestamps or randomness in findings.
- **Every rule has a positive and a negative test.** Negative tests (realistic benign configs that stay quiet) matter as much as detections.
- **Fingerprints are an API.** Changing what goes into a fingerprint breaks users' ignore lists; call it out in the PR and the changelog.
- **dist/ is committed**, because the GitHub Action runs `dist/cli.js`. Run `npm run build` and commit `dist/` with your change. CI smoke-tests the built CLI.

## Pull requests

- Keep PRs focused; one rule or one fix per PR is ideal.
- Update `docs/rules.md` and `CHANGELOG.md` (Unreleased).
- By contributing you agree that your contribution is licensed under Apache-2.0 (the project uses the [DCO](https://developercertificate.org/) model: sign off commits with `git commit -s`).

## Code of conduct

Be kind and assume good faith. Harassment of any kind is not tolerated; maintainers may remove comments, PRs or contributors that don't follow this.
